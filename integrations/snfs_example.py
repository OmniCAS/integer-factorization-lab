"""Bounded standalone CADO SNFS practice on 2**101-1, with an explicit polynomial.

No third-party source is bundled. Use an independently provisioned CADO2.3.0
prefix. This controller owns a temporary child process group; it is a standalone
example, not the NDJSON adapter for nesting inside benchmarks.command.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import resource
import signal
import subprocess
import time

from algorithms.primality import primality_test


SOURCE_COMMIT = "2acb184f417f8629946a0ca2db36dbdbd1741d11"
SOURCE_URL = "https://github.com/cado-nfs/cado-nfs/tree/" + SOURCE_COMMIT


def special_polynomial():
    root, n = 2 ** 20, 2 ** 101 - 1
    assert 2 * root ** 5 - 1 == n
    text = ("# Independently constructed: f(x)=2*x^5-1; g(x)=x-2^20\n"
            "n: " + str(n) + "\nskew: 1.0\nc5: 2\nc0: -1\nY1: 1\nY0: -" + str(root) + "\n")
    return n, root, text


def build_command(prefix_root, workdir, polynomial):
    n, _, _ = special_polynomial()
    prefix = Path(prefix_root) / "cado-nfs-2.3.0"
    return [str(prefix / "bin/cado-nfs.py"), "-p", str(prefix / "share/cado-nfs-2.3.0/factor/params.c30"),
            "-t", "1", "--client-threads", "1", "--slaves", "1", str(n),
            "name=snfs_mersenne101", "tasks.polyselect.degree=5", "tasks.polyselect.admin=0",
            "tasks.polyselect.admax=0", "tasks.polyselect.adrange=0",
            "tasks.polyselect.import=" + str(polynomial), "tasks.sieve.sqside=0",
            "server.address=127.0.0.1", "server.whitelist=127.0.0.1", "server.ssl=no",
            "workdir=" + str(workdir), "slaves.hostnames=localhost"]


def run_example(prefix_root, directory, *, cpu=2, seconds=60):
    if not hasattr(os, "sched_setaffinity"):
        raise RuntimeError("this bounded external example requires Linux CPU affinity")
    if type(cpu) is not int or cpu not in os.sched_getaffinity(0):
        raise ValueError("cpu must be in the current Linux affinity set")
    if not math.isfinite(seconds) or not 0 < seconds <= 60:
        raise ValueError("seconds must be in(0,60]")
    directory = Path(directory).resolve()
    directory.mkdir(parents=True, exist_ok=False)  # no reuse of relations/checkpoints
    n, root, text = special_polynomial()
    polynomial = directory / "special.poly"
    polynomial.write_text(text)
    command = build_command(Path(prefix_root).resolve(), directory / "work", polynomial)
    if not Path(command[0]).is_file():
        raise FileNotFoundError("CADO2.3.0 is not installed under the supplied prefix root")
    stdout, stderr = directory / "stdout.log", directory / "stderr.log"
    started, cpu_started = time.monotonic(), time.process_time()
    child_before = resource.getrusage(resource.RUSAGE_CHILDREN)

    def limits():
        os.sched_setaffinity(0, {cpu})
        os.nice(19)
        resource.setrlimit(resource.RLIMIT_AS, (4 * 1024 ** 3, 4 * 1024 ** 3))

    timed_out = False
    with stdout.open("w") as output, stderr.open("w") as error:
        process = subprocess.Popen(command, stdout=output, stderr=error,
                                   start_new_session=True, preexec_fn=limits,
                                   env=dict(os.environ, NO_PROXY="127.0.0.1,localhost", no_proxy="127.0.0.1,localhost"))
        try:
            code = process.wait(timeout=seconds)
        except subprocess.TimeoutExpired:
            timed_out = True
            os.killpg(process.pid, signal.SIGTERM)
            try:
                code = process.wait(timeout=3)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                code = process.wait()
        finally:
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
    wall = time.monotonic() - started
    child_after = resource.getrusage(resource.RUSAGE_CHILDREN)
    try:
        os.killpg(process.pid, 0)
        cleanup_complete = False
    except ProcessLookupError:
        cleanup_complete = True
    verification_started = time.monotonic()
    lines = stdout.read_text().strip().splitlines()
    last = lines[-1] if lines else ""
    factors = [int(x) for x in last.split()] if code == 0 and re.fullmatch(r"[1-9][0-9]*(?: [1-9][0-9]*)+", last) else []
    verified = bool(factors) and all(1 < x < n for x in factors) and math.prod(factors) == n
    statuses = [primality_test(value).status for value in factors] if verified else []
    result = {"method_id": "snfs", "status": "complete_small_example" if verified and all(x == "prime" for x in statuses) else "timeout" if timed_out else "incomplete",
              "input": str(n), "special_form": "2^101-1", "polynomial_root": str(root),
              "polynomials": {"f": "2*x^5-1", "g": "x-1048576"},
              "polynomial_identity_verified": 2 * root ** 5 - 1 == n,
              "factors": [{"value": str(value), "primality": state} for value, state in zip(factors, statuses)],
              "verified_product": verified, "solver_wall_seconds": wall,
              "verification_wall_seconds": time.monotonic() - verification_started,
              "controller_cpu_seconds": time.process_time() - cpu_started,
              "reaped_child_cpu_seconds": child_after.ru_utime + child_after.ru_stime - child_before.ru_utime - child_before.ru_stime,
              "cpu_accounting_scope": "RUSAGE_CHILDREN difference; killed orphans may be absent on timeout",
              "child_max_rss_bytes": str(child_after.ru_maxrss * 1024) if not child_before.ru_maxrss else None,
              "child_max_rss_scope": "maximum individual child lifetime RSS, not simultaneous group RSS",
              "cleanup_complete": cleanup_complete,
              "exit_code": code, "timed_out": timed_out, "cpu": cpu, "threads": 1,
              "nice_increment": 19, "memory_scope": "per-process RLIMIT_AS4GiB; whole-group peak not sampled",
              "wall_limit_seconds": seconds, "source_url": SOURCE_URL, "source_commit": SOURCE_COMMIT,
              "command": command, "source_license": "CADO LGPL-2.1; this independent wrapper MIT",
              "logs": {path.name: {"bytes": str(path.stat().st_size), "sha256": hashlib.sha256(path.read_bytes()).hexdigest()} for path in (stdout, stderr)},
              "scope": "Actual special-polynomial NFS small example; not original432digit N, not evidence of general SNFS applicability"}
    (directory / "result.json").write_text(json.dumps(result, indent=2) + "\n")
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prefix-root", required=True, type=Path)
    parser.add_argument("--directory", required=True, type=Path)
    parser.add_argument("--cpu", type=int, default=2)
    parser.add_argument("--seconds", type=float, default=60)
    args = parser.parse_args(argv)
    print(json.dumps(run_example(args.prefix_root, args.directory, cpu=args.cpu, seconds=args.seconds), sort_keys=True))


if __name__ == "__main__":
    main()
