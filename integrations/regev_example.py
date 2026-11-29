"""Bounded CPU replay of a pinned researcher Regev Gaussian small example.

Prepare the Apache-2.0 upstream source at regev-source.json's exact commit,
and an isolated Python3.12 environment with regev-requirements.txt. The original
quantum and LLL code stays outside this MIT repository; the first-party driver
only selects a CPU simulator and explicit seeds. Cold imports may consume the
entire30second allowance. No attempt is silently retried.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import resource
import signal
import subprocess
import time


HERE = Path(__file__).resolve().parent


def verify_source(source):
    manifest = json.loads((HERE / "regev-source.json").read_text())
    for relative, expected in manifest["files"].items():
        file = source / relative
        if not file.is_file() or hashlib.sha256(file.read_bytes()).hexdigest() != expected:
            raise ValueError("upstream differs from the pinned unchanged source: " + relative)
    return manifest


def validate_result(result):
    """Independently check bases, measured-vector witness and exact gcds."""
    n = int(result["input"])
    quantum, output = result["quantum_result"], result["outputs"]
    a = [int(value) for value in quantum["basis_squares"]]
    b = [math.isqrt(value) for value in a]
    if not n > 2 or not a or any(root * root != value for root, value in zip(b, a)):
        raise ValueError("invalid squared-prime basis")
    if any(math.gcd(value, n) != 1 for value in b + a):
        raise ValueError("Regev bases must all be units modulo N")
    vector = output.get("lattice_vector")
    if not isinstance(vector, list) or len(vector) != len(b) or any(type(x) is not int for x in vector):
        raise ValueError("no exact author LLL vector was returned")
    witness = math.prod(pow(base, exponent, n) for base, exponent in zip(b, vector)) % n
    if witness * witness % n != 1 or witness in (1, n - 1):
        raise ValueError("LLL vector did not give a nontrivial square root of1")
    if str(witness) != output["nontrivial_square_root_of_one"]:
        raise ValueError("reported square-root witness differs from independent calculation")
    minus, plus = math.gcd(witness - 1, n), math.gcd(witness + 1, n)
    factors = [int(value) for value in output["factors"]]
    if not factors or any(not 1 < value < n for value in factors) or math.prod(factors) != n:
        raise ValueError("returned factors do not form an exact nontrivial partition")
    if sorted(factors) != sorted([minus, plus]):
        raise ValueError("returned factors differ from the witness gcds")
    if result["parameters"]["classical_test_type"] != 1 or not quantum["total_shots"]:
        raise ValueError("must use real quantum samples, not uniform classical replacement vectors")
    return {"passed": True, "exactProduct": True,
            "basisB": [str(value) for value in b], "basisA": [str(value) for value in a],
            "basisAModN": [str(value % n) for value in a],
            "baseGcds": [str(math.gcd(value, n)) for value in b],
            "squaredBaseGcds": [str(math.gcd(value, n)) for value in a],
            "nontrivialSquareRootOfOne": str(witness), "squareRootSquaredModN": str(witness * witness % n),
            "gcdMinus": str(minus), "gcdPlus": str(plus),
            "latticeVector": [str(value) for value in vector], "quantumType1Samples": True}


def run_example(python, upstream, directory, *, cpu=2, seconds=30, cache_directory=None):
    if not hasattr(os, "sched_setaffinity") or cpu not in os.sched_getaffinity(0):
        raise ValueError("this CPU replay requires an available Linux affinity CPU")
    if not math.isfinite(seconds) or not 0 < seconds <= 30:
        raise ValueError("seconds must be in(0,30]")
    upstream, directory = Path(upstream).resolve(), Path(directory).resolve()
    manifest = verify_source(upstream)
    directory.mkdir(parents=True, exist_ok=False)
    cache = Path(cache_directory).resolve() if cache_directory else upstream.parent / "matplotlib-cache"
    result_file = directory / "worker-result.json"
    driver = HERE / "regev_cpu_driver.py"
    command = [str(Path(python).resolve()), str(driver), str(upstream), str(result_file)]
    env = dict(os.environ)
    # Process-local library search cleanup matches the author's README. Never
    # print or modify credentials, global environment or system configuration.
    env.pop("LD_LIBRARY_PATH", None)
    env.pop("LD_PRELOAD", None)
    env.update(OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1", MKL_NUM_THREADS="1", NUMEXPR_NUM_THREADS="1",
               QISKIT_PARALLEL="FALSE", QISKIT_NUM_PROCS="1", PYTHONDONTWRITEBYTECODE="1",
               PYTHONUNBUFFERED="1", MPLBACKEND="Agg", MPLCONFIGDIR=str(cache))

    def limits():
        os.sched_setaffinity(0, {cpu})
        os.nice(19)
        resource.setrlimit(resource.RLIMIT_AS, (4 * 1024 ** 3, 4 * 1024 ** 3))

    before, started = resource.getrusage(resource.RUSAGE_CHILDREN), time.monotonic()
    timed_out = False
    with (directory / "stdout.log").open("w") as out, (directory / "stderr.log").open("w") as err:
        process = subprocess.Popen(command, cwd=directory, stdout=out, stderr=err,
                                   env=env, start_new_session=True, preexec_fn=limits)
        try:
            code = process.wait(timeout=seconds)
        except subprocess.TimeoutExpired:
            timed_out = True
            os.killpg(process.pid, signal.SIGKILL)
            code = process.wait()
        finally:
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
    elapsed, after = time.monotonic() - started, resource.getrusage(resource.RUSAGE_CHILDREN)
    worker = json.loads(result_file.read_text()) if result_file.is_file() else None
    validation = validate_result(worker) if worker is not None and code == 0 else {"passed": False}
    record = {"method": "regev", "status": "completed" if validation["passed"] else "timeout" if timed_out else "incomplete",
              "sourceCommit": manifest["sourceCommit"], "sourceArchiveSha256": manifest["archiveSha256"],
              "driverSha256": hashlib.sha256(driver.read_bytes()).hexdigest(), "upstreamSourceUnchanged": True,
              "cpu": cpu, "niceIncrement": 19, "addressSpaceLimitBytes": "4294967296", "wallLimitSeconds": seconds,
              "exitCode": code, "timedOut": timed_out, "wallSeconds": elapsed,
              "cpuSeconds": after.ru_utime + after.ru_stime - before.ru_utime - before.ru_stime,
              "cpuScope": "reaped child usage; timeout orphan coverage may be incomplete",
              "childMaxRssBytes": str(after.ru_maxrss * 1024) if not before.ru_maxrss else None,
              "validation": validation, "worker": worker,
              "qualification": "A single bounded invocation, not automatic retry. Warm font/dependency caches affect startup; keep failed cold attempts and setup costs.",
              "logs": {name: hashlib.sha256((directory / name).read_bytes()).hexdigest() for name in ("stdout.log", "stderr.log")}}
    (directory / "result.json").write_text(json.dumps(record, indent=2) + "\n")
    return record


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--python", required=True, help="isolated Python environment with pinned CPU wheels")
    parser.add_argument("--upstream", type=Path, required=True, help="unmodified pinned Apache-2.0 source directory")
    parser.add_argument("--directory", type=Path, required=True, help="fresh output directory")
    parser.add_argument("--cache-directory", type=Path)
    parser.add_argument("--cpu", type=int, default=2)
    parser.add_argument("--seconds", type=float, default=30)
    args = parser.parse_args(argv)
    print(json.dumps(run_example(args.python, args.upstream, args.directory, cpu=args.cpu,
                                 seconds=args.seconds, cache_directory=args.cache_directory), sort_keys=True))


if __name__ == "__main__":
    main()
