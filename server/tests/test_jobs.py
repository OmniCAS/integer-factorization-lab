"""Fake identities and small isolated processes; never load an owner profile."""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from chatlogin import CallbackBackend, MemorySessionStore, Principal

from server.app import ORIGIN, create_app
from server.jobs import JobConflict, JobManager, JobNotFound, available_cpus, validate_input, verify_snapshot
from server.worker import execute


@pytest.fixture
def manager(tmp_path):
    instance = JobManager(tmp_path / "runtime", autostart=False)
    yield instance
    instance.close()


def backend():
    return CallbackBackend(lambda username, password: Principal(username, username)
                           if username in {"alice", "bob"} and password == "test-only-password" else None)


@pytest.fixture
def client(tmp_path, manager, monkeypatch):
    monkeypatch.setitem(sys.modules, "server.engines", SimpleNamespace(engine_registry=lambda: {
        "flint": {"available": True, "label": "Native FLINT", "parallelism": "single native call", "binary_path": "/private/path"}}))
    app = create_app(home=tmp_path / "runtime", sessions_home=tmp_path / "sessions",
                     backend=backend(), session_store=MemorySessionStore(max_sessions=32),
                     job_manager=manager, autostart=False)
    with TestClient(app, base_url=ORIGIN) as browser:
        yield browser


def login(client, username="alice"):
    client.cookies.clear()
    response = client.post("/auth/login", headers={"Origin": ORIGIN},
                           json={"username": username, "password": "test-only-password", "next": "/#/lab"})
    assert response.status_code == 200
    assert "secure" in response.headers["set-cookie"].lower()
    assert "httponly" in response.headers["set-cookie"].lower()
    return response.json()["csrf_token"]


def test_private_routes_require_authentication_and_writes_need_csrf(client):
    assert client.get("/auth/session").json()["authenticated"] is False
    for path in ["/status", "/jobs", "/jobs/unknown", "/jobs/unknown/events", "/jobs/unknown/download"]:
        assert client.get(path).status_code == 401
    assert client.post("/jobs", headers={"Origin": ORIGIN}, json={"n": "15"}).status_code == 401
    csrf = login(client)
    assert client.get("/status").status_code == 200
    assert "binary_path" not in client.get("/status").text
    payload = {"n": "15", "algorithm": "flint", "workers": 1}
    assert client.post("/jobs", headers={"Origin": ORIGIN}, json=payload).status_code == 403
    assert client.post("/jobs", headers={"Origin": "https://foreign.example", "X-CSRF-Token": csrf}, json=payload).status_code == 403
    assert client.post("/jobs", headers={"Origin": ORIGIN, "X-CSRF-Token": csrf}, json=payload).status_code == 201
    assert client.get("/status", headers={"Host": "int-fac.local.wzhecnu.cn"}).status_code == 400


def test_owner_isolation_cursors_download_and_logout(client):
    csrf = login(client)
    response = client.post("/jobs", headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
                           json={"n": "15", "algorithm": "flint", "workers": 1})
    job_id = response.json()["job"]["id"]
    events = client.get(f"/jobs/{job_id}/events").json()
    assert events["events"][0]["type"] == "queued"
    assert client.get(f"/jobs/{job_id}/events?after={events['next_cursor']}").json()["events"] == []
    for kind in ["json", "ndjson"]:
        download = client.get(f"/jobs/{job_id}/download?format={kind}")
        assert download.status_code == 200
        assert "attachment" in download.headers["content-disposition"]
        assert "owner" not in download.text and "job_dir" not in download.text
    csrf_b = login(client, "bob")
    assert client.get("/jobs").json()["jobs"] == []
    for path in [f"/jobs/{job_id}", f"/jobs/{job_id}/events", f"/jobs/{job_id}/download"]:
        assert client.get(path).status_code == 404
    for action in ["cancel", "resume"]:
        assert client.post(f"/jobs/{job_id}/{action}", headers={"Origin": ORIGIN, "X-CSRF-Token": csrf_b}).status_code == 404
    assert client.post("/auth/logout", headers={"Origin": ORIGIN, "X-CSRF-Token": csrf_b}).status_code == 200
    assert client.get("/jobs").status_code == 401


def test_full_numeric_strings_and_typed_parameter_allowlist():
    n = "1" + "0" * 5000 + "1"
    assert validate_input({"n": n, "workers": "auto"})["n"] == n
    assert validate_input({"n": "15", "workers": "auto"})["workers"] == available_cpus()
    for payload in [{"n": 15}, {"n": "1e100"}, {"n": "15", "command": "id"},
                    {"n": "15", "job_dir": "/tmp"}, {"n": "15", "workers": True},
                    {"n": "15", "workers": available_cpus() + 1},
                    {"n": "15", "algorithm": "ecm", "algorithm_params": {"path": "/x"}},
                    {"n": "15", "algorithm": "ecm", "algorithm_params": {"b1": 0}},
                    {"n": "15", "algorithm": "ecm", "algorithm_params": {"b1": 1}},
                    {"n": "15", "algorithm_params": {"b1": 100}}]:
        with pytest.raises(ValueError):
            validate_input(payload)
    assert validate_input({"n": "15", "algorithm": "ecm", "algorithm_params": {"b1": 1000, "curves": 0}})["algorithm_params"] == {"b1": 1000, "curves": 0}


def test_independent_product_and_primality_states():
    payload = {"kind": "factorization", "status": "complete", "factors": [
        {"value": "3", "exponent": 1, "primality": "prime"},
        {"value": "5", "exponent": 1, "primality": "probable"}], "remaining": []}
    assert verify_snapshot("15", payload)["status"] == "partial"
    assert verify_snapshot("15", payload)["factorization_complete"] is False
    for bad in [{**payload, "remaining": ["2"]}, {**payload, "factors": [{"value": 15}]},
                {**payload, "factors": [{"value": "3", "exponent": True}]},
                {**payload, "factors": [], "remaining": ["14"]}]:
        with pytest.raises(ValueError):
            verify_snapshot("15", bad)
    composite = {"kind": "primality", "decision": "composite", "status": "complete", "factors": [], "remaining": ["15"]}
    assert verify_snapshot("15", composite)["factorization_complete"] is False


def test_worker_does_not_trust_an_engine_prime_label():
    def engine(spec, emit):
        return {"status": "complete", "kind": "factorization", "factors": [{"value": "15", "exponent": 1, "primality": "prime"}], "remaining": []}
    with pytest.raises(ValueError, match="composite factor"):
        execute({"n": "15"}, engine, lambda event: None, prime_verifier=lambda n: int(n) in {2, 3, 5})
    with pytest.raises(ValueError, match="n itself"):
        verify_snapshot("15", {"kind": "primality", "decision": "prime", "status": "complete",
                               "factors": [{"value": "3", "primality": "prime"}, {"value": "5", "primality": "prime"}], "remaining": []})


def test_cancel_resume_retains_verified_factors_and_attempt(manager):
    job = manager.create("alice", {"n": "105", "workers": 1})
    job_id = job["id"]
    manager.append_event(job_id, {"type": "checkpoint", "factors": [{"value": "3", "exponent": 1, "primality": "prime"}], "remaining": ["35"]})
    assert manager.cancel("alice", job_id)["status"] == "cancelled"
    resumed = manager.resume("alice", job_id)
    assert resumed["attempt"] == 1 and resumed["status"] == "queued"
    assert resumed["result"]["factors"][0]["value"] == "3"
    assert resumed["result"]["remaining"] == ["35"]
    with pytest.raises(JobConflict):
        manager.resume("alice", job_id)
    with pytest.raises(JobNotFound):
        manager.cancel("bob", job_id)
    before = manager.get("alice", job_id)["result"]
    with pytest.raises(ValueError):
        manager.append_event(job_id, {"type": "checkpoint", "factors": [], "remaining": ["999"]})
    assert manager.get("alice", job_id)["result"] == before


def test_restart_marks_interrupted_and_keeps_durable_snapshot(tmp_path):
    home = tmp_path / "runtime"
    manager = JobManager(home, autostart=False)
    job = manager.create("alice", {"n": "15", "workers": 1})
    with manager.connection() as db:
        db.execute("UPDATE jobs SET status='running' WHERE id=?", (job["id"],))
    manager.close()
    recovered = JobManager(home, autostart=False)
    try:
        assert recovered.get("alice", job["id"])["status"] == "interrupted"
        assert recovered.get("alice", job["id"])["result"]["remaining"] == ["15"]
        with pytest.raises(RuntimeError, match="Another native job controller"):
            JobManager(home, autostart=False)
    finally:
        recovered.close()


def test_cancel_stops_and_reaps_process_group_and_queue(tmp_path):
    # Controlled helper emits a valid partial checkpoint, then sleeps. No native math runs.
    helper = tmp_path / "fake_worker.py"
    helper.write_text("""import json,sys,time,subprocess
spec=json.load(open(sys.argv[1]))
child=subprocess.Popen([sys.executable,'-c','import time; time.sleep(30)'])
print(json.dumps({'type':'checkpoint','factors':[],'remaining':[spec['n']],'child_pid':child.pid}),flush=True)
time.sleep(30)
""")
    manager = JobManager(tmp_path / "runtime", worker_command=[sys.executable, str(helper)])
    try:
        first = manager.create("alice", {"n": "15", "workers": 1})
        second = manager.create("alice", {"n": "21", "workers": 1})
        end = time.monotonic() + 5
        while not any(x.get("type") == "checkpoint" for x in manager.events("alice", first["id"])["events"]):
            assert time.monotonic() < end
            time.sleep(0.01)
        assert manager.get("alice", second["id"])["status"] == "queued"
        group = manager.process.pid
        cancelled = manager.cancel("alice", first["id"])
        assert cancelled["status"] == "cancelled"
        assert not manager._live_group(group)
        manager.cancel("alice", second["id"])
    finally:
        manager.close()


def test_cancel_resume_between_schedule_and_popen_cannot_launch_stale_attempt(manager, monkeypatch):
    job = manager.create("alice", {"n": "15", "workers": 1})
    with manager.connection() as db:
        db.execute("UPDATE jobs SET status='running' WHERE id=?", (job["id"],))
        old = db.execute("SELECT * FROM jobs WHERE id=?", (job["id"],)).fetchone()
    assert manager.cancel("alice", job["id"])["status"] == "cancelled"
    resumed = manager.resume("alice", job["id"])
    assert resumed["attempt"] == 1
    monkeypatch.setattr(subprocess, "Popen", lambda *args, **kwargs: pytest.fail("An obsolete attempt was launched"))
    manager._run(old)
    current = manager.get("alice", job["id"])
    assert current["status"] == "queued" and current["attempt"] == 1
    with pytest.raises(JobConflict):
        manager.append_event(job["id"], {"type": "checkpoint", "attempt": 0, "factors": [], "remaining": ["15"]})


def test_recovery_stops_verified_orphan_group_after_leader_is_gone(tmp_path):
    helper = tmp_path / "orphan_helper.py"
    helper.write_text("import subprocess,sys,time\nchild=subprocess.Popen([sys.executable,'-c','import time; time.sleep(30)'])\nprint(child.pid,flush=True)\ntime.sleep(30)\n")
    home = tmp_path / "runtime"
    manager = JobManager(home, autostart=False)
    job = manager.create("alice", {"n": "15", "workers": 1})
    spec_path = manager.job_root / job["id"] / "spec-0.json"
    spec_path.write_text(json.dumps({"process_tag": "isolated-test-run-tag"}))
    spec_path.chmod(0o600)
    environment = {**os.environ, "INT_FAC_RUN_TAG": "isolated-test-run-tag", "INT_FAC_JOB_ID": job["id"], "INT_FAC_ATTEMPT": "0"}
    leader = subprocess.Popen([sys.executable, str(helper)], start_new_session=True, stdout=subprocess.PIPE, text=True, env=environment)
    group, recovered = leader.pid, None
    try:
        assert int(leader.stdout.readline()) > 0
        with manager.connection() as db:
            db.execute("UPDATE jobs SET status='running',pid=? WHERE id=?", (group, job["id"]))
        os.kill(group, signal.SIGKILL)
        leader.wait(timeout=3)
        assert not Path(f"/proc/{group}").exists()
        assert manager._live_group(group)
        manager.close()
        recovered = JobManager(home, autostart=False)
        assert not recovered._live_group(group)
        assert recovered.get("alice", job["id"])["status"] == "interrupted"
    finally:
        JobManager._stop_group(group)
        leader.wait(timeout=3)
        manager.close()
        if recovered:
            recovered.close()


def test_fake_auth_real_native_factorization_roundtrip(tmp_path, monkeypatch):
    pytest.importorskip("flint")
    monkeypatch.setattr("server.app.load_existing_backend", lambda *args, **kwargs: pytest.fail("A test must never load the owner credential"))
    manager = JobManager(tmp_path / "runtime")
    app = create_app(backend=backend(), session_store=MemorySessionStore(), job_manager=manager)
    try:
        with TestClient(app, base_url=ORIGIN) as browser:
            csrf = login(browser)
            created = browser.post("/jobs", headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
                                   json={"n": "8051", "algorithm": "flint", "workers": 1})
            assert created.status_code == 201
            job_id = created.json()["job"]["id"]
            until = time.monotonic() + 10
            while True:
                job = browser.get(f"/jobs/{job_id}").json()["job"]
                if job["status"] in {"complete", "partial", "cancelled", "error"}:
                    break
                assert time.monotonic() < until
                time.sleep(0.02)
            assert job["status"] == "complete", job
            assert job["attempt"] == 0
            result = job["result"]
            assert result["verified_product"] is True and result["factorization_complete"] is True
            assert sorted((int(item["value"]), item["primality"]) for item in result["factors"]) == [(83, "prime"), (97, "prime")]
            assert browser.get(f"/jobs/{job_id}/download?format=json").json()["job"]["result"]["n"] == "8051"
            events = browser.get(f"/jobs/{job_id}/events").json()["events"]
            assert any(item["type"] == "result" for item in events)
            assert any(item["type"] == "finished" and item["process_reaped"] for item in events)
    finally:
        manager.close()
