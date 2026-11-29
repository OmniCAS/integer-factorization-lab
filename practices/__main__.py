"""python3 -m practices --all --seconds 5 --json [--output results.json]."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from .registry import get_cases
from .runner import run_cases


def main(argv=None):
    parser = argparse.ArgumentParser(description="Bounded synthetic practices with exact, independent checks")
    select = parser.add_mutually_exclusive_group(required=True)
    select.add_argument("--list", action="store_true")
    select.add_argument("--all", action="store_true")
    select.add_argument("--case", action="append", help="repeat for selected case IDs")
    parser.add_argument("--plugin", action="append", default=[], help="explicit importable owned module exposing CASES")
    parser.add_argument("--seconds", type=float, default=5.0, help="hard wall deadline per child, including imports")
    parser.add_argument("--budget", type=int, default=1_000_000, help="cooperative units; not comparable CPU instructions")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args(argv)
    try:
        cases = get_cases(tuple(args.plugin))
        if args.list:
            result = {"schemaVersion": 1, "cases": [case.description() for case in cases.values()]}
        else:
            ids = list(cases) if args.all else args.case
            if len(set(ids)) != len(ids):
                raise ValueError("duplicate requested case")
            selected = [cases[id] for id in ids]
            result = run_cases(selected, seconds=args.seconds, budget=args.budget, plugins=tuple(args.plugin))
        encoded = json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2)
        if args.output:
            args.output.parent.mkdir(parents=True, exist_ok=True)
            args.output.write_text(encoded+"\n")
        print(encoded if args.json or args.list else "\n".join(f"{case['id']}: {case['status']} (validation={case['validation']['passed']})" for case in result["cases"]))
        return 0 if args.list or all(case["status"] == "completed" and case["validation"]["passed"] for case in result["cases"]) else 1
    except (KeyError, ValueError, ImportError) as exception:
        parser.error(f"{type(exception).__name__}: {exception}")


if __name__ == "__main__":
    raise SystemExit(main())
