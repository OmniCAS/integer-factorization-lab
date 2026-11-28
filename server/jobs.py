"""Durable jobs; only fixed Python worker commands are ever executed."""
from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import fcntl
import os
from pathlib import Path
import re
import signal
import sqlite3
import subprocess
import sys
import threading
import time
import uuid

if hasattr(sys, "set_int_max_str_digits"):
    # This isolated application explicitly accepts complete decimal inputs.
    sys.set_int_max_str_digits(0)

ALGORITHMS = ("flint", "rho", "ecm", "aks", "primality", "pocklington")
TERMINAL = {"complete", "partial", "cancelled", "error", "interrupted"}


def utcnow():
    return datetime.now(timezone.utc).isoformat()


def available_cpus():
    try:
        return max(1, len(os.sched_getaffinity(0)))
    except AttributeError:
        return max(1, os.cpu_count() or 1)


def exact_integer(value, name="integer", minimum=2):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]+", value):
        raise ValueError(f"{name} must be a full decimal string; floating point numbers are not accepted")
    if int(value) < minimum:
        raise ValueError(f"{name} must be at least {minimum}")
    return value


def validate_input(payload):
    if not isinstance(payload, dict) or set(payload) - {"n", "algorithm", "workers", "seed", "algorithm_params"}:
        raise ValueError("Only n, algorithm, workers, seed and allowed algorithm_params are accepted")
    n = exact_integer(payload.get("n"), "n")
    algorithm = payload.get("algorithm", "flint")
    if algorithm not in ALGORITHMS:
        raise ValueError("Unsupported algorithm")
    workers = payload.get("workers", "auto")
    maximum = available_cpus()
    if workers in (None, "auto"):
        workers = maximum
    if type(workers) is not int or not 1 <= workers <= maximum:
        raise ValueError(f"workers must be auto or an integer from 1 through {maximum}")
    seed = payload.get("seed", "0")
    if not isinstance(seed, str) or not re.fullmatch(r"-?[0-9]+", seed):
        raise ValueError("seed must be a decimal string")
    params = payload.get("algorithm_params", {})
    if not isinstance(params, dict) or set(params) - {"b1", "curves"} or (params and algorithm != "ecm"):
        raise ValueError("Only ECM supports algorithm_params.b1 and algorithm_params.curves")
    for name, value in params.items():
        if type(value) is not int or value < (2 if name == "b1" else 0):
            raise ValueError(f"ECM {name} must be an integer at least {2 if name == 'b1' else 0}")
    return {"n": n, "algorithm": algorithm, "workers": workers, "seed": seed, "algorithm_params": params}


def verify_snapshot(n_text, payload):
    """Verify arithmetic independently; never promote probable factors to primes."""
    n = int(exact_integer(n_text, "n"))
    if not isinstance(payload, dict) or not isinstance(payload.get("factors"), list) or not isinstance(payload.get("remaining"), list):
        raise ValueError("A result needs complete factors and remaining snapshots")
    if "n" in payload and int(exact_integer(payload["n"], "result n")) != n:
        raise ValueError("Result belongs to a different input")
    residual, factors, remaining = n, [], []
    for item in payload["factors"]:
        if not isinstance(item, dict):
            raise ValueError("Invalid factor entry")
        value = int(exact_integer(item.get("value"), "factor"))
        exponent = item.get("exponent", 1)
        if type(exponent) is not int or not 1 <= exponent <= n.bit_length():
            raise ValueError("Invalid factor exponent")
        primality = item.get("primality", "unknown")
        if primality not in {"prime", "probable", "composite", "unknown"}:
            raise ValueError("Invalid factor primality state")
        if value > residual:
            raise ValueError("Factor exceeds the remaining input")
        power = pow(value, exponent)
        if power > residual or residual % power:
            raise ValueError("Factor product does not divide the original input")
        residual //= power
        factors.append({**item, "value": str(value), "exponent": exponent, "primality": primality})
    for item in payload["remaining"]:
        value = int(exact_integer(item, "remaining integer"))
        if value > residual or residual % value:
            raise ValueError("Remaining product does not match the original input")
        residual //= value
        remaining.append(str(value))
    if residual != 1:
        raise ValueError("Factors and remaining integers do not multiply to n")
    normalized = {**payload, "n": n_text, "factors": factors, "remaining": remaining,
                  "verified_product": True,
                  "factorization_complete": not remaining and all(x["primality"] == "prime" for x in factors)}
    if normalized.get("decision") == "prime" and not (
            normalized["factorization_complete"] and len(factors) == 1
            and int(factors[0]["value"]) == n and factors[0]["exponent"] == 1):
        raise ValueError("A prime decision requires n itself as one explicitly proven prime terminal")
    if normalized.get("status") == "complete":
        decision_complete = normalized.get("kind") == "primality" and normalized.get("decision") in {"prime", "composite", "not-prime"}
        if not normalized["factorization_complete"] and not decision_complete:
            normalized["status"] = "partial"
    return normalized


def initial_snapshot(n):
    return {"n": n, "kind": "factorization", "status": "partial", "factors": [],
            "remaining": [n], "verified_product": True, "factorization_complete": False}


def public_value(value):
    """Never serialize runtime paths or credential-shaped fields to the browser/log."""
    if isinstance(value, dict):
        return {key: public_value(item) for key, item in value.items()
                if not any(word in key.lower() for word in ("password", "cookie", "csrf", "authorization", "secret", "token", "job_dir", "file_path", "binary_path", "specfile", "process_tag", "run_tag"))}
    if isinstance(value, list):
        return [public_value(item) for item in value]
    if isinstance(value, str):
        return re.sub(r"/(?:home|Users|tmp|srv)/[^\s\"']+", "[private path]", value)
    return value


class JobNotFound(LookupError):
    pass


class JobConflict(ValueError):
    pass


def private_directory(path):
    path = Path(path).expanduser()
    if path.is_symlink():
        raise ValueError("Runtime directories must not be symbolic links")
    path.mkdir(parents=True, mode=0o700, exist_ok=True)
    if path.stat().st_uid != os.getuid() or path.stat().st_mode & 0o077:
        raise ValueError("Runtime directory must be owned by this account and mode 0700")
    return path


class JobManager:
    def __init__(self, home, *, autostart=True, worker_command=None):
        self.home = private_directory(home)
        self.job_root = private_directory(self.home / "jobs")
        self.database = self.home / "jobs.sqlite3"
        if self.database.is_symlink():
            raise ValueError("Task database must not be a symbolic link")
        if self.database.exists():
            info = self.database.stat()
            if info.st_uid != os.getuid() or info.st_mode & 0o777 != 0o600 or info.st_nlink != 1:
                raise ValueError("Existing task database must be private and owned by this account")
        else:
            descriptor = os.open(self.database, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            os.close(descriptor)
        self.lock = threading.RLock()
        self.wake = threading.Event()
        self.stopping = threading.Event()
        self.process = None
        self.active_id = None
        self.thread = None
        self.worker_command = worker_command or [sys.executable, "-m", "server.worker"]
        self.lock_file = (self.home / "controller.lock").open("a+")
        os.chmod(self.lock_file.name, 0o600)
        try:
            fcntl.flock(self.lock_file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            self.lock_file.close()
            raise RuntimeError("Another native job controller owns this runtime") from None
        with self.connection() as db:
            db.executescript("""CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY, owner TEXT NOT NULL, n TEXT NOT NULL,
                algorithm TEXT NOT NULL, workers INTEGER NOT NULL, seed TEXT NOT NULL,
                status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
                attempt INTEGER NOT NULL DEFAULT 0, pid INTEGER, cancel_requested INTEGER NOT NULL DEFAULT 0,
                result TEXT NOT NULL, error TEXT, algorithm_params TEXT NOT NULL DEFAULT '{}');
                CREATE TABLE IF NOT EXISTS events (
                cursor INTEGER PRIMARY KEY AUTOINCREMENT, job_id TEXT NOT NULL,
                at TEXT NOT NULL, payload TEXT NOT NULL);
                CREATE INDEX IF NOT EXISTS owner_jobs ON jobs(owner,created_at);
                CREATE INDEX IF NOT EXISTS job_events ON events(job_id,cursor);""")
            old_running = [dict(row) for row in db.execute("SELECT id,pid,attempt FROM jobs WHERE status='running'")]
            # Never kill a recycled PID. Only this exact controlled worker may be reclaimed.
            for previous in old_running:
                self._recover_process(previous)
            # A restart does not pretend an old native stack can be resumed.
            db.execute("UPDATE jobs SET status='interrupted',pid=NULL,updated_at=? WHERE status='running'", (utcnow(),))
        self.database.chmod(0o600)
        if autostart:
            self.start()

    @contextmanager
    def connection(self):
        db = sqlite3.connect(self.database, timeout=30)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def start(self):
        if self.thread and self.thread.is_alive():
            return
        self.thread = threading.Thread(target=self._schedule, name="int-fac-job-scheduler", daemon=True)
        self.thread.start()
        self.wake.set()

    def _owned(self, db, owner, job_id):
        row = db.execute("SELECT * FROM jobs WHERE id=? AND owner=?", (job_id, owner)).fetchone()
        if row is None:
            raise JobNotFound("Job not found")
        return row

    def _view(self, row):
        return {**{key: row[key] for key in ("id", "n", "algorithm", "workers", "seed", "status", "created_at", "updated_at", "attempt")},
                "algorithm_params": json.loads(row["algorithm_params"]),
                "result": public_value(json.loads(row["result"])), "error": public_value(row["error"]),
                "resume_semantics": "Verified factors are retained; unresolved integers restart their search. No internal engine stack checkpoint is claimed."}

    def list(self, owner):
        with self.connection() as db:
            return [self._view(row) for row in db.execute("SELECT * FROM jobs WHERE owner=? ORDER BY created_at DESC", (owner,))]

    def get(self, owner, job_id):
        with self.connection() as db:
            return self._view(self._owned(db, owner, job_id))

    def create(self, owner, payload):
        spec = validate_input(payload)
        job_id, stamp = uuid.uuid4().hex, utcnow()
        private_directory(self.job_root / job_id)
        with self.lock, self.connection() as db:
            db.execute("INSERT INTO jobs(id,owner,n,algorithm,workers,seed,status,created_at,updated_at,result,algorithm_params) VALUES(?,?,?,?,?,?,'queued',?,?,?,?)",
                       (job_id, owner, spec["n"], spec["algorithm"], spec["workers"], spec["seed"], stamp, stamp, json.dumps(initial_snapshot(spec["n"])), json.dumps(spec["algorithm_params"])))
        self.append_event(job_id, {"type": "queued"})
        self.wake.set()
        return self.get(owner, job_id)

    def append_event(self, job_id, event):
        event = public_value(dict(event))
        stamp = utcnow()
        with self.lock, self.connection() as db:
            row = db.execute("SELECT n,result,attempt FROM jobs WHERE id=?", (job_id,)).fetchone()
            if row is None:
                raise JobNotFound("Job not found")
            if "attempt" in event and event["attempt"] != row["attempt"]:
                raise JobConflict("An obsolete attempt cannot update this job")
            event.setdefault("attempt", row["attempt"])
            if "factors" in event or "remaining" in event:
                event = verify_snapshot(row["n"], event)
                old = json.loads(row["result"])
                snapshot = {**old, **event}
                db.execute("UPDATE jobs SET result=?,updated_at=? WHERE id=?", (json.dumps(snapshot), stamp, job_id))
            cursor = db.execute("INSERT INTO events(job_id,at,payload) VALUES(?,?,?)", (job_id, stamp, json.dumps(event))).lastrowid
        record = {"cursor": cursor, "at": stamp, **event}
        path = self.job_root / job_id / "events.jsonl"
        with path.open("a") as log:
            log.write(json.dumps(record) + "\n")
        path.chmod(0o600)
        return record

    def events(self, owner, job_id, after=0):
        if type(after) is not int or after < 0:
            raise ValueError("after must be a nonnegative cursor")
        with self.connection() as db:
            row = self._owned(db, owner, job_id)
            events = [{"cursor": item["cursor"], "at": item["at"], **json.loads(item["payload"])} for item in db.execute(
                "SELECT * FROM events WHERE job_id=? AND cursor>? ORDER BY cursor LIMIT 200", (job_id, after))]
            return {"events": events, "next_cursor": events[-1]["cursor"] if events else after, "status": row["status"]}

    def cancel(self, owner, job_id):
        with self.lock, self.connection() as db:
            row = self._owned(db, owner, job_id)
            process = self.process if self.active_id == job_id else None
            if row["status"] in TERMINAL and (process is None or not self._live_group(process.pid)):
                return self._view(row)
            db.execute("UPDATE jobs SET cancel_requested=1,status=CASE WHEN status='queued' THEN 'cancelled' ELSE status END,updated_at=? WHERE id=?", (utcnow(), job_id))
            if process is None:
                db.execute("UPDATE jobs SET status='cancelled' WHERE id=?", (job_id,))
        if process is not None:
            self._terminate(process)
            if self.get(owner, job_id)["status"] == "error":
                with self.lock, self.connection() as db:
                    db.execute("UPDATE jobs SET status='cancelled',pid=NULL,updated_at=? WHERE id=?", (utcnow(), job_id))
                    self.process, self.active_id = None, None
        # The monitor consumes pending final events and marks the retained snapshot cancelled.
        until = time.monotonic() + 10
        while process is not None and self.get(owner, job_id)["status"] == "running" and time.monotonic() < until:
            time.sleep(0.02)
        self.append_event(job_id, {"type": "cancelled", "process_reaped": process is None or process.poll() is not None})
        return self.get(owner, job_id)

    def resume(self, owner, job_id):
        with self.lock, self.connection() as db:
            row = self._owned(db, owner, job_id)
            if row["status"] not in {"partial", "cancelled", "interrupted", "error"}:
                raise JobConflict("Only an incomplete stopped job can resume")
            snapshot = verify_snapshot(row["n"], json.loads(row["result"]))
            nonterminal = [item for item in snapshot["factors"] if item["primality"] != "prime"]
            snapshot["factors"] = [item for item in snapshot["factors"] if item["primality"] == "prime"]
            snapshot["remaining"] += [str(pow(int(item["value"]), item["exponent"])) for item in nonterminal]
            snapshot.update({"status": "partial", "factorization_complete": False})
            snapshot = verify_snapshot(row["n"], snapshot)
            if not snapshot["remaining"]:
                raise JobConflict("No unresolved integer remains to search")
            db.execute("UPDATE jobs SET status='queued',attempt=attempt+1,cancel_requested=0,error=NULL,pid=NULL,result=?,updated_at=? WHERE id=?", (json.dumps(snapshot), utcnow(), job_id))
        self.append_event(job_id, {"type": "resumed", "retained_factors": snapshot["factors"], "resume_semantics": "Restart unresolved searches; no internal native engine checkpoint."})
        self.wake.set()
        return self.get(owner, job_id)

    @classmethod
    def _stop_group(cls, group):
        if not cls._live_group(group):
            return
        try:
            os.killpg(group, signal.SIGTERM)
        except ProcessLookupError:
            return
        until = time.monotonic() + 5
        while cls._live_group(group) and time.monotonic() < until:
            time.sleep(0.02)
        if cls._live_group(group):
            try:
                os.killpg(group, signal.SIGKILL)
            except ProcessLookupError:
                return
        until = time.monotonic() + 5
        while cls._live_group(group) and time.monotonic() < until:
            time.sleep(0.02)
        if cls._live_group(group):
            raise RuntimeError("Native process group did not stop")

    @classmethod
    def _terminate(cls, process):
        cls._stop_group(process.pid)
        process.wait(timeout=5)

    def _recover_process(self, row):
        pid = row["pid"]
        if not pid or not self._live_group(pid):
            return
        expected = self.job_root / row["id"] / f"spec-{row['attempt']}.json"
        spec = json.loads(expected.read_text())
        tag = spec.get("process_tag")
        if not tag:
            raise RuntimeError("A live prior native group has no verifiable attempt identity")
        for proc in Path("/proc").glob("[0-9]*"):
            try:
                fields = (proc / "stat").read_text().rsplit(")", 1)[1].split()
                if int(fields[2]) != pid or fields[0] == "Z":
                    continue
                environment = dict(part.split(b"=", 1) for part in (proc / "environ").read_bytes().split(b"\0") if b"=" in part)
                if (proc.stat().st_uid != os.getuid()
                        or environment.get(b"INT_FAC_RUN_TAG") != tag.encode()
                        or environment.get(b"INT_FAC_JOB_ID") != row["id"].encode()
                        or environment.get(b"INT_FAC_ATTEMPT") != str(row["attempt"]).encode()):
                    raise RuntimeError("Prior process group identity is not verifiable; refusing new computation")
            except (FileNotFoundError, ProcessLookupError):
                continue
        self._stop_group(pid)

    @staticmethod
    def _live_group(group):
        """Linux evidence of live group members; zombies no longer consume work."""
        for path in Path("/proc").glob("[0-9]*/stat"):
            try:
                fields = path.read_text().rsplit(")", 1)[1].split()
                if int(fields[2]) == group and fields[0] != "Z":
                    return True
            except (OSError, ValueError, IndexError):
                continue
        return False

    def _schedule(self):
        while not self.stopping.is_set():
            with self.lock, self.connection() as db:
                row = db.execute("SELECT * FROM jobs WHERE status='queued' ORDER BY created_at LIMIT 1").fetchone()
                if row:
                    db.execute("UPDATE jobs SET status='running',updated_at=? WHERE id=?", (utcnow(), row["id"]))
                    row = db.execute("SELECT * FROM jobs WHERE id=?", (row["id"],)).fetchone()
            if row:
                try:
                    self._run(row)
                except Exception as error:
                    with self.lock, self.connection() as db:
                        db.execute("UPDATE jobs SET status='error',error=?,updated_at=? WHERE id=? AND attempt=? AND status='running'",
                                   (f"Native job preparation failed: {error}", utcnow(), row["id"], row["attempt"]))
            else:
                self.wake.wait(0.5)
                self.wake.clear()

    def _run(self, row):
        job_id = row["id"]
        directory = self.job_root / job_id
        snapshot = verify_snapshot(row["n"], json.loads(row["result"]))
        spec = {key: row[key] for key in ("n", "algorithm", "workers", "seed")}
        spec.update({"job_id": job_id, "job_dir": str(directory), "attempt": row["attempt"], "process_tag": uuid.uuid4().hex,
                     "algorithm_params": json.loads(row["algorithm_params"]),
                     "resume": {"factors": snapshot["factors"], "remaining": snapshot["remaining"]}})
        if row["algorithm"] == "ecm":
            params = json.loads(row["algorithm_params"])
            if "b1" in params:
                spec["ecm_b1"] = params["b1"]
            if "curves" in params:
                spec["ecm_curves"] = params["curves"]
        spec_path = directory / f"spec-{row['attempt']}.json"
        spec_path.write_text(json.dumps(spec))
        spec_path.chmod(0o600)
        process, final, error = None, None, None
        try:
            environment = {key: value for key, value in os.environ.items() if key in {"PATH", "HOME", "LANG", "LC_ALL", "LD_LIBRARY_PATH"}}
            environment.update({"PYTHONUNBUFFERED": "1", "PYTHONDONTWRITEBYTECODE": "1", "INT_FAC_HOME": str(self.home),
                                "INT_FAC_JOB_ID": job_id, "INT_FAC_ATTEMPT": str(row["attempt"]), "INT_FAC_RUN_TAG": spec["process_tag"]})
            with (directory / f"stderr-{row['attempt']}.log").open("w") as stderr:
                os.chmod(stderr.name, 0o600)
                with self.lock:
                    with self.connection() as db:
                        current = db.execute("SELECT cancel_requested,status,attempt FROM jobs WHERE id=?", (job_id,)).fetchone()
                    if current[0] or current[1] != "running" or current[2] != row["attempt"] or self.stopping.is_set():
                        raise InterruptedError("Job cancelled before process launch")
                    process = subprocess.Popen([*self.worker_command, str(spec_path)], cwd=Path(__file__).resolve().parents[1],
                                               env=environment, start_new_session=True, stdout=subprocess.PIPE,
                                               stderr=stderr, text=True, bufsize=1)
                    self.process, self.active_id = process, job_id
                    with self.connection() as db:
                        db.execute("UPDATE jobs SET pid=? WHERE id=?", (process.pid, job_id))
                self.append_event(job_id, {"type": "running", "pid": process.pid, "attempt": row["attempt"]})
                for line in process.stdout:
                    if not line.strip():
                        continue
                    event = json.loads(line)
                    if not isinstance(event, dict):
                        raise ValueError("Worker emitted an invalid event")
                    record = self.append_event(job_id, {**event, "attempt": row["attempt"]})
                    if event.get("type") == "result":
                        final = verify_snapshot(row["n"], event)
                    if event.get("type") == "error":
                        error = str(event.get("message", "Native worker failed"))
                process.wait()
                if process.returncode and not error:
                    error = ("Operating system terminated the worker (possible memory/resource exhaustion or external termination); no completed conclusion is claimed"
                             if process.returncode == -signal.SIGKILL else
                             f"Native worker exited with code {process.returncode}; inspect its private runtime log")
        except BaseException as exc:
            error = str(exc)
            if process is not None:
                self._terminate(process)
        finally:
            with self.lock, self.connection() as db:
                state = db.execute("SELECT cancel_requested,status,attempt FROM jobs WHERE id=?", (job_id,)).fetchone()
                if state[2] != row["attempt"] or state[1] != "running":
                    # A pre-launch cancel/resume already advanced this job. The old attempt owns no write.
                    return
                if state[0]:
                    status = "cancelled"
                elif self.stopping.is_set():
                    status = "interrupted"
                elif error:
                    status = "error"
                elif final is not None:
                    status = "complete" if final.get("status") == "complete" else "partial"
                else:
                    status, error = "error", "Worker exited without a verified final result"
                db.execute("UPDATE jobs SET status=?,pid=NULL,error=?,updated_at=? WHERE id=?", (status, error, utcnow(), job_id))
                group_live = process is not None and self._live_group(process.pid)
                if group_live:
                    # Never start a second job while a previous native group could still be working.
                    self.stopping.set()
                else:
                    self.process, self.active_id = None, None
            try:
                self.append_event(job_id, {"type": "finished", "status": status, "attempt": row["attempt"], "process_reaped": process is None or process.poll() is not None})
            except JobConflict:
                pass

    def close(self):
        self.stopping.set()
        self.wake.set()
        with self.lock:
            process = self.process
        if process is not None:
            self._terminate(process)
        if self.thread is not None:
            self.thread.join(timeout=12)
            if self.thread.is_alive():
                raise RuntimeError("Worker monitor did not stop")
        if not self.lock_file.closed:
            fcntl.flock(self.lock_file.fileno(), fcntl.LOCK_UN)
            self.lock_file.close()
