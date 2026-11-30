"""Sequential benchmark controller with process-group deadlines and exact output."""
from __future__ import annotations

import argparse
import csv
import ctypes
import errno
import hashlib
import io
import json
import math
import os
from pathlib import Path
import platform
import resource
import selectors
import signal
import subprocess
import sys
import threading
import time
import uuid

from . import PROTOCOL, SCHEMA_VERSION
from .protocol import decimal, partition, validate_message

ROOT = Path(__file__).resolve().parents[1]
METHODS = tuple("python:" + name for name in ("trial", "fermat", "rho", "pminus1", "ecm", "ecm2", "qs")) + (
    "native:rho", "native:flint", "native:ecm", "gmp:ecm", "gmp:pm1", "gmp:pp1", "command")


def _subreaper():
    if not sys.platform.startswith("linux"):
        return False
    try:
        return ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) == 0  # PR_SET_CHILD_SUBREAPER
    except (AttributeError, OSError):
        return False


def _kill_group(pgid):
    try:
        os.killpg(pgid, 0)
        os.killpg(pgid, signal.SIGKILL)
    except ProcessLookupError:
        return None
    except PermissionError as error:
        return {"operation": "killpg", "pgid": pgid, "error": str(error)}
    return None


def _group_usage(pgid):
    """Linux observed group RSS; not an atomic or cgroup hard memory limit."""
    if not sys.platform.startswith("linux"):
        return None
    rss, pids = 0, []
    for path in Path("/proc").glob("[0-9]*/stat"):
        try:
            fields = path.read_text().rsplit(")", 1)[1].split()
            if int(fields[2]) == pgid:
                pids.append(int(path.parent.name))
                rss += max(0, int(fields[21])) * os.sysconf("SC_PAGE_SIZE")
        except (OSError, ValueError, IndexError):
            continue
    return {"rss_bytes": rss, "pids": pids}


def execute(spec, seconds, directory, cancel=None, on_message=None):
    """Own and reap one process group; preserves complete lines before a kill.

    Only this function waits for the owned children: Popen.poll/communicate would
    discard the wait4 rusage. Descendants must remain in the inherited group.
    """
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    reaper = _subreaper()
    env = dict(os.environ, PYTHONUNBUFFERED="1", OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1",
               MKL_NUM_THREADS="1", NUMEXPR_NUM_THREADS="1")
    process = subprocess.Popen([sys.executable, "-m", "benchmarks.worker"], cwd=ROOT, env=env,
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                               start_new_session=True)
    usage, messages, errors, control_errors = [], [], [], []
    status, returncode, peak_group_rss, incomplete, byte_count = "exited", None, 0, False, 0
    selector = selectors.DefaultSelector()
    buffers = {"stdout": b"", "stderr": b""}
    deadline = started + seconds
    killed, reaped, final_at = False, False, None
    failed_stop_at = None
    with (directory / "stdout.ndjson").open("wb") as stdout, (directory / "stderr.log").open("wb") as stderr:
        streams = {"stdout": stdout, "stderr": stderr}
        def stop_group():
            nonlocal incomplete, failed_stop_at
            error = _kill_group(process.pid)
            if error:
                control_errors.append(error)
                incomplete, failed_stop_at = True, time.monotonic()
                # Only the known, still-live session leader is a safe fallback.
                if not reaped:
                    try:
                        if os.getpgid(process.pid) == process.pid and os.getsid(process.pid) == process.pid:
                            os.kill(process.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                    except PermissionError as leader_error:
                        control_errors.append({"operation": "kill-owned-leader", "error": str(leader_error)})
        try:
            process.stdin.write((json.dumps(spec) + "\n").encode())
            process.stdin.close()
            for name in buffers:
                pipe = getattr(process, name)
                os.set_blocking(pipe.fileno(), False)
                selector.register(pipe, selectors.EVENT_READ, name)

            def line_received(line):
                nonlocal status
                if not line.strip():
                    return
                try:
                    message = json.loads(line)
                    validate_message(message, spec["n"])
                    received = time.monotonic() - started
                    messages.append({"received_seconds": received, "message": message})
                    if on_message is not None:
                        on_message(message, received)
                except (ValueError, TypeError, KeyError, UnicodeError) as error:
                    errors.append(str(error))
                    status = "protocol_error"

            while True:
                now = time.monotonic()
                if not killed:
                    observed = _group_usage(process.pid)
                    if observed:
                        peak_group_rss = max(peak_group_rss, observed["rss_bytes"])
                    if cancel is not None and cancel.is_set():
                        status = "cancelled"
                    elif now >= deadline:
                        status = "timeout"
                    elif observed and observed["rss_bytes"] > spec["memory_bytes"]:
                        status = "memory_limit"
                    if status != "exited":
                        stop_group()
                        killed = True
                for key, _ in selector.select(0.02):
                    name = key.data
                    try:
                        chunk = os.read(key.fileobj.fileno(), 65536)
                    except BlockingIOError:
                        continue
                    if not chunk:
                        selector.unregister(key.fileobj)
                        key.fileobj.close()
                        continue
                    streams[name].write(chunk)
                    streams[name].flush()
                    byte_count += len(chunk)
                    if byte_count > 64 * 1024 ** 2:
                        status = "output_limit"
                    if name == "stdout":
                        buffers[name] += chunk
                        if len(buffers[name]) > 1024 ** 2 and b"\n" not in buffers[name]:
                            status = "protocol_error"
                            errors.append("NDJSON line exceeds 1 MiB")
                        while b"\n" in buffers[name]:
                            line, buffers[name] = buffers[name].split(b"\n", 1)
                            line_received(line)
                if not reaped:
                    try:
                        pid, code, item = os.wait4(process.pid, os.WNOHANG)
                    except ChildProcessError:
                        pid, code, item = process.pid, None, None
                    if pid:
                        reaped, final_at = True, time.monotonic()
                        if code is not None:
                            returncode = os.waitstatus_to_exitcode(code)
                            process.returncode = returncode
                        if item is not None:
                            usage.append(item)
                        # A successful wrapper may still have left descendants.
                        stop_group()
                if reaped and not selector.get_map():
                    break
                if reaped and time.monotonic() - final_at > 2:
                    incomplete = True
                    break
                if failed_stop_at is not None and time.monotonic() - failed_stop_at > 2:
                    break
            # A kill can interrupt a write. Never parse an unterminated line.
        finally:
            stop_group()
            if not reaped:
                until = time.monotonic() + 2
                while time.monotonic() < until:
                    try:
                        pid, code, item = os.wait4(process.pid, os.WNOHANG)
                    except ChildProcessError:
                        break
                    if pid:
                        returncode = os.waitstatus_to_exitcode(code)
                        process.returncode = returncode
                        usage.append(item)
                        reaped = True
                        break
                    time.sleep(0.005)
                if not reaped:
                    incomplete = True
            # On Linux the controller adopts and reaps killed grandchildren.
            cleanup_deadline = time.monotonic() + 2
            while reaper:
                try:
                    pid, _, item = os.wait4(-process.pid, os.WNOHANG)
                except ChildProcessError:
                    break
                if pid:
                    usage.append(item)
                elif time.monotonic() < cleanup_deadline:
                    time.sleep(0.005)
                else:
                    incomplete = True
                    break
            selector.close()
            for name in buffers:
                getattr(process, name).close()
    group = _group_usage(process.pid)
    if group and group["pids"]:
        incomplete = True
    if control_errors and status == "exited":
        status = "cleanup_error"
    rss_scale = 1 if sys.platform == "darwin" else 1024
    return {"status": status, "returncode": returncode,
            "wall_seconds": time.monotonic() - started,
            "user_cpu_seconds": sum(item.ru_utime for item in usage),
            "system_cpu_seconds": sum(item.ru_stime for item in usage),
            "max_rss_bytes": max((item.ru_maxrss * rss_scale for item in usage), default=0),
            "observed_group_peak_rss_bytes": peak_group_rss or None,
            "cpu_accounting": "wait4 reaped process tree" if reaper else "wait4 wrapper and descendants it reaped; orphan accounting unavailable",
            "max_rss_scope": "maximum per-process lifetime RSS; not simultaneous group peak",
            "subreaper": reaper, "cleanup_complete": not incomplete and not (group and group["pids"]),
            "partial_line_discarded": bool(buffers["stdout"]),
            "control_errors": control_errors,
            "protocol_errors": errors, "messages": messages,
            "logs": {"stdout": str(directory / "stdout.ndjson"), "stderr": str(directory / "stderr.log")}}


def _cpu(cpu):
    available = sorted(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else None
    if cpu == "auto":
        return available[0] if available else None
    selected = int(cpu)
    if available is None or selected not in available:
        raise ValueError("requested CPU is unavailable; Linux sched_setaffinity is required")
    return selected


def run_one(n, method, *, directory, seconds=60, proof_seconds=5, cpu="auto", seed="0",
            memory_mib=4096, nice=10, parameters=None, ecm_binary=None, command=None,
            cancel=None, run_id=None):
    n = str(decimal(n))
    if int(n).bit_length() > 16384:
        raise ValueError("benchmark input guard: at most 16384 bits")
    if method not in METHODS:
        raise ValueError("unknown benchmark method")
    if not isinstance(seed, str) or not seed.isascii() or not seed.isdecimal():
        raise ValueError("seed must be a nonnegative decimal integer string")
    if not all(math.isfinite(x) and x > 0 for x in (seconds, proof_seconds)):
        raise ValueError("search and proof budgets must be positive finite seconds")
    if type(memory_mib) is not int or memory_mib < 64 or type(nice) is not int or not 0 <= nice <= 19:
        raise ValueError("memory must be >=64 MiB and niceness 0..19")
    parameters = dict(parameters or {})
    if any(type(value) is not int or value < 0 for value in parameters.values()):
        raise ValueError("backend parameters must be nonnegative JSON integers")
    allowed = ({"operations", "b1", "curves"} if method.startswith("native:") else
               {"b1", "b2", "curves"} if method.startswith("gmp:") else
               {"operations", "rounds", "trial_limit", "fermat_steps", "rho_steps", "b1", "curves", "qs_bound", "qs_candidates"})
    if method != "command" and set(parameters) - allowed:
        raise ValueError("unsupported parameters for backend: " + str(sorted(set(parameters) - allowed)))
    directory = Path(directory).resolve()
    directory.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    controller_cpu_started = time.process_time()
    start_load = list(os.getloadavg()) if hasattr(os, "getloadavg") else None
    run_id = run_id or uuid.uuid4().hex
    spec = {"protocol": PROTOCOL, "method": method, "n": n, "seed": seed,
            "cpu": _cpu(cpu), "memory_bytes": memory_mib * 1024 ** 2, "nice": nice,
            "parameters": parameters, "job_dir": str(directory / "work")}
    if ecm_binary:
        spec["ecm_binary"] = ecm_binary
    if command:
        spec["command"] = command
    Path(spec["job_dir"]).mkdir(exist_ok=True)
    latest = ([], [n] if int(n) > 1 else [])
    first_split, block_times, checkpoints = None, {}, []

    def observe(message, received):
        nonlocal latest, first_split
        if message["type"] != "checkpoint":
            return
        latest = partition(n, message["factors"], message["remaining"])
        observed = time.monotonic() - started
        values = [entry["value"] for entry in latest[0]] + latest[1]
        nontrivial = any(1 < int(value) < int(n) for value in values)
        if nontrivial and first_split is None:
            first_split = observed
        for value in values:
            block_times.setdefault(value, observed if int(value) < int(n) else None)
        checkpoints.append({"received_seconds": observed, "factors": latest[0], "remaining": latest[1],
                            "phase": message.get("phase"), "nontrivial": nontrivial})

    backend = execute(spec, seconds, directory / "search", cancel, observe)
    factors, rest = latest
    counts = {}
    for entry in factors:
        counts[entry["value"]] = counts.get(entry["value"], 0) + entry["exponent"]
    for value in rest:
        counts[value] = counts.get(value, 0) + 1
    classes, first_prime = {}, None
    proof = None
    if counts and not (cancel and cancel.is_set()):
        proof_spec = dict(spec, mode="classify", candidates=sorted(counts, key=int))
        def classified(message, received):
            nonlocal first_prime
            if message["type"] == "classification":
                value = message["value"]
                if value not in counts:
                    raise ValueError("verifier classified an unrequested value")
                observed = time.monotonic() - started
                classes[value] = dict(message, observed_seconds=observed)
                if message["primality"] == "prime" and int(value) < int(n) and first_prime is None:
                    first_prime = observed
        proof = execute(proof_spec, proof_seconds, directory / "proof", cancel, classified)
    verified_blocks, terminal, remaining = [], [], []
    for value in sorted(counts, key=int):
        evidence = classes.get(value, {})
        state = evidence.get("primality", "unknown")
        entry = {"value": value, "exponent": counts[value], "primality": state,
                 "discovery_observed_seconds": block_times.get(value),
                 "classification_wall_seconds": evidence.get("wall_seconds"),
                 "classification_observed_seconds": evidence.get("observed_seconds"),
                 "classification_method": evidence.get("method")}
        verified_blocks.append(entry)
        if state in ("prime", "probable"):
            terminal.append(entry)
        else:
            remaining.extend([value] * counts[value])
    partition(n, terminal, remaining)
    result_messages = [record["message"] for record in backend["messages"] if record["message"]["type"] == "result"]
    last_result = result_messages[-1] if result_messages else {}
    metadata = [record["message"] for record in backend["messages"] if record["message"]["type"] == "metadata"]
    errors = [record["message"] for record in backend["messages"] if record["message"]["type"] == "error"]
    status = backend["status"]
    if status == "exited":
        status = "error" if backend["returncode"] or errors else last_result.get("status", "returned")
    if last_result.get("stop_reason") in ("steps", "operations-budget"):
        status = "budget"
    proven = [entry for entry in terminal if entry["primality"] == "prime"]
    residual = math.prod(map(int, remaining))
    composite = [entry for entry in verified_blocks if entry["primality"] == "composite"]
    effective = next((entry["effective_limits"] for entry in metadata if "effective_limits" in entry), {})
    result = {"schemaVersion": SCHEMA_VERSION, "run_id": run_id,
              "started_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - (time.monotonic() - started))),
              "n": n, "n_sha256": hashlib.sha256(n.encode()).hexdigest(), "input_bits": int(n).bit_length(),
              "input_digits": len(n), "method": method, "seed": seed, "parameters": parameters,
              "start_mode": "independent-original-input", "history_factors_injected": False,
              "limits": {"search_seconds": seconds, "proof_seconds": proof_seconds,
                         "memory_bytes": spec["memory_bytes"], "nice": nice, "cpu": spec["cpu"],
                         "workers": 1, "cpu_is_exclusive": False,
                         "memory_scope": "per-process RLIMIT_AS hard cap plus Linux sampled group-RSS watchdog"},
              "status": status, "factorization_status": "partial" if remaining else
                  ("probable" if any(item["primality"] == "probable" for item in terminal) else "complete"),
              "factors": terminal, "remaining": remaining, "verified_blocks": verified_blocks,
              "verified_product": True, "first_split_seconds": first_split,
              "first_split_scope": "first independently validated checkpoint observed by controller; opaque inner discoveries are not timed",
              "first_proven_prime_factor_seconds": first_prime,
              "observation": "verified-split-observed" if first_split is not None else "no-nontrivial-split-observed",
              "total_wall_seconds": time.monotonic() - started,
              "backend_wall_seconds": backend["wall_seconds"],
              "algorithm_wall_seconds": last_result.get("algorithm_wall_seconds"),
              "classification_wall_seconds": proof["wall_seconds"] if proof else 0.0,
              "backend_cpu_seconds": backend["user_cpu_seconds"] + backend["system_cpu_seconds"],
              "classification_cpu_seconds": proof["user_cpu_seconds"] + proof["system_cpu_seconds"] if proof else 0.0,
              "controller_cpu_seconds": time.process_time() - controller_cpu_started,
              "max_rss_bytes": max(backend["max_rss_bytes"], proof["max_rss_bytes"] if proof else 0),
              "proven_factor_count": sum(item["exponent"] for item in proven),
              "max_proven_factor_bits": max((int(item["value"]).bit_length() for item in proven), default=0),
              "largest_unresolved_bits": max((int(value).bit_length() for value in remaining), default=0),
              "unresolved_count": len(remaining), "residual_product": str(residual),
              "residual_bits": residual.bit_length() if residual > 1 else 0,
              "residual_digits": len(str(residual)) if residual > 1 else 0,
              "largest_composite_block_bits": max((int(item["value"]).bit_length() for item in composite), default=0),
              "metadata": metadata, "backend_result": last_result, "errors": errors,
              "command": command if method == "command" else None,
              "shared_host": True, "load_average_start": start_load,
              "load_average_end": list(os.getloadavg()) if hasattr(os, "getloadavg") else None,
              "backend_cpu_wall_ratio": (backend["user_cpu_seconds"] + backend["system_cpu_seconds"]) / backend["wall_seconds"],
              "cpu_coverage": "reaped process-tree accounting" if backend["subreaper"] and backend["cleanup_complete"] else
                  "partial: wrapper plus descendants it reaped; see backend_execution.cpu_accounting; never interpreted as zero work",
              "resource_comparison_eligible": bool(backend["cleanup_complete"] and backend["subreaper"] and
                   effective.get("memory_limit_enforced") and len(effective.get("cpu_affinity") or []) == 1 and
                   (proof is None or proof["cleanup_complete"])),
              "checkpoints": checkpoints, "backend_execution": {k: v for k, v in backend.items() if k != "messages"},
              "proof_execution": {k: v for k, v in proof.items() if k != "messages"} if proof else None}
    return result


CSV_FIELDS = ("run_id", "method", "seed", "n", "input_bits", "status", "factorization_status",
              "total_wall_seconds", "backend_wall_seconds", "algorithm_wall_seconds", "classification_wall_seconds",
              "backend_cpu_seconds", "classification_cpu_seconds", "controller_cpu_seconds", "backend_cpu_wall_ratio", "max_rss_bytes", "first_split_seconds",
              "first_proven_prime_factor_seconds", "proven_factor_count", "max_proven_factor_bits",
              "largest_unresolved_bits", "unresolved_count", "residual_bits", "residual_digits", "residual_product",
              "verified_product", "factors", "remaining", "verified_blocks", "parameters")


def hardware():
    model = platform.processor() or None
    if sys.platform.startswith("linux"):
        try:
            for line in Path("/proc/cpuinfo").read_text().splitlines():
                if line.startswith("model name") or line.startswith("Hardware"):
                    model = line.split(":", 1)[1].strip()
                    break
        except OSError:
            pass
    return {"platform": platform.platform(), "machine": platform.machine(), "cpu_model": model,
            "logical_cpus": os.cpu_count(), "cpu_exclusive": False,
            "controller_allowed_cpus": sorted(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else None}


def csv_text(results):
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=CSV_FIELDS, quoting=csv.QUOTE_ALL, lineterminator="\n")
    writer.writeheader()
    for result in results:
        writer.writerow({key: json.dumps(result[key], separators=(",", ":")) if isinstance(result.get(key), (list, dict)) else result.get(key)
                         for key in CSV_FIELDS})
    return output.getvalue()


def main(argv=None):
    parser = argparse.ArgumentParser(description="Independent single-CPU bounded benchmarks; integers stay exact decimal strings")
    parser.add_argument("--n", help="exact original decimal integer")
    parser.add_argument("--input-file", type=Path, help="plain decimal file or JSON object with n / input.n; other fields are never sent to workers")
    parser.add_argument("--case", choices=("8051", "2018-02"))
    parser.add_argument("--method", action="append", choices=METHODS, help="repeat to run sequential independent backends")
    parser.add_argument("--seed", action="append", default=None, help="repeat for independent reproducible seeds")
    parser.add_argument("--seconds", type=float, default=60)
    parser.add_argument("--proof-seconds", type=float, default=5)
    parser.add_argument("--cpu", default="auto", help="one allowed logical CPU, or auto=first available; shared, not exclusive")
    parser.add_argument("--memory-mib", type=int, default=4096)
    parser.add_argument("--nice", type=int, default=10)
    parser.add_argument("--parameters", default="{}", help="JSON integer parameters, recorded verbatim")
    parser.add_argument("--ecm-binary", default=None, help="explicit GMP-ECM path; otherwise IFLAB_ECM or PATH")
    parser.add_argument("--command-json", help="argv JSON array for an adapter speaking the checkpoint protocol; no shell")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--csv", type=Path)
    args = parser.parse_args(argv)
    if sum(value is not None for value in (args.n, args.input_file, args.case)) != 1:
        parser.error("choose exactly one of --n, --input-file or --case")
    try:
        if args.case == "8051":
            n = "8051"
        elif args.case == "2018-02":
            n = json.loads((ROOT / "content/data/cmsecc-2018-02.json").read_text())["input"]["n"]
        elif args.input_file:
            text = args.input_file.read_text().strip()
            if text.startswith("{"):
                data = json.loads(text)
                n = data["n"] if "n" in data else data["input"]["n"]
            else:
                n = text
        else:
            n = args.n
        decimal(n)
        parameters = json.loads(args.parameters)
        if not isinstance(parameters, dict):
            raise ValueError("parameters must be a JSON object")
        command = json.loads(args.command_json) if args.command_json else None
        args.output.parent.mkdir(parents=True, exist_ok=True)
        logs = args.output.parent / (args.output.stem + "-logs")
        cancel, results = threading.Event(), []
        def stop(signum, frame):
            cancel.set()
        previous = {sig: signal.signal(sig, stop) for sig in (signal.SIGINT, signal.SIGTERM)}
        try:
            for method in args.method or ["python:rho"]:
                for seed in args.seed or ["0"]:
                    run_id = uuid.uuid4().hex
                    result = run_one(n, method, directory=logs / run_id, seconds=args.seconds,
                                     proof_seconds=args.proof_seconds, cpu=args.cpu, seed=seed,
                                     memory_mib=args.memory_mib, nice=args.nice, parameters=parameters,
                                     ecm_binary=args.ecm_binary, command=command, cancel=cancel, run_id=run_id)
                    results.append(result)
                    document = {"schemaVersion": SCHEMA_VERSION, "hardware": hardware(), "runs": results}
                    args.output.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n")
                    if args.csv:
                        args.csv.parent.mkdir(parents=True, exist_ok=True)
                        args.csv.write_text(csv_text(results))
                    print(f"{method} seed={seed}: {result['status']}, proven={result['proven_factor_count']}, unresolved={result['unresolved_count']}, wall={result['total_wall_seconds']:.4f}s", file=sys.stderr)
                    if cancel.is_set():
                        return 130
        finally:
            for sig, handler in previous.items():
                signal.signal(sig, handler)
    except (ValueError, KeyError, OSError) as error:
        parser.error(str(error))
    return 0
