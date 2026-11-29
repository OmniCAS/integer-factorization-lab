"""Serial short child processes with wall deadlines, not a /proc profiler.

On POSIX timeout terminates the new child process group. CPU is reaped-child
user+system time and includes interpreter/import/setup overhead; the child's
internal process_time additionally isolates its run+validation interval.
Optional plugin subprocesses must remain in that group; daemonizing plugins
are unsupported. This is a synthetic-check runner, not a hardened sandbox.
"""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import shlex
import signal
import subprocess
import sys
import time

from .registry import PracticeCase

ROOT = Path(__file__).resolve().parents[1]
INFRASTRUCTURE = ("algorithms/__init__.py", "algorithms/budget.py", "practices/__init__.py",
                  "practices/registry.py", "practices/runner.py", "practices/_worker.py", "practices/__main__.py")


def source_evidence(case):
    evidence = []
    for filename in dict.fromkeys((*case.implementation, *INFRASTRUCTURE)):
        relative = Path(filename)
        if relative.is_absolute() or ".." in relative.parts:
            raise ValueError("implementation evidence must stay repository-relative")
        resolved = (ROOT/relative).resolve()
        if not resolved.is_relative_to(ROOT):
            raise ValueError("implementation symlink escapes repository")
        evidence.append({"path": relative.as_posix(), "sha256": hashlib.sha256(resolved.read_bytes()).hexdigest()})
    return evidence


def child_cpu():
    try:
        import resource
        value = resource.getrusage(resource.RUSAGE_CHILDREN)
        return value.ru_utime+value.ru_stime
    except (ImportError, AttributeError):
        return None


def replay(case_id, seconds, budget, plugins):
    command = [f"python{sys.version_info.major}.{sys.version_info.minor}", "-m", "practices", "--case", case_id, "--seconds", str(seconds), "--budget", str(budget), "--json"]
    for plugin in plugins:
        command += ["--plugin", plugin]
    return shlex.join(command)


def run_case(case: PracticeCase, *, seconds=5.0, budget=1_000_000, plugins=()):
    if isinstance(seconds, bool) or not math.isfinite(seconds) or seconds <= 0:
        raise ValueError("a finite positive hard wall limit is required")
    if isinstance(budget, bool) or not isinstance(budget, int) or budget < 0:
        raise ValueError("budget must be a nonnegative integer")
    result = {"schemaVersion": 1, **case.description(), "synthetic": True,
              "referenceAnswersUsed": False,
              "observedAt": datetime.now(timezone.utc).isoformat(),
              "limits": {"hardWallSeconds": seconds, "cooperativeOperations": budget,
                         "processes": "one direct worker; optional descendants stay in its process group",
                         "memoryLimitBytes": None},
              "sourceEvidence": source_evidence(case),
              "replayCommand": replay(case.id, seconds, budget, plugins)}
    args = [sys.executable, "-m", "practices._worker", "--case", case.id, "--budget", str(budget)]
    for plugin in plugins:
        args += ["--plugin", plugin]
    env = {**os.environ, "PYTHONDONTWRITEBYTECODE": "1"}
    started, cpu_before = time.perf_counter(), child_cpu()
    process = subprocess.Popen(args, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                               text=True, start_new_session=os.name == "posix")
    timed_out = False
    try:
        stdout, stderr = process.communicate(timeout=seconds)
    except subprocess.TimeoutExpired:
        timed_out = True
        if os.name == "posix":
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        else:
            process.kill()
        stdout, stderr = process.communicate()
    wall, cpu_after = time.perf_counter()-started, child_cpu()
    cpu = None if cpu_before is None or cpu_after is None else cpu_after-cpu_before
    if timed_out:
        payload = {"status": "timeout", "outputs": None, "validation": {"passed": None, "checks": [], "reason": "worker exceeded hard wall limit"}, "operationsUsed": None, "error": None}
    else:
        try:
            payload = json.loads(stdout)
            if not isinstance(payload, dict):
                raise ValueError("not a result object")
        except (ValueError, TypeError):
            payload = {"status": "error", "outputs": None, "validation": {"passed": None, "checks": []}, "error": {"type": "InvalidWorkerJSON"}}
    result.update(payload)
    result.update(exitCode=process.returncode,
                  timing={"wallSeconds": wall, "cpuSeconds": cpu,
                          "workerWallSeconds": result.pop("workerWallSeconds", None),
                          "workerCpuSeconds": result.pop("workerCpuSeconds", None),
                          "algorithmWallSeconds": result.pop("algorithmWallSeconds", None),
                          "validationWallSeconds": result.pop("validationWallSeconds", None),
                          "scope": "outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler"},
                  stderrEvidence={"bytes": len(stderr.encode()), "sha256": hashlib.sha256(stderr.encode()).hexdigest()})
    # Large mathematical values must remain decimal strings; fail loudly if an
    # extension accidentally emits a lossy JavaScript number or non-JSON value.
    def safe(value):
        if isinstance(value, int) and not isinstance(value, bool) and abs(value)>2**53-1:
            raise ValueError("large mathematical values must be decimal strings")
        if isinstance(value, dict):
            for item in value.values():safe(item)
        elif isinstance(value, (list, tuple)):
            for item in value:safe(item)
    safe(result)
    json.dumps(result, allow_nan=False)
    return result


def run_cases(cases, *, seconds=5.0, budget=1_000_000, plugins=()):
    return {"schemaVersion": 1, "kind": "synthetic-practice-results",
            "observedAt": datetime.now(timezone.utc).isoformat(),
            "environment": {"python": platform.python_version(), "implementation": platform.python_implementation(),
                            "system": platform.system(), "machine": platform.machine()},
            "qualification": "Synthetic checks of explicitly stated conditions; not 2018 measurements, not general algorithm rankings. Message outputs are not factorizations. Cases run serially in separate bounded child processes.",
            "cases": [run_case(case, seconds=seconds, budget=budget, plugins=plugins) for case in cases]}
