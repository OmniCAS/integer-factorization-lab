"""Run with python3 -m algorithms; no installation or third-party modules."""

from __future__ import annotations

import argparse
import json
import sys

from . import Budget, BudgetExceeded, factor_integer, find_factor, primality_test
from .factor import METHODS


def _number(text: str) -> int:
    try:
        stripped = text.strip()
        base = 0 if stripped.lower().lstrip("+").startswith(("0x", "0b", "0o")) else 10
        return int(stripped, base)
    except ValueError as error:
        raise argparse.ArgumentTypeError("expected a decimal integer (or 0x/0b/0o literal)") from error


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Budgeted teaching factorization; arbitrary-precision integers.")
    parser.add_argument("command", choices=("factor", "split", "prime"))
    parser.add_argument("n", type=_number)
    parser.add_argument("--method", choices=METHODS, default="auto")
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--budget", type=int, default=200_000, help="shared coarse work units")
    parser.add_argument("--seconds", type=float, help="optional cooperative wall-time cap")
    parser.add_argument("--rounds", type=int, default=16, help="probable-prime rounds above 64 bits")
    parser.add_argument("--max-bits", type=int, default=4096, help="CLI input guard (default 4096)")
    parser.add_argument("--trial-limit", type=int, default=1000)
    parser.add_argument("--fermat-steps", type=int, default=1000)
    parser.add_argument("--rho-steps", type=int, default=20_000)
    parser.add_argument("--b1", type=int, default=100)
    parser.add_argument("--curves", type=int, default=12)
    parser.add_argument("--qs-bound", type=int, default=50)
    parser.add_argument("--qs-candidates", type=int, default=4096)
    parser.add_argument("--json", action="store_true", help="machine-readable decimal-string integers")
    args = parser.parse_args(argv)
    try:
        if args.n < 1 or args.max_bits < 1 or args.n.bit_length() > args.max_bits:
            raise ValueError("n must be positive and fit within --max-bits")
        work = Budget(args.budget, args.seconds)
        parameters = {name: getattr(args, name) for name in (
            "trial_limit", "fermat_steps", "rho_steps", "b1", "curves", "qs_bound", "qs_candidates"
        )}
        if args.command == "factor":
            output = factor_integer(
                args.n, method=args.method, seed=args.seed, budget=work,
                rounds=args.rounds, **parameters,
            ).to_dict()
        elif args.command == "prime":
            output = primality_test(args.n, rounds=args.rounds, seed=args.seed, budget=work).to_dict()
            output.update(steps=work.used, budget_exhausted=False)
        else:
            divisor = find_factor(args.n, method=args.method, seed=args.seed, budget=work, **parameters)
            output = {
                "input": str(args.n), "method": args.method, "seed": args.seed,
                "factor": None if divisor is None else str(divisor),
                "cofactor": None if divisor is None else str(args.n // divisor),
                "status": "not_found" if divisor is None else "found",
                "steps": work.used, "budget_exhausted": False,
            }
    except BudgetExceeded as error:
        output = {
            "input": str(args.n), "status": "budget_exhausted", "stop_reason": error.reason,
            "steps": work.used, "budget_exhausted": True,
        }
    except (TypeError, ValueError) as error:
        if args.json:
            print(json.dumps({"status": "invalid_input", "error": str(error)}, ensure_ascii=False))
        else:
            print(f"error: {error}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(output, ensure_ascii=False, sort_keys=True))
    else:
        print(json.dumps(output, ensure_ascii=False, indent=2))
    # Exhaustion or no factor within a local limit is a valid research result,
    # not a claim of primality. Invalid invocation alone has exit status 2.
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
