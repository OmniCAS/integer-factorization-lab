"""Durable jobs; only fixed Python worker commands are ever executed."""
from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import fcntl
import math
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
# Two scheduler lanes: owner jobs (one at a time, any size) and bounded guest trials (one at a time).
LANES = ("owner", "guest")
GUEST_OWNER_PREFIX = "guest:"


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
    if not isinstance(payload, dict) or set(payload) - {"n", "algorithm", "workers", "seed", "algorithm_params", "limits"}:
        raise ValueError("Only n, algorithm, workers, seed, allowed algorithm_params and limits are accepted")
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
    limits = payload.get("limits", {})
    if not isinstance(limits, dict) or set(limits) - {"seconds", "operations"}:
        raise ValueError("limits supports only seconds and operations")
    seconds, operations = limits.get("seconds", 0), limits.get("operations", 0)
    try:
        finite_seconds = type(seconds) in (int, float) and math.isfinite(seconds)
    except OverflowError:
        finite_seconds = False
    if not finite_seconds or seconds < 0:
        raise ValueError("limits.seconds must be a finite nonnegative number")
    if type(operations) is not int or operations < 0:
        raise ValueError("limits.operations must be a nonnegative integer")
    if operations:
        from .engines import engine_registry
        if not engine_registry().get(algorithm, {}).get("operationBudgetSupported", False):
            raise ValueError("This engine cannot count an operation budget; use limits.seconds or zero operations")
    return {"n": n, "algorithm": algorithm, "workers": workers, "seed": seed,
            "algorithm_params": params, "limits": {"seconds": seconds, "operations": operations}}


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
        # Live worker processes by job id. Guest trials run in their own lane, so a long owner job
        # never blocks a 5-second guest run and a guest run never delays an owner job.
        self.active = {}
        self._lane_of = {}
        self.threads = {}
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
                CREATE INDEX IF NOT EXISTS job_events ON events(job_id,cursor);
                CREATE TABLE IF NOT EXISTS attempts (
                job_id TEXT NOT NULL, attempt INTEGER NOT NULL, configuration TEXT NOT NULL,
                started_at TEXT, ended_at TEXT, status TEXT NOT NULL, termination_reason TEXT,
                timing TEXT NOT NULL DEFAULT '{}', result TEXT, PRIMARY KEY(job_id,attempt));""")
            columns = {item["name"] for item in db.execute("PRAGMA table_info(jobs)")}
            if "limits" not in columns:
                db.execute("ALTER TABLE jobs ADD COLUMN limits TEXT NOT NULL DEFAULT '{\"seconds\":0,\"operations\":0}'")
            if "termination_reason" not in columns:
                db.execute("ALTER TABLE jobs ADD COLUMN termination_reason TEXT")
            attempt_columns = {item["name"] for item in db.execute("PRAGMA table_info(attempts)")}
            if "result" not in attempt_columns:
                db.execute("ALTER TABLE attempts ADD COLUMN result TEXT")
            for existing in db.execute("SELECT * FROM jobs").fetchall():
                db.execute("INSERT OR IGNORE INTO attempts(job_id,attempt,configuration,status,timing) VALUES(?,?,?,?,?)",
                           (existing["id"], existing["attempt"], json.dumps(self._configuration(existing)), existing["status"],
                            json.dumps({"history_source": "legacy-current-snapshot"})))
            old_running = [dict(row) for row in db.execute("SELECT id,pid,attempt FROM jobs WHERE status='running'")]
            # Never kill a recycled PID. Only this exact controlled worker may be reclaimed.
            for previous in old_running:
                self._recover_process(previous)
            # A restart does not pretend an old native stack can be resumed.
            stamp = utcnow()
            for previous in old_running:
                db.execute("UPDATE attempts SET status='interrupted',termination_reason='service-recovery',ended_at=? WHERE job_id=? AND attempt=?",
                           (stamp, previous["id"], previous["attempt"]))
            db.execute("UPDATE jobs SET status='interrupted',termination_reason='service-recovery',pid=NULL,updated_at=? WHERE status='running'", (stamp,))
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

    @property
    def process(self):
        """The running owner job's process, if any (single-lane view kept for callers and tests)."""
        with self.lock:
            return next((process for job_id, process in self.active.items() if self._lane_of.get(job_id) == "owner"), None)

    def start(self):
        for lane in LANES:
            thread = self.threads.get(lane)
            if thread and thread.is_alive():
                continue
            self.threads[lane] = threading.Thread(target=self._schedule, args=(lane,), name=f"int-fac-job-scheduler-{lane}", daemon=True)
            self.threads[lane].start()
        self.wake.set()

    def _owned(self, db, owner, job_id):
        row = db.execute("SELECT * FROM jobs WHERE id=? AND owner=?", (job_id, owner)).fetchone()
        if row is None:
            raise JobNotFound("Job not found")
        return row

    def _view(self, row):
        with self.connection() as db:
            history = [{"attempt": item["attempt"], "configuration": json.loads(item["configuration"]),
                        "started_at": item["started_at"], "ended_at": item["ended_at"],
                        "status": item["status"], "termination_reason": item["termination_reason"],
                        "timing": public_value(json.loads(item["timing"])),
                        "result": public_value(json.loads(item["result"])) if item["result"] else None}
                       for item in db.execute("SELECT * FROM attempts WHERE job_id=? ORDER BY attempt", (row["id"],))]
        return {**{key: row[key] for key in ("id", "n", "algorithm", "workers", "seed", "status", "created_at", "updated_at", "attempt")},
                "algorithm_params": json.loads(row["algorithm_params"]),
                "limits": json.loads(row["limits"]), "termination_reason": row["termination_reason"],
                "attempt_history": history,
                "result": public_value(json.loads(row["result"])), "error": public_value(row["error"]),
                "resume_semantics": "Verified factors and exact unverified splits with their timing are retained; unresolved integers restart their search or proof. No internal engine stack checkpoint is claimed."}

    @staticmethod
    def _configuration(row):
        return {"algorithm": row["algorithm"], "workers": row["workers"], "seed": row["seed"],
                "algorithm_params": json.loads(row["algorithm_params"]), "limits": json.loads(row["limits"])}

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
            db.execute("INSERT INTO jobs(id,owner,n,algorithm,workers,seed,status,created_at,updated_at,result,algorithm_params,limits) VALUES(?,?,?,?,?,?,'queued',?,?,?,?,?)",
                       (job_id, owner, spec["n"], spec["algorithm"], spec["workers"], spec["seed"], stamp, stamp, json.dumps(initial_snapshot(spec["n"])), json.dumps(spec["algorithm_params"]), json.dumps(spec["limits"])))
            db.execute("INSERT INTO attempts(job_id,attempt,configuration,status) VALUES(?,0,?,'queued')",
                       (job_id, json.dumps({key: value for key, value in spec.items() if key != "n"})))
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
            if event.get("type") in {"factor", "checkpoint", "verification", "factor-verified", "factor-validation", "primality-start", "progress"}:
                prior = db.execute("SELECT timing FROM attempts WHERE job_id=? AND attempt=?", (job_id, row["attempt"])).fetchone()
                timing = json.loads(prior[0]) if prior else {}
                timing.update({key: event[key] for key in ("phase", "phase_times", "timings", "wall_seconds", "cpu_seconds", "operations_used", "operations_supported") if key in event})
                if event.get("type") != "progress":
                    timing["last_factor_event_at"] = stamp
                db.execute("UPDATE attempts SET timing=? WHERE job_id=? AND attempt=?", (json.dumps(timing), job_id, row["attempt"]))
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
            process = self.active.get(job_id)
            if row["status"] in TERMINAL and (process is None or not self._live_group(process.pid)):
                return self._view(row)
            db.execute("UPDATE jobs SET cancel_requested=1,status=CASE WHEN status='queued' THEN 'cancelled' ELSE status END,updated_at=? WHERE id=?", (utcnow(), job_id))
            if process is None:
                db.execute("UPDATE jobs SET status='cancelled' WHERE id=?", (job_id,))
                db.execute("UPDATE attempts SET status='cancelled',termination_reason='user-cancel',ended_at=?,result=? WHERE job_id=? AND attempt=?",
                           (utcnow(), row["result"], job_id, row["attempt"]))
                db.execute("UPDATE jobs SET termination_reason='user-cancel' WHERE id=?", (job_id,))
        if process is not None:
            self._terminate(process)
            if self.get(owner, job_id)["status"] == "error":
                with self.lock, self.connection() as db:
                    db.execute("UPDATE jobs SET status='cancelled',pid=NULL,updated_at=? WHERE id=?", (utcnow(), job_id))
                    self.active.pop(job_id, None)
        # The monitor consumes pending final events and marks the retained snapshot cancelled.
        until = time.monotonic() + 10
        while process is not None and self.get(owner, job_id)["status"] == "running" and time.monotonic() < until:
            time.sleep(0.02)
        self.append_event(job_id, {"type": "cancelled", "process_reaped": process is None or process.poll() is not None})
        return self.get(owner, job_id)

    def resume(self, owner, job_id, overrides=None):
        overrides = {} if overrides is None else overrides
        allowed = {"algorithm", "workers", "seed", "algorithm_params", "limits"}
        if not isinstance(overrides, dict) or set(overrides) - allowed:
            raise ValueError("Resume accepts only algorithm, workers, seed, algorithm_params and limits; n is immutable")
        with self.lock, self.connection() as db:
            row = self._owned(db, owner, job_id)
            if row["status"] not in {"partial", "cancelled", "interrupted", "error"}:
                raise JobConflict("Only an incomplete stopped job can resume")
            if job_id in self.active and self._live_group(self.active[job_id].pid):
                raise JobConflict("Wait until the previous process group is fully stopped")
            requested = {"n": row["n"], **self._configuration(row), **overrides}
            if overrides.get("algorithm", row["algorithm"]) != row["algorithm"] and "algorithm_params" not in overrides:
                requested["algorithm_params"] = {}
            configuration = validate_input(requested)
            previous = verify_snapshot(row["n"], json.loads(row["result"]))
            split_values = [int(item["value"]) for item in previous["factors"]] + [int(item) for item in previous["remaining"]]
            if configuration["algorithm"] in {"aks", "primality", "pocklington"} and any(value < int(row["n"]) for value in split_values):
                raise ValueError("Primality engines test the original n and cannot resume a nontrivial split. Continue its factorization with rho, ECM or FLINT; start a separate primality job for the integer to test.")
            # Only reusable arithmetic and per-factor provenance belong to a new attempt.
            # The old algorithm's decision, certificates, totals and stop reason stay in history.
            snapshot = verify_snapshot(row["n"], {**initial_snapshot(row["n"]),
                "factors": previous["factors"], "remaining": previous["remaining"],
                "factor_history": previous.get("factor_history", [])})
            if not snapshot["remaining"] and all(item["primality"] == "prime" for item in snapshot["factors"]):
                raise JobConflict("No unresolved integer remains to search")
            stamp, attempt = utcnow(), row["attempt"] + 1
            db.execute("UPDATE attempts SET result=? WHERE job_id=? AND attempt=?",
                       (json.dumps(previous), job_id, row["attempt"]))
            db.execute("UPDATE jobs SET status='queued',attempt=?,algorithm=?,workers=?,seed=?,algorithm_params=?,limits=?,termination_reason=NULL,cancel_requested=0,error=NULL,pid=NULL,result=?,updated_at=? WHERE id=?",
                       (attempt, configuration["algorithm"], configuration["workers"], configuration["seed"], json.dumps(configuration["algorithm_params"]),
                        json.dumps(configuration["limits"]), json.dumps(snapshot), stamp, job_id))
            db.execute("INSERT INTO attempts(job_id,attempt,configuration,status) VALUES(?,?,?,'queued')",
                       (job_id, attempt, json.dumps({key: value for key, value in configuration.items() if key != "n"})))
        self.append_event(job_id, {"type": "resumed", "retained_factors": snapshot["factors"], "configuration": {key: value for key, value in configuration.items() if key != "n"}, "resume_semantics": "Restart unresolved searches; no internal native engine checkpoint."})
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

    def _schedule(self, lane="owner"):
        guest = 1 if lane == "guest" else 0
        while not self.stopping.is_set():
            with self.lock, self.connection() as db:
                row = db.execute("SELECT * FROM jobs WHERE status='queued' AND (owner LIKE 'guest:%') = ? ORDER BY created_at LIMIT 1", (guest,)).fetchone()
                if row:
                    db.execute("UPDATE jobs SET status='running',updated_at=? WHERE id=?", (utcnow(), row["id"]))
                    db.execute("UPDATE attempts SET status='running',started_at=? WHERE job_id=? AND attempt=?", (utcnow(), row["id"], row["attempt"]))
                    row = db.execute("SELECT * FROM jobs WHERE id=?", (row["id"],)).fetchone()
            if row:
                try:
                    self._run(row)
                except Exception as error:
                    with self.lock, self.connection() as db:
                        stamp = utcnow()
                        db.execute("UPDATE jobs SET status='error',termination_reason='preparation-error',error=?,updated_at=? WHERE id=? AND attempt=? AND status='running'",
                                   (f"Native job preparation failed: {error}", stamp, row["id"], row["attempt"]))
                        db.execute("UPDATE attempts SET status='error',termination_reason='preparation-error',ended_at=? WHERE job_id=? AND attempt=? AND status='running'",
                                   (stamp, row["id"], row["attempt"]))
            else:
                self.wake.wait(0.5)
                self.wake.clear()

    def _run(self, row):
        job_id = row["id"]
        directory = self.job_root / job_id
        snapshot = verify_snapshot(row["n"], json.loads(row["result"]))
        spec = {key: row[key] for key in ("n", "algorithm", "workers", "seed")}
        spec.update({"job_id": job_id, "job_dir": str(directory), "attempt": row["attempt"], "process_tag": uuid.uuid4().hex,
                     "trusted_resume": True,
                     "algorithm_params": json.loads(row["algorithm_params"]),
                     "limits": json.loads(row["limits"]),
                     "resume": {"factors": snapshot["factors"], "remaining": snapshot["remaining"],
                                "factor_history": snapshot.get("factor_history", [])}})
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
        finished, time_budget_hit = threading.Event(), threading.Event()
        watchdog = None
        run_started = time.monotonic()

        def watch_time_budget(active_process):
            seconds = spec["limits"]["seconds"]
            while not finished.is_set():
                left = seconds - (time.monotonic() - run_started)
                if left <= 0:
                    time_budget_hit.set()
                    try:
                        self._terminate(active_process)
                        self.append_event(job_id, {"type": "budget", "attempt": row["attempt"], "phase": "stopping", "termination_reason": "time-budget"})
                    except BaseException:
                        # The monitor preserves an error if a physical process cannot be reclaimed.
                        pass
                    return
                finished.wait(min(left, 1.0))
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
                    self.active[job_id] = process
                    self._lane_of[job_id] = "guest" if row["owner"].startswith(GUEST_OWNER_PREFIX) else "owner"
                    with self.connection() as db:
                        db.execute("UPDATE jobs SET pid=? WHERE id=?", (process.pid, job_id))
                if spec["limits"]["seconds"] > 0:
                    watchdog = threading.Thread(target=watch_time_budget, args=(process,), name=f"int-fac-deadline-{job_id}", daemon=True)
                    watchdog.start()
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
            finished.set()
            if watchdog is not None:
                watchdog.join(timeout=11)
            with self.lock, self.connection() as db:
                state = db.execute("SELECT cancel_requested,status,attempt FROM jobs WHERE id=?", (job_id,)).fetchone()
                if state[2] != row["attempt"] or state[1] != "running":
                    # A pre-launch cancel/resume already advanced this job. The old attempt owns no write.
                    return
                if state[0]:
                    status, reason = "cancelled", "user-cancel"
                elif self.stopping.is_set():
                    status, reason = "interrupted", "service-shutdown"
                elif time_budget_hit.is_set():
                    status, reason, error = "partial", "time-budget", None
                elif error:
                    status, reason = "error", "worker-error"
                elif final is not None:
                    status = "complete" if final.get("status") == "complete" else "partial"
                    reason = final.get("termination_reason") or final.get("reason") or ("completed" if status == "complete" else "engine-partial")
                else:
                    status, reason, error = "error", "missing-result", "Worker exited without a verified final result"
                stamp = utcnow()
                snapshot = verify_snapshot(row["n"], json.loads(db.execute("SELECT result FROM jobs WHERE id=?", (job_id,)).fetchone()[0]))
                if status in {"partial", "cancelled", "interrupted", "error"}:
                    snapshot.update({"status": "partial", "termination_reason": reason})
                db.execute("UPDATE jobs SET status=?,termination_reason=?,pid=NULL,error=?,result=?,updated_at=? WHERE id=?", (status, reason, error, json.dumps(snapshot), stamp, job_id))
                timing_row = db.execute("SELECT timing FROM attempts WHERE job_id=? AND attempt=?", (job_id, row["attempt"])).fetchone()
                timing = json.loads(timing_row[0]) if timing_row else {}
                timing.update({"wall_seconds": time.monotonic() - run_started})
                if final:
                    timing.update({key: final[key] for key in ("cpu_seconds", "phase_times", "timings", "operations_used", "operations_supported") if key in final})
                db.execute("UPDATE attempts SET status=?,termination_reason=?,ended_at=?,timing=?,result=? WHERE job_id=? AND attempt=?",
                           (status, reason, stamp, json.dumps(timing), json.dumps(snapshot), job_id, row["attempt"]))
                group_live = process is not None and self._live_group(process.pid)
                if group_live:
                    # Never start a second job while a previous native group could still be working.
                    self.stopping.set()
                else:
                    self.active.pop(job_id, None)
                    self._lane_of.pop(job_id, None)
            try:
                self.append_event(job_id, {"type": "finished", "status": status, "termination_reason": reason, "attempt": row["attempt"], "process_reaped": process is None or process.poll() is not None})
            except JobConflict:
                pass

    def close(self):
        self.stopping.set()
        self.wake.set()
        with self.lock:
            processes = list(self.active.values())
        for process in processes:
            self._terminate(process)
        for thread in self.threads.values():
            thread.join(timeout=12)
            if thread.is_alive():
                raise RuntimeError("Worker monitor did not stop")
        if not self.lock_file.closed:
            fcntl.flock(self.lock_file.fileno(), fcntl.LOCK_UN)
            self.lock_file.close()
