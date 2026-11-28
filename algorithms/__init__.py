"""Dependency-free, budgeted educational integer factorization algorithms."""

import sys as _sys

if _sys.version_info < (3, 10):
    raise RuntimeError("integer-factorization-lab requires Python 3.10 or newer; run with a supported interpreter")

from .budget import Budget, BudgetExceeded
from .ecm import ecm_stage1
from .factor import Factorization, factor_integer, find_factor
from .fermat import fermat
from .pminus1 import pollard_pminus1
from .primality import PrimalityResult, primality_test
from .qs import quadratic_sieve
from .rho import pollard_rho
from .trial import trial_division

__all__ = [
    "Budget", "BudgetExceeded", "Factorization", "PrimalityResult", "ecm_stage1",
    "factor_integer", "fermat", "find_factor", "pollard_pminus1", "pollard_rho",
    "primality_test", "quadratic_sieve", "trial_division",
]
