"""Small plugin interface shared by built-in and optional practice modules."""
from __future__ import annotations

from dataclasses import dataclass
from importlib import import_module
import re
from typing import Callable

from algorithms import Budget


@dataclass(frozen=True)
class PracticeCase:
    id: str
    title: str
    algorithm_ids: tuple[str, ...]
    output_type: str
    inputs: dict
    parameters: dict
    seed: int
    scope: str
    implementation: tuple[str, ...]
    run: Callable[[dict, dict, int, Budget], dict]
    validate: Callable[[dict, dict], dict]

    def description(self) -> dict:
        return {"id": self.id, "title": self.title, "algorithmIds": list(self.algorithm_ids),
                "outputType": self.output_type, "inputs": self.inputs,
                "parameters": self.parameters, "seed": self.seed, "scope": self.scope,
                "implementation": list(self.implementation)}


def get_cases(plugins: tuple[str, ...] = ()) -> dict[str, PracticeCase]:
    """Load explicit owned modules exposing CASES; reject conflicting IDs.

    Optional packages are not auto-discovered or downloaded. Each worker
    imports the same explicit modules, so no pickled arbitrary callback is sent.
    """
    modules = ["practices.cases", *plugins]
    cases = {}
    for name in modules:
        if not re.fullmatch(r"[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*", name):
            raise ValueError("plugin must be an importable module name")
        for case in import_module(name).CASES:
            if not isinstance(case, PracticeCase) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", case.id):
                raise ValueError("invalid practice case")
            if case.id in cases:
                raise ValueError(f"duplicate practice id: {case.id}")
            if not case.scope or not case.algorithm_ids or not case.implementation:
                raise ValueError(f"incomplete scope or implementation: {case.id}")
            cases[case.id] = case
    return cases
