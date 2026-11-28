"""Owned wrapper: computation only, line-buffered strict JSON checkpoints."""
from __future__ import annotations

import hashlib
import json
import math
import os
from pathlib import Path
import platform
import resource
import shutil
import subprocess
import sys
import time

from . import PROTOCOL
from .protocol import checkpoint, decimal

ROOT = Path(__file__).resolve().parents[1]


def emit(kind, **data):
    print(json.dumps({"protocol": PROTOCOL, "type": kind, **data}, ensure_ascii=False), flush=True)


def configure(spec):
    memory = int(spec["memory_bytes"])
    memory_enforced, memory_note = True, None
    try:
        resource.setrlimit(resource.RLIMIT_AS, (memory, memory))
    except (ValueError, OSError) as error:
        if sys.platform.startswith("linux"):
            raise
        # Darwin aliases RLIMIT_AS to an unsupported RSS limit. Small control
        # tests can run, but this must never masquerade as a comparable Linux run.
        memory_enforced, memory_note = False, str(error)
    os.setpriority(os.PRIO_PROCESS, 0, int(spec["nice"]))
    cpu = spec.get("cpu")
    if cpu is not None:
        if not hasattr(os, "sched_setaffinity"):
            raise RuntimeError("requested CPU affinity unavailable on this platform")
        os.sched_setaffinity(0, {int(cpu)})
    for name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
        os.environ[name] = "1"
    effective = {"memory_bytes": resource.getrlimit(resource.RLIMIT_AS)[0],
                 "memory_limit_enforced": memory_enforced, "memory_limit_note": memory_note,
                 "nice": os.getpriority(os.PRIO_PROCESS, 0),
                 "cpu_affinity": sorted(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else None,
                 "workers": 1, "native_threads": 1}
    emit("metadata", effective_limits=effective, versions=versions(spec))


def versions(spec):
    result = {"python": sys.version, "implementation": platform.python_implementation(),
              "platform": platform.platform(), "machine": platform.machine(),
              "sources": {}}
    for directory in ("algorithms", "server", "benchmarks", "integrations"):
        for path in sorted((ROOT / directory).glob("*.py")):
            result["sources"][path.relative_to(ROOT).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    try:
        import flint
        flint.ctx.threads = 1
        result.update(python_flint=flint.__version__, flint=flint.__FLINT_VERSION__,
                      gmp=getattr(flint, "__GMP_VERSION__", "not exposed by python-flint"))
    except ImportError:
        result.update(python_flint=None, flint=None, gmp="not applicable to Python integers; native version unavailable")
    return result


def _parts_checkpoint(n, parts, started, phase="split"):
    print(json.dumps(checkpoint(str(n), [{"value": str(value), "exponent": 1} for value, found in parts if found],
                                 [str(value) for value, found in parts if not found],
                                 phase=phase, algorithm_elapsed_seconds=time.monotonic() - started)), flush=True)


def python_backend(spec):
    from algorithms.budget import Budget, BudgetExceeded
    from algorithms.factor import find_factor
    from algorithms.primality import primality_test
    n, seed = int(spec["n"]), int(spec["seed"])
    method = spec["method"].split(":", 1)[1]
    params = dict(spec.get("parameters", {}))
    steps = int(params.pop("operations", 10 ** 18))
    rounds = int(params.pop("rounds", 16))
    # These are explicit local search limits, distinct from the hard parent cap.
    defaults = dict(trial_limit=10 ** 12, fermat_steps=10 ** 12, rho_steps=10 ** 12,
                    b1=50000, curves=10 ** 6, qs_bound=1000, qs_candidates=10 ** 7)
    defaults.update(params)
    budget, started = Budget(steps), time.monotonic()
    parts, pending, reason = [(n, False)] if n > 1 else [], [n] if n > 1 else [], None
    try:
        while pending:
            current = pending.pop()
            if primality_test(current, rounds=rounds, seed=seed, budget=budget).is_candidate_prime:
                index = parts.index((current, False)) if (current, False) in parts else parts.index((current, True))
                parts[index] = (current, True)
                _parts_checkpoint(n, parts, started, "terminal-candidate")
                continue
            divisor = find_factor(current, method=method, seed=seed, budget=budget, **defaults)
            if divisor is None:
                continue
            index = next(i for i, pair in enumerate(parts) if pair[0] == current)
            parts[index:index + 1] = [(divisor, True), (current // divisor, True)]
            _parts_checkpoint(n, parts, started)
            pending.extend((current // divisor, divisor))
    except BudgetExceeded as error:
        reason = error.reason
    _parts_checkpoint(n, parts, started, "finished")
    emit("result", status="budget" if reason else "returned", stop_reason=reason,
         operations=budget.used, algorithm_wall_seconds=time.monotonic() - started,
         parameters=defaults, primality_in_search="Miller–Rabin prefilter; independently reclassified later")


def native_backend(spec):
    try:
        from server import engines
        engines._library()
    except ImportError as error:
        emit("result", status="unavailable", message=str(error))
        return
    # Avoid the service's user-home executable fallback. Only explicit config/PATH.
    executable = spec.get("ecm_binary") or os.environ.get("IFLAB_ECM") or shutil.which("ecm")
    engines._ecm_binary = lambda: executable
    parameters = spec.get("parameters", {})
    request = {"n": spec["n"], "algorithm": spec["method"].split(":")[1], "seed": spec["seed"],
               "workers": 1, "job_dir": spec["job_dir"],
               "limits": {"seconds": 0, "operations": parameters.get("operations", 0)},
               "ecm_b1": parameters.get("b1", 50000), "ecm_curves": parameters.get("curves", 0)}
    def event(message):
        if message["type"] == "checkpoint":
            print(json.dumps(checkpoint(spec["n"], message["factors"], message["remaining"],
                                        phase=message.get("phase"),
                                        algorithm_elapsed_seconds=message.get("wall_seconds"))), flush=True)
        else:
            emit("phase", native_event=message)
    result = engines.run_engine(request, event)
    print(json.dumps(checkpoint(spec["n"], result["factors"], result["remaining"], phase="returned")), flush=True)
    emit("result", status="unavailable" if result.get("unsupported") else "returned",
         algorithm_wall_seconds=result.get("wall_seconds"), native_result=result,
         stop_reason=result.get("termination_reason") or result.get("stop_reason"),
         opaque_inner_call=request["algorithm"] == "flint")


def _quiet_divisor(stdout, n):
    """Parse GMP-ECM quiet decimal partitions, never arbitrary numbers from logs."""
    tokens = stdout.split()
    if any(not token.isascii() or not token.isdecimal() for token in tokens):
        raise ValueError("GMP-ECM -q output was not a decimal partition")
    values = [int(token) for token in tokens]
    # -q normally prints one complete factor/cofactor partition, including N on failure.
    if values and math.prod(values) != n:
        raise ValueError("GMP-ECM quiet partition product mismatch")
    return next((value for value in values if 1 < value < n and n % value == 0), None)


def gmp_backend(spec):
    from algorithms.budget import Budget
    from algorithms.primality import primality_test
    executable = spec.get("ecm_binary") or os.environ.get("IFLAB_ECM") or shutil.which("ecm")
    if not executable:
        emit("result", status="unavailable", message="provide --ecm-binary, IFLAB_ECM, or an ecm executable on PATH")
        return
    executable = str(Path(executable).resolve())
    binary = Path(executable)
    emit("metadata", external_binary={"name": binary.name, "sha256": hashlib.sha256(binary.read_bytes()).hexdigest()})
    try:
        probe = subprocess.run([executable, "2"], input="", text=True, capture_output=True, timeout=2)
        emit("backend-output", scope="version-probe", stdout=probe.stdout, stderr=probe.stderr, returncode=probe.returncode)
    except subprocess.TimeoutExpired:
        emit("backend-output", scope="version-probe", message="probe timed out")
    n, seed = int(spec["n"]), int(spec["seed"])
    params, method = spec.get("parameters", {}), spec["method"].split(":")[1]
    b1, b2, curves = int(params.get("b1", 50000)), params.get("b2"), int(params.get("curves", 0))
    parts, pending, ordinal, started = [(n, False)] if n > 1 else [], [n] if n > 1 else [], 0, time.monotonic()
    while pending:
        current = pending.pop()
        if primality_test(current, seed=seed, budget=Budget(10 ** 8)).is_candidate_prime:
            index = next(i for i, pair in enumerate(parts) if pair[0] == current)
            parts[index] = (current, True)
            _parts_checkpoint(n, parts, started, "terminal-candidate")
            continue
        divisor = None
        while divisor is None and (curves == 0 or ordinal < curves):
            parameter = 6 + (seed + ordinal * 2654435761) % (2 ** 32 - 6)
            command = [executable, "-q", "-one"]
            command += ["-sigma", str(parameter)] if method == "ecm" else ["-" + method, "-x0", str(parameter)]
            command += [str(b1)] + ([str(b2)] if b2 is not None else [])
            emit("phase", phase="gmp-curve", ordinal=ordinal, command=command)
            process = subprocess.run(command, input=str(current) + "\n", text=True, capture_output=True, cwd=spec["job_dir"])
            emit("backend-output", scope="curve", ordinal=ordinal, stdout=process.stdout,
                 stderr=process.stderr, returncode=process.returncode)
            if process.returncode < 0 or process.returncode & 1:
                raise RuntimeError(f"GMP-ECM error exit {process.returncode}")
            divisor = _quiet_divisor(process.stdout, current)
            ordinal += 1
        if divisor is not None:
            index = next(i for i, pair in enumerate(parts) if pair[0] == current)
            parts[index:index + 1] = [(divisor, True), (current // divisor, True)]
            _parts_checkpoint(n, parts, started)
            pending.extend((current // divisor, divisor))
    _parts_checkpoint(n, parts, started, "finished")
    emit("result", status="returned", stop_reason="curve-count-exhausted" if curves and ordinal >= curves else None,
         algorithm_wall_seconds=time.monotonic() - started, curves_completed=ordinal)


def command_backend(spec):
    command = spec.get("command")
    if not isinstance(command, list) or not command or any(not isinstance(part, str) for part in command):
        raise ValueError("command backend needs an explicit argv JSON array; shell commands are not accepted")
    env = dict(os.environ)
    env["PYTHONPATH"] = str(ROOT) + (os.pathsep + env["PYTHONPATH"] if env.get("PYTHONPATH") else "")
    process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, cwd=spec["job_dir"], env=env)
    process.stdin.write((json.dumps(spec) + "\n").encode())
    process.stdin.close()
    while True:
        chunk = os.read(process.stdout.fileno(), 65536)
        if not chunk:
            break
        # Preserve bytes even when cancellation interrupts the final JSON line.
        # Runner independently checks framing, original N and exact products.
        sys.stdout.buffer.write(chunk)
        sys.stdout.buffer.flush()
    code = process.wait()
    if code:
        raise RuntimeError(f"external command exited {code}")


def classify(spec):
    from algorithms.budget import Budget
    from algorithms.primality import primality_test
    try:
        import flint
        flint.ctx.threads = 1
    except ImportError:
        flint = None
    for text in spec["candidates"]:
        value, started = decimal(text, 2), time.monotonic()
        emit("phase", phase="independent-primality", value=text)
        if flint is not None:
            status = "prime" if flint.fmpz(value).is_prime() else "composite"
            method = "FLINT fmpz.is_prime (rigorous)"
        else:
            result = primality_test(value, seed=int(spec["seed"]), rounds=32, budget=Budget(10 ** 9))
            status, method = result.status, "Miller–Rabin deterministic below 2^64; seeded 32 rounds above"
        emit("classification", value=text, primality=status, method=method,
             wall_seconds=time.monotonic() - started)
    emit("result", status="classified")


def main():
    if hasattr(sys, "set_int_max_str_digits"):
        sys.set_int_max_str_digits(0)
    spec = json.load(sys.stdin)
    try:
        configure(spec)
        if spec.get("mode") == "classify":
            classify(spec)
        elif spec["method"].startswith("python:"):
            python_backend(spec)
        elif spec["method"].startswith("native:"):
            native_backend(spec)
        elif spec["method"].startswith("gmp:"):
            gmp_backend(spec)
        elif spec["method"] == "command":
            command_backend(spec)
        else:
            raise ValueError("unknown backend")
    except BaseException as error:
        emit("error", error_type=type(error).__name__, message=str(error))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
