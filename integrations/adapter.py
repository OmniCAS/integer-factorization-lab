"""YAFU/CADO adapter: stdin spec, stdout protocol only, raw output in job_dir.

The benchmark controller owns CPU/memory/wall limits and process-group cleanup.
No shell, detached sessions, backend prime assertions, or hidden factor database.
"""
from __future__ import annotations

import argparse
from collections import Counter
import hashlib
import json
from math import prod
import os
from pathlib import Path
import re
import selectors
import subprocess
import sys
import time

from benchmarks import PROTOCOL
from benchmarks.protocol import checkpoint, decimal


REGISTRY = Path(__file__).with_name("backends.json")
YAFU_FACTOR = re.compile(r"^\s*(?:PRP|P|C)([0-9]+)\s*=\s*([1-9][0-9]*)\s*$", re.I)


def yafu_seed_argument(seed):
    """v3.1.9 parses one uint64; zero requests automatic random seeding."""
    if type(seed) is not int or not 1 <= seed < 2 ** 64:
        raise ValueError("YAFU reproducible seed must be 1..2**64-1; seed 0 requests automatic randomness upstream")
    return str(seed)


def emit(kind, **fields):
    print(json.dumps({"protocol": PROTOCOL, "type": kind, **fields}, sort_keys=True), flush=True)


def sha256(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def yafu_candidate(line, n):
    """Only labeled factor lines, never arbitrary numbers from progress logs."""
    match = YAFU_FACTOR.fullmatch(line)
    if match is None:
        return None
    digits, text = match.groups()
    value = int(text)
    if int(digits) != len(text) or not 1 < value < n or n % value:
        return None
    return value


def cado_final_factors(line, n):
    """CADO's non-DLP final stdout is an exact complete decimal partition."""
    if re.fullmatch(r"[1-9][0-9]*(?: [1-9][0-9]*)+", line.strip()) is None:
        return None
    values = [int(text) for text in line.split()]
    if len(values) > n.bit_length() or any(not 1 < value < n for value in values):
        return None
    return values if prod(values) == n else None


def refine(parts, divisor):
    """Refine known blocks without treating a composite block as a prime."""
    output, changed = [], False
    for block, observed in parts:
        if block == divisor:
            output.append((block, True))
            changed |= not observed
        elif block % divisor == 0:
            while block % divisor == 0:
                output.append((divisor, True))
                block //= divisor
            if block > 1:
                output.append((block, False))
            changed = True
        else:
            output.append((block, observed))
    return output, changed


def parts_checkpoint(n_text, parts, **extra):
    counts = Counter(value for value, observed in parts if observed)
    return checkpoint(n_text,
                      [{"value": str(value), "exponent": count} for value, count in sorted(counts.items())],
                      [str(value) for value, observed in parts if not observed], **extra)


def cado_parameter_available(prefix, digits):
    attempts = {digits, ((digits + 2) // 5) * 5}
    for size in attempts:
        for path in (prefix / "share").glob("cado-nfs*/factor/params.c" + str(size)):
            if path.is_file():
                return True
    return False


def parameters(spec):
    values = spec.get("parameters") or {}
    if not isinstance(values, dict) or any(type(x) is not int or x < 0 for x in values.values()):
        raise ValueError("parameters must contain nonnegative integer values")
    if set(values) - {"sieve_seconds"}:
        raise ValueError("adapter supports only sieve_seconds; resource limits belong to the controller")
    return values


def run(spec, backend, prefix_root):
    if spec.get("protocol") != PROTOCOL:
        raise ValueError("wrong benchmark protocol")
    n_text = spec["n"]
    n = decimal(n_text, 2)
    settings = parameters(spec)
    definition = next(item for item in json.loads(REGISTRY.read_text())["backends"] if item["id"] == backend)
    executable = (prefix_root / definition["prefixExecutable"]).resolve()
    if not executable.is_file():
        raise FileNotFoundError("external executable is not installed: " + str(executable))
    job_dir = Path(spec["job_dir"]).resolve()
    job_dir.mkdir(parents=True, exist_ok=True)
    run_dir = job_dir / "upstream"
    # Reusing relation files would invalidate an independent original-N run.
    run_dir.mkdir(exist_ok=False)
    prepared = time.monotonic()
    seed = decimal(spec.get("seed", "0"), 0)
    seed_argument = yafu_seed_argument(seed) if backend == "yafu-siqs" else None
    emit("metadata", external_backend=backend, version=definition["reportedVersion"],
         source_commit=definition["commit"], binary_sha256=sha256(executable),
         threads=1, upstream_work_directory=str(run_dir),
         requested_seed=str(seed), backend_seed_argument=seed_argument,
         seed_policy=("YAFU v3.1.9 -seed parses one nonzero uint64; 0 means automatic randomness and is rejected. The SIQS LCG state is derived from this seed; wall-time limits remain scheduling dependent" if backend == "yafu-siqs" else "No CADO RNG seed flag has been validated; do not claim reproducible upstream randomness"))
    if backend == "cado-nfs" and not cado_parameter_available(executable.parent.parent, len(n_text)):
        emit("result", status="unsupported_input_size", algorithm_started=False,
             algorithm_wall_seconds=None, prepared=True,
             preparation_wall_seconds=time.monotonic() - prepared,
             reason="No installed default GNFS parameter file matches this digit count; no smaller preset was substituted")
        return 0
    if backend == "yafu-siqs":
        # Non-TTY stdin forces this YAFU version into stdin batch mode, which
        # otherwise ignores an argv expression when stdin is /dev/null.
        command = [str(executable), "-threads", "1",
                   "-siqsT", str(settings.get("sieve_seconds", 60)),
                   "-seed", seed_argument]
        backend_input = ("siqs(" + n_text + ")\n").encode("ascii")
    else:
        # Python's older argparse cannot intermix nargs='*' positional options
        # after flags once N has been consumed. Put every flag before N.
        command = [str(executable), "-t", "1", "--client-threads", "1", "--slaves", "1", n_text,
                   "server.address=127.0.0.1", "server.whitelist=127.0.0.1", "server.ssl=no",
                   "workdir=" + str(run_dir)]
        backend_input = None
    stdout_path, stderr_path = job_dir / "upstream.stdout.log", job_dir / "upstream.stderr.log"
    emit("metadata", command=command, stdout_path=str(stdout_path), stderr_path=str(stderr_path))
    parts = [(n, False)]
    print(json.dumps(parts_checkpoint(n_text, parts, phase="prepared")), flush=True)
    emit("phase", phase="upstream-running", external_backend=backend)
    started = time.monotonic()
    # No start_new_session/setsid: descendants remain in the controller's group.
    process = subprocess.Popen(command, cwd=run_dir, stdin=(subprocess.PIPE if backend_input else subprocess.DEVNULL),
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0,
                               env=dict(os.environ, NO_PROXY="127.0.0.1,localhost", no_proxy="127.0.0.1,localhost"))
    if backend_input:
        process.stdin.write(backend_input)
        process.stdin.close()
    lines = {"stdout": b"", "stderr": b""}
    cado_last_stdout = ""
    selector = selectors.DefaultSelector()
    with stdout_path.open("wb", buffering=0) as stdout_log, stderr_path.open("wb", buffering=0) as stderr_log:
        for stream, name, log in ((process.stdout, "stdout", stdout_log), (process.stderr, "stderr", stderr_log)):
            selector.register(stream, selectors.EVENT_READ, (name, log))
        while selector.get_map():
            for key, _ in selector.select():
                name, log = key.data
                block = key.fileobj.read(65536)
                if not block:
                    selector.unregister(key.fileobj)
                    key.fileobj.close()
                    continue
                log.write(block)
                lines[name] += block
                while b"\n" in lines[name]:
                    raw, lines[name] = lines[name].split(b"\n", 1)
                    line = raw.decode("utf-8", "replace").rstrip("\r")
                    if name != "stdout":
                        continue
                    if backend == "cado-nfs":
                        if line.strip():
                            cado_last_stdout = line
                        continue
                    if backend == "yafu-siqs":
                        divisor = yafu_candidate(line, n)
                        if divisor is None:
                            continue
                        parts, changed = refine(parts, divisor)
                    if changed:
                        print(json.dumps(parts_checkpoint(n_text, parts, phase="upstream-factor-output",
                                                         observed_wall_seconds=time.monotonic() - started)), flush=True)
                # Upstream progress can use CR-only or huge lines; bound parsing
                # memory, while keeping every raw byte in the log file.
                if len(lines[name]) > 1024 * 1024:
                    lines[name] = lines[name][-65536:]
    selector.close()
    code = process.wait()
    elapsed = time.monotonic() - started
    if backend == "cado-nfs" and code == 0:
        if lines["stdout"].strip():
            cado_last_stdout = lines["stdout"].decode("utf-8", "replace")
        final = cado_final_factors(cado_last_stdout, n)
        if final is not None:
            parts = [(value, True) for value in final]
    print(json.dumps(parts_checkpoint(n_text, parts, phase="returned")), flush=True)
    status = "returned" if code == 0 else "upstream_error"
    emit("metadata", stdout_sha256=sha256(stdout_path), stderr_sha256=sha256(stderr_path))
    if backend == "yafu-siqs":
        seeds = {}
        for name in ("session.log", "factor.log"):
            path = run_dir / name
            if path.is_file():
                seeds[name] = re.findall(r"random seed:\s*([0-9]+)", path.read_text(errors="replace"), re.I)
        emit("metadata", observed_rng_seeds=seeds,
             rng_scope="session.log records the CLI seed; factor.log records a derived SIQS LCG state")
    emit("result", status=status, upstream_exit_code=code, algorithm_started=True,
         algorithm_wall_seconds=elapsed, external_backend=backend,
         backend_complete_partition=all(observed for _, observed in parts),
         primality_status="unclassified; controller independently checks blocks")
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend", choices=("yafu-siqs", "cado-nfs"), required=True)
    parser.add_argument("--prefix-root", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        return run(json.load(sys.stdin), args.backend, args.prefix_root.resolve())
    except Exception as error:
        emit("error", error_type=type(error).__name__, message=str(error))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
