"""One practice per process, with no monitoring sampler or service access."""
from __future__ import annotations

import argparse
from copy import deepcopy
import json
import time

from algorithms import Budget, BudgetExceeded
from .registry import get_cases


def execute(case, budget_limit):
    work = Budget(budget_limit)
    start, cpu_start = time.perf_counter(), time.process_time()
    output, validation, status, error = None, {"passed": None, "checks": []}, "error", None
    algorithm_wall = validation_wall = None
    try:
        algorithm_start = time.perf_counter()
        output = case.run(deepcopy(case.inputs), deepcopy(case.parameters), case.seed, work)
        algorithm_wall = time.perf_counter()-algorithm_start
        if not isinstance(output, dict):
            raise TypeError("practice outputs must be a dictionary")
        candidate_key = {"factor-split": "factor", "perfect-power": "base", "message": "message"}.get(case.output_type)
        if candidate_key and output.get(candidate_key) is None:
            status = "no_result"
            validation = {"passed": None, "checks": [], "reason": "no candidate returned within this method's finite limits; not a primality claim"}
        else:
            validation_start = time.perf_counter()
            validation = case.validate(deepcopy(case.inputs), output)
            validation_wall = time.perf_counter()-validation_start
            if not isinstance(validation, dict) or not isinstance(validation.get("passed"), bool) or not isinstance(validation.get("checks"), list):
                raise TypeError("validator needs boolean passed and a checks list")
            status = "completed" if validation["passed"] else "validation_failed"
    except BudgetExceeded as exception:
        status, error = "budget_exhausted", {"type": type(exception).__name__, "reason": exception.reason}
    except (ImportError, ModuleNotFoundError) as exception:
        status, error = "dependency_unavailable", {"type": type(exception).__name__, "module": exception.name}
    except Exception as exception:
        # Avoid traceback frames or private plugin paths in public results.
        status, error = "error", {"type": type(exception).__name__}
    return {"status": status, "outputs": output, "validation": validation, "error": error,
            "operationsUsed": work.used, "workerWallSeconds": time.perf_counter()-start,
            "workerCpuSeconds": time.process_time()-cpu_start,
            "algorithmWallSeconds": algorithm_wall, "validationWallSeconds": validation_wall}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--case", required=True)
    parser.add_argument("--plugin", action="append", default=[])
    parser.add_argument("--budget", type=int, required=True)
    args = parser.parse_args()
    try:
        case = get_cases(tuple(args.plugin))[args.case]
        result = execute(case, args.budget)
    except Exception as exception:
        result = {"status": "error", "outputs": None, "validation": {"passed": None, "checks": []},
                  "error": {"type": type(exception).__name__}}
    print(json.dumps(result, ensure_ascii=False, allow_nan=False))


if __name__ == "__main__":
    main()
