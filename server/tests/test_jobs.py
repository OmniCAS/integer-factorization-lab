"""Fake identities and small isolated processes; never load an owner profile."""
import json
import os
from pathlib import Path
import signal
import sqlite3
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
    for payload in [{"n": 15}, {"n": "1e100"}, {"n": "15", "command": "id"}, {"n": "15", "trusted_resume": True},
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
    with pytest.raises(ValueError, match="decision failed"):
        execute({"n": "7"}, lambda spec, emit: {"kind": "primality", "decision": "not-prime", "status": "complete",
                "factors": [], "remaining": ["7"]}, lambda event: None, prime_verifier=lambda n: True)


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


def test_limits_are_explicit_finite_typed_and_engine_supported(monkeypatch):
    monkeypatch.setitem(sys.modules, "server.engines", SimpleNamespace(engine_registry=lambda: {
        "rho": {"operationBudgetSupported": True}, "flint": {"operationBudgetSupported": False}}))
    assert validate_input({"n": "15"})["limits"] == {"seconds": 0, "operations": 0}
    assert validate_input({"n": "15", "algorithm": "rho", "limits": {"seconds": 0.5, "operations": 12}})["limits"] == {"seconds": 0.5, "operations": 12}
    for limits in [None, {"seconds": True}, {"seconds": -1}, {"seconds": float("inf")},
                   {"seconds": float("nan")}, {"seconds": 10 ** 1000},
                   {"operations": True}, {"operations": 1.5}, {"operations": -1}, {"other": 1}, {"operations": 1}]:
        with pytest.raises(ValueError):
            validate_input({"n": "15", "limits": limits})


def test_resume_changes_configuration_but_preserves_unknown_factor_history(client, manager):
    csrf = login(client)
    headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
    job = client.post("/jobs", headers=headers, json={"n": "105", "algorithm": "ecm", "workers": 1,
                      "algorithm_params": {"b1": 1000}, "limits": {"seconds": 10}}).json()["job"]
    factor = {"value": "3", "primality": "unknown", "discovery_wall_seconds": 0.125,
              "primality_wall_seconds": None, "discovery_scope": "single-split"}
    history = [{"value": "3", "phase": "factor-discovered", "elapsed_seconds": 0.125}]
    manager.append_event(job["id"], {"type": "checkpoint", "factors": [factor], "remaining": ["35"],
                                     "factor_history": history, "phase_times": {"factor-search": 0.125},
                                     "kind": "primality", "decision": "probable", "certificate": {"old": True},
                                     "metrics": {"old_total": 10}, "stop_reason": "old-stop", "termination_reason": "old-stop"})
    assert client.post(f"/jobs/{job['id']}/resume", headers=headers, json={"algorithm": "flint"}).status_code == 409
    client.post(f"/jobs/{job['id']}/cancel", headers=headers)
    assert client.post(f"/jobs/{job['id']}/resume", headers=headers, json={"n": "15"}).status_code == 422
    assert client.post(f"/jobs/{job['id']}/resume", headers=headers, json={"algorithm": "aks"}).status_code == 422
    resumed = client.post(f"/jobs/{job['id']}/resume", headers=headers,
                         json={"algorithm": "flint", "seed": "99", "limits": {"seconds": 0, "operations": 0}})
    assert resumed.status_code == 200, resumed.text
    current = resumed.json()["job"]
    assert current["id"] == job["id"] and current["n"] == "105" and current["attempt"] == 1
    assert current["algorithm"] == "flint" and current["algorithm_params"] == {} and current["seed"] == "99"
    assert current["limits"] == {"seconds": 0, "operations": 0}
    assert current["result"]["factors"][0]["primality"] == "unknown"
    assert current["result"]["factors"][0]["discovery_wall_seconds"] == 0.125
    assert current["result"]["factor_history"] == history
    assert current["result"]["remaining"] == ["35"]
    assert current["result"]["kind"] == "factorization"
    for key in ["decision", "certificate", "metrics", "stop_reason", "termination_reason", "phase_times"]:
        assert key not in current["result"]
    assert [x["attempt"] for x in current["attempt_history"]] == [0, 1]
    old, new = current["attempt_history"]
    assert old["configuration"]["algorithm_params"] == {"b1": 1000}
    assert old["termination_reason"] == "user-cancel" and old["ended_at"]
    assert old["timing"]["phase_times"] == {"factor-search": 0.125}
    assert old["result"]["decision"] == "probable" and old["result"]["certificate"] == {"old": True}
    assert new["configuration"]["algorithm"] == "flint" and new["status"] == "queued"


def test_discovery_is_emitted_before_prime_proof_and_cached_afterward():
    order = []
    def proof(value):
        order.append(("proof", str(value)))
        return int(value) in {3, 5}
    def engine(spec, emit):
        emit({"type": "checkpoint", "phase": "factor-discovered", "status": "partial",
              "factors": [{"value": "3", "primality": "unknown", "discovery_wall_seconds": 0.1}], "remaining": ["5"]})
        emit({"type": "primality-start", "value": "3"})
        result = {"status": "complete", "kind": "factorization", "factors": [
            {"value": "3", "primality": "prime", "primality_wall_seconds": 0.2},
            {"value": "5", "primality": "prime", "primality_wall_seconds": 0.3}], "remaining": []}
        emit({**result, "type": "checkpoint", "phase": "factor-primality-result"})
        return result
    result = execute({"n": "15"}, engine, lambda e: order.append((e["type"], e.get("phase"))), prime_verifier=proof)
    assert order[:2] == [("checkpoint", "factor-discovered"), ("primality-start", None)]
    assert order.count(("proof", "3")) == order.count(("proof", "5")) == 1
    assert result["factorization_complete"] is True


def test_final_small_factor_is_persisted_before_whole_input_proof():
    emitted = []
    def engine(spec, emit):
        return {"kind": "primality", "decision": "composite", "status": "complete",
                "factors": [{"value": "3", "primality": "unknown"}], "remaining": ["5"]}
    def interrupted_proof(value):
        assert emitted[0]["type"] == "checkpoint"
        assert emitted[0]["factors"][0]["value"] == "3" and emitted[0]["remaining"] == ["5"]
        assert emitted[0]["verified_product"] is True and "decision" not in emitted[0]
        raise RuntimeError("simulated proof interruption")
    with pytest.raises(RuntimeError, match="simulated proof interruption"):
        execute({"n": "15"}, engine, emitted.append, prime_verifier=interrupted_proof)


def test_trusted_resume_prime_cache_does_not_reprove_or_trust_external_claims():
    factor = {"value": "3", "primality": "prime", "primality_wall_seconds": 1.25}
    def engine(spec, emit):
        emit({"type": "checkpoint", "factors": [factor, {"value": "5", "primality": "unknown"}], "remaining": []})
        return {"kind": "factorization", "status": "partial", "factors": [factor], "remaining": ["5"]}
    spec = {"n": "15", "trusted_resume": True, "resume": {"factors": [factor], "remaining": ["5"]}}
    result = execute(spec, engine, lambda e: None, prime_verifier=lambda n: pytest.fail("retained prime was re-proven"))
    assert result["factors"][0]["primality_wall_seconds"] == 1.25
    with pytest.raises(ValueError, match="composite factor"):
        execute({"n": "15", "resume": {"factors": [{"value": "3", "primality": "prime"}]}},
                engine, lambda e: None, prime_verifier=lambda n: False)


def test_wall_budget_stops_blocking_process_group_and_retains_discovery(tmp_path):
    helper = tmp_path / "blocked_proof.py"
    helper.write_text("""import json,sys,time,subprocess
spec=json.load(open(sys.argv[1]))
child=subprocess.Popen([sys.executable,'-c','import time; time.sleep(30)'])
print(json.dumps({'type':'checkpoint','phase':'factor-discovered','factors':[{'value':'3','primality':'unknown','discovery_wall_seconds':0.01}],'remaining':['35'],'factor_history':[{'value':'3','phase':'factor-discovered'}],'child_pid':child.pid,'phase_times':{'factor-search':0.01}}),flush=True)
print(json.dumps({'type':'primality-start','value':'3','phase':'factor-primality'}),flush=True)
time.sleep(30)
""")
    manager = JobManager(tmp_path / "runtime", worker_command=[sys.executable, str(helper)])
    try:
        created = manager.create("alice", {"n": "105", "workers": 1, "limits": {"seconds": 0.5}})
        deadline, group = time.monotonic() + 6, None
        while True:
            job = manager.get("alice", created["id"])
            for event in manager.events("alice", created["id"])["events"]:
                if event["type"] == "running":
                    group = event["pid"]
            if job["status"] == "partial":
                break
            assert time.monotonic() < deadline, job
            time.sleep(0.01)
        assert job["termination_reason"] == "time-budget" and job["error"] is None
        assert group and not manager._live_group(group)
        assert job["result"]["verified_product"] is True
        assert job["result"]["factors"][0]["primality"] == "unknown"
        assert job["result"]["remaining"] == ["35"]
        assert job["result"]["factor_history"] == [{"value": "3", "phase": "factor-discovered"}]
        attempt = job["attempt_history"][0]
        assert attempt["started_at"] and attempt["ended_at"] and attempt["status"] == "partial"
        assert attempt["termination_reason"] == "time-budget"
        assert 0.45 <= attempt["timing"]["wall_seconds"] < 6
        resumed = manager.resume("alice", job["id"], {"algorithm": "rho", "limits": {"seconds": 0}})
        assert resumed["id"] == job["id"] and resumed["attempt"] == 1
        assert resumed["result"]["factors"][0]["primality"] == "unknown"
        # Immediately cancel the resumed helper; no unbounded work is left behind.
        manager.cancel("alice", job["id"])
    finally:
        manager.close()


def test_additive_migration_preserves_legacy_job_without_inventing_history(tmp_path):
    home = tmp_path / "legacy"
    home.mkdir(mode=0o700)
    database = home / "jobs.sqlite3"
    with sqlite3.connect(database) as db:
        db.execute("""CREATE TABLE jobs (id TEXT PRIMARY KEY,owner TEXT NOT NULL,n TEXT NOT NULL,
        algorithm TEXT NOT NULL,workers INTEGER NOT NULL,seed TEXT NOT NULL,status TEXT NOT NULL,
        created_at TEXT NOT NULL,updated_at TEXT NOT NULL,attempt INTEGER NOT NULL DEFAULT 0,pid INTEGER,
        cancel_requested INTEGER NOT NULL DEFAULT 0,result TEXT NOT NULL,error TEXT,algorithm_params TEXT NOT NULL DEFAULT '{}')""")
        db.execute("INSERT INTO jobs(id,owner,n,algorithm,workers,seed,status,created_at,updated_at,attempt,result) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                   ("legacy-id", "alice", "15", "flint", 1, "0", "partial", "old-created", "old-updated", 3,
                    json.dumps({"factors": [], "remaining": ["15"]})))
    database.chmod(0o600)
    manager = JobManager(home, autostart=False)
    try:
        job = manager.get("alice", "legacy-id")
        assert job["attempt"] == 3 and job["result"]["remaining"] == ["15"]
        assert job["limits"] == {"seconds": 0, "operations": 0}
        assert len(job["attempt_history"]) == 1
        old = job["attempt_history"][0]
        assert old["attempt"] == 3 and old["started_at"] is None and old["ended_at"] is None
        assert old["timing"]["history_source"] == "legacy-current-snapshot"
    finally:
        manager.close()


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


def test_real_operation_budget_then_cross_algorithm_resume_on_same_private_job(tmp_path, monkeypatch):
    pytest.importorskip("flint")
    monkeypatch.setattr("server.app.load_existing_backend", lambda *args, **kwargs: pytest.fail("A test must never load the owner credential"))
    manager = JobManager(tmp_path / "runtime")
    app = create_app(backend=backend(), session_store=MemorySessionStore(), job_manager=manager)
    try:
        with TestClient(app, base_url=ORIGIN) as browser:
            csrf = login(browser)
            headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
            n = str(1000000007 * 1000000009)
            created = browser.post("/jobs", headers=headers, json={"n": n, "algorithm": "rho", "workers": 1,
                                   "limits": {"seconds": 0, "operations": 1}})
            assert created.status_code == 201, created.text
            job_id = created.json()["job"]["id"]
            def stopped():
                until = time.monotonic() + 12
                while True:
                    job = browser.get(f"/jobs/{job_id}").json()["job"]
                    if job["status"] not in {"queued", "running"}:
                        return job
                    assert time.monotonic() < until, job
                    time.sleep(0.02)
            partial = stopped()
            assert partial["status"] == "partial" and partial["termination_reason"] == "operations-budget"
            assert partial["result"]["operations_supported"] is True and partial["result"]["operations_used"] == 1
            changed = browser.post(f"/jobs/{job_id}/resume", headers=headers,
                                   json={"algorithm": "flint", "limits": {"seconds": 0, "operations": 0}})
            assert changed.status_code == 200, changed.text
            complete = stopped()
            assert complete["id"] == job_id and complete["n"] == n and complete["attempt"] == 1
            assert complete["status"] == "complete" and complete["result"]["factorization_complete"] is True
            assert "decision" not in complete["result"]
            assert [x["configuration"]["algorithm"] for x in complete["attempt_history"]] == ["rho", "flint"]
            assert complete["attempt_history"][0]["termination_reason"] == "operations-budget"
            assert complete["attempt_history"][0]["timing"]["operations_used"] == 1
            assert complete["attempt_history"][1]["termination_reason"] == "completed"
    finally:
        manager.close()


def test_guest_trial_runs_while_a_long_owner_job_holds_the_owner_lane(tmp_path):
    # The owner job sleeps; a guest job queued afterwards must still start and finish in its own lane.
    helper = tmp_path / "fake_worker.py"
    helper.write_text("""import json,sys,time
spec=json.load(open(sys.argv[1]))
print(json.dumps({'type':'checkpoint','factors':[],'remaining':[spec['n']]}),flush=True)
if spec['n']=='15':
    time.sleep(30)
print(json.dumps({'type':'result','status':'complete','factors':[{'value':'3','exponent':1,'primality':'prime'},{'value':'7','exponent':1,'primality':'prime'}],'remaining':[]}),flush=True)
""")
    manager = JobManager(tmp_path / "runtime", worker_command=[sys.executable, str(helper)])
    try:
        owner = manager.create("alice", {"n": "15", "workers": 1})
        queued_owner = manager.create("bob", {"n": "35", "workers": 1})
        end = time.monotonic() + 5
        while manager.get("alice", owner["id"])["status"] != "running":
            assert time.monotonic() < end
            time.sleep(0.01)
        guest = manager.create("guest:abc", {"n": "21", "workers": 1, "limits": {"seconds": 5, "operations": 0}})
        end = time.monotonic() + 10
        while manager.get("guest:abc", guest["id"])["status"] in {"queued", "running"}:
            assert time.monotonic() < end, "guest trial waited behind the owner job"
            time.sleep(0.02)
        assert manager.get("guest:abc", guest["id"])["status"] in {"complete", "partial", "error"}
        assert manager.get("alice", owner["id"])["status"] == "running"
        assert manager.get("bob", queued_owner["id"])["status"] == "queued"
        assert manager.process is not None
        manager.cancel("alice", owner["id"])
        manager.cancel("bob", queued_owner["id"])
    finally:
        manager.close()


def test_guest_trial_needs_no_login_is_clamped_token_scoped_and_rate_limited(client):
    client.cookies.clear()
    response = client.post("/guest/jobs", json={"n": "8051", "algorithm": "flint", "workers": 32,
                                                "limits": {"seconds": 600}})
    assert response.status_code == 201
    body = response.json()
    job, token = body["job"], body["guest_token"]
    assert job["workers"] == 1 and job["limits"]["seconds"] == 5.0
    assert body["guest_limits"] == {"seconds": 5.0, "workers": 1, "max_digits": 500}
    assert client.get(f"/guest/jobs/{job['id']}").status_code == 401
    assert client.get(f"/guest/jobs/{job['id']}", headers={"x-guest-token": "wrong"}).status_code == 401
    assert client.get(f"/guest/jobs/{job['id']}", headers={"x-guest-token": token}).json()["job"]["id"] == job["id"]
    assert client.get(f"/guest/jobs/{job['id']}/events", headers={"x-guest-token": token}).status_code == 200
    # Owner routes stay private: a guest token does not open them.
    assert client.get(f"/jobs/{job['id']}", headers={"x-guest-token": token}).status_code == 401
    assert client.post("/guest/jobs", json={"n": "15"}).status_code == 429
    cancelled = client.post(f"/guest/jobs/{job['id']}/cancel", headers={"x-guest-token": token})
    assert cancelled.status_code == 200 and cancelled.json()["job"]["status"] == "cancelled"


def test_guest_trial_rejects_long_or_malformed_input(client):
    # A rejected request does not start the cooldown, so these run back to back.
    assert client.post("/guest/jobs", json={"n": "9" * 501}).status_code == 422
    assert client.post("/guest/jobs", json={"n": "12a"}).status_code == 422
    assert client.post("/guest/jobs", json={"n": "15", "algorithm": "nope"}).status_code == 422
