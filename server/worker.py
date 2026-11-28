"""One disposable native job process; its process group is the cancellation unit."""
from __future__ import annotations

import json
import os
from pathlib import Path
import sys
import time

from .jobs import exact_integer, validate_input, verify_snapshot


def execute(spec, run_engine, emit, *, prime_verifier=None):
    n = exact_integer(spec["n"], "n")
    if prime_verifier is None:
        from flint import fmpz
        prime_verifier = lambda value: bool(fmpz(value).is_prime())
    # These entries came from a previous independently verified private snapshot.
    # Do not block a newly discovered unknown split by re-proving retained factors first.
    verified_primes = {item["value"]: item.get("worker_verification_seconds")
                       for item in spec.get("resume", {}).get("factors", [])
                       if spec.get("trusted_resume") is True and item.get("primality") == "prime"}

    def verify_claims(event):
        event = verify_snapshot(n, event)
        decision_needs_proof = (event.get("status") == "complete" and event.get("kind") == "primality"
                               and event.get("decision") in {"prime", "composite", "not-prime"}
                               and not (event.get("decision") == "prime" and n in verified_primes))
        if decision_needs_proof or any(f["primality"] == "prime" and f["value"] not in verified_primes for f in event["factors"]):
            # Persist every exact split before an independent proof can block or be killed.
            # New prime claims are still unknown until this worker checks them.
            discovered = [{**f, "primality": "unknown" if f["primality"] == "prime" and f["value"] not in verified_primes else f["primality"]}
                          for f in event["factors"]]
            emit(verify_snapshot(n, {"type": "checkpoint", "kind": "factorization", "status": "partial",
                 "phase": "factor-discovered", "source": "worker-independent-verification",
                 "factors": discovered, "remaining": event["remaining"],
                 **{key: event[key] for key in ("factor_history", "phase_times") if key in event}}))
            emit({"type": "primality-start", "phase": "worker-independent-verification"})
        if decision_needs_proof:
            started = time.monotonic()
            actual_prime = prime_verifier(n)
            if actual_prime != (event["decision"] == "prime"):
                raise ValueError("Engine primality decision failed independent verification")
            if actual_prime:
                verified_primes[n] = time.monotonic() - started
        for factor in event["factors"]:
            value = factor["value"]
            if factor["primality"] == "prime" and value not in verified_primes:
                started = time.monotonic()
                if not prime_verifier(value):
                    raise ValueError("An engine labelled a composite factor as a proven prime")
                verified_primes[value] = time.monotonic() - started
            if factor["primality"] == "prime" and verified_primes.get(value) is not None:
                factor["worker_verification_seconds"] = verified_primes[value]
        return event

    def checked(event):
        if not isinstance(event, dict):
            raise ValueError("Engine events must be objects")
        if "factors" in event or "remaining" in event:
            event = verify_claims(event)
        emit(event)

    result = run_engine(spec, checked)
    result = verify_claims(result)
    if result.get("status") not in {"complete", "partial"}:
        result["status"] = "partial"
    emit({**result, "type": "result"})
    return result


def main():
    if len(sys.argv) != 2:
        raise SystemExit("A controlled job specification path is required")
    os.umask(0o077)
    os.nice(10)
    home = Path(os.environ.get("INT_FAC_HOME", "~/.chatarch/int-fac")).expanduser().resolve()
    path = Path(sys.argv[1])
    if path.is_symlink() or not path.is_file() or not path.resolve().is_relative_to(home / "jobs"):
        raise SystemExit("Specification must be a private runtime job file")
    spec = json.loads(path.read_text())
    if Path(spec["job_dir"]).resolve() != path.resolve().parent:
        raise SystemExit("Invalid controlled job directory")
    validate_input({key: spec[key] for key in ("n", "algorithm", "workers", "seed", "algorithm_params", "limits") if key in spec})

    def output(event):
        print(json.dumps(event, separators=(",", ":")), flush=True)

    try:
        from .engines import run_engine
        execute(spec, run_engine, output)
    except MemoryError:
        output({"type": "error", "category": "resource", "message": "Native computation exhausted available memory; no completed conclusion is claimed"})
        raise SystemExit(2)
    except BaseException as error:
        output({"type": "error", "category": "engine", "message": f"{type(error).__name__}: {error}"})
        raise SystemExit(1)


if __name__ == "__main__":
    # Python's decimal conversion guard is not an arithmetic or input-size limit.
    if hasattr(sys, "set_int_max_str_digits"):
        sys.set_int_max_str_digits(0)
    main()
