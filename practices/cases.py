"""Owned synthetic fixtures; input dictionaries omit the construction secrets.

Validators use exact equations, direct gcds, and known synthetic plaintexts.
None of these fixtures or expected messages is taken from the 2018 problem.
"""
from __future__ import annotations

from math import gcd, lcm

from algorithms import (ecm_stage1, fermat, pollard_pminus1, pollard_rho,
                        quadratic_sieve, trial_division, perfect_power,
                        batch_gcd, pair_gcd, wiener, factor_from_phi,
                        factor_from_multiple, factor_from_private_exponent,
                        crt_signature_factor)
from algorithms.rsa_messages import recover_small_message, recover_broadcast, recover_common_modulus
from .registry import PracticeCase


def checks(**results) -> dict:
    return {"passed": all(results.values()), "checks": [{"name": key, "passed": bool(value)} for key, value in results.items()]}


def validate_split(inputs, outputs):
    n, factor = int(inputs["n"]), outputs.get("factor")
    if factor is None:
        return checks(nontrivial_divisor_found=False)
    factor, cofactor = int(factor), int(outputs["cofactor"])
    return {**checks(nontrivial=1 < factor < n, exact_divisibility=n % factor == 0,
                     exact_product=factor*cofactor == n), "primeStatus": "not-claimed",
            "factorizationComplete": False}


def split_runner(method):
    def run(inputs, parameters, seed, budget):
        n, stats = int(inputs["n"]), {}
        if method == "trial":
            divisor = trial_division(n, budget=budget, **parameters)
        elif method == "fermat":
            divisor = fermat(n, budget=budget, **parameters)
        elif method == "rho":
            divisor = pollard_rho(n, seed=seed, budget=budget, **parameters)
        elif method == "pminus1":
            divisor = pollard_pminus1(n, budget=budget, **parameters)
        elif method == "ecm":
            divisor = ecm_stage1(n, seed=seed, budget=budget, **parameters)
        elif method == "qs":
            divisor = quadratic_sieve(n, budget=budget, stats=stats, **parameters)
        elif method == "wiener":
            divisor = wiener(n, int(inputs["e"]), budget=budget)
        elif method == "phi":
            divisor = factor_from_phi(n, int(inputs["phi"]), budget=budget)
        elif method == "multiple":
            divisor = factor_from_multiple(n, int(inputs["multiple"]), seed=seed, budget=budget, **parameters)
        elif method == "private-exponent":
            divisor = factor_from_private_exponent(n, int(inputs["e"]), int(inputs["d"]), seed=seed, budget=budget, **parameters)
        elif method == "crt-signature":
            divisor = crt_signature_factor(n, int(inputs["e"]), int(inputs["message"]), int(inputs["signatureComponent"]), budget=budget)
        else:
            raise ValueError("unknown owned splitter")
        return {"factor": None if divisor is None else str(divisor),
                "cofactor": None if divisor is None else str(n//divisor),
                "primeStatus": "not-claimed", **({"statistics": stats} if method == "qs" else {})}
    return run


def run_power(inputs, parameters, seed, budget):
    found = perfect_power(int(inputs["n"]), budget=budget, **parameters)
    return {"base": None if found is None else str(found[0]), "exponent": None if found is None else found[1],
            "basePrimeStatus": "not-claimed"}


def validate_power(inputs, outputs):
    b, k = outputs["base"], outputs["exponent"]
    return checks(nontrivial_power=b is not None and int(b) >= 2 and k >= 2,
                  exact_power=b is not None and int(b)**k == int(inputs["n"]))


def shared_runner(method):
    def run(inputs, parameters, seed, budget):
        fn = pair_gcd if method == "pair" else batch_gcd
        return {"rows": [row.to_dict() for row in fn(map(int, inputs["moduli"]), budget=budget, **parameters)]}
    return run


def validate_shared(inputs, outputs):
    ns, rows = list(map(int, inputs["moduli"])), outputs["rows"]
    valid = len(ns) == len(rows)
    for i, (n, row) in enumerate(zip(ns, rows)):
        proper = [gcd(n, other) for j, other in enumerate(ns) if i != j and 1 < gcd(n, other) < n]
        valid &= int(row["modulus"]) == n
        if row["factor"] is None:
            valid &= not proper and row["status"] != "factor-found"
        else:
            d = int(row["factor"])
            valid &= 1 < d < n and n % d == 0 and d*int(row["cofactor"]) == n and d in proper
            valid &= row["status"] == "factor-found"
    return {**checks(direct_pairwise_gcd_and_all_products=valid), "primeStatus": "not-claimed"}


def run_root(inputs, parameters, seed, budget):
    message = recover_small_message(int(inputs["ciphertext"]), int(inputs["e"]), modulus=int(inputs["n"]), budget=budget)
    return {"message": None if message is None else str(message), "outputIsFactorization": False}


def run_broadcast(inputs, parameters, seed, budget):
    message = recover_broadcast(map(int, inputs["moduli"]), map(int, inputs["ciphertexts"]), int(inputs["e"]), budget=budget)
    return {"message": None if message is None else str(message), "outputIsFactorization": False}


def run_common(inputs, parameters, seed, budget):
    message = recover_common_modulus(int(inputs["n"]), int(inputs["e1"]), int(inputs["e2"]), int(inputs["c1"]), int(inputs["c2"]), budget=budget)
    return {"message": None if message is None else str(message), "outputIsFactorization": False}


def message_validator(expected, mode):
    def validate(inputs, outputs):
        value = outputs["message"]
        if value is None:
            return checks(message_recovered=False)
        m = int(value)
        if mode == "root":
            exact = m**int(inputs["e"]) == int(inputs["ciphertext"]) < int(inputs["n"])
        elif mode == "broadcast":
            exact = all(pow(m, int(inputs["e"]), int(n)) == int(c) for n, c in zip(inputs["moduli"], inputs["ciphertexts"]))
        else:
            exact = all(pow(m, int(inputs[f"e{i}"]), int(inputs["n"])) == int(inputs[f"c{i}"]) for i in (1, 2))
        return {**checks(known_synthetic_message=m == expected, exact_encryption_equations=exact,
                         not_a_factorization=outputs["outputIsFactorization"] is False), "outputIsFactorization": False}
    return validate


def split_case(id, title, algorithm, method, n, parameters, *, inputs=None, seed=0, scope=""):
    implementation = {"trial":"trial", "fermat":"fermat", "rho":"rho", "pminus1":"pminus1", "ecm":"ecm", "qs":"qs"}.get(method, "structured")
    return PracticeCase(id, title, (algorithm,), "factor-split", {"n": str(n), **(inputs or {})}, parameters, seed,
                        scope or "Synthetic small integer; one proper split, with no claim that both parts are prime or that performance scales.",
                        (f"algorithms/{implementation}.py", "practices/cases.py"), split_runner(method), validate_split)


CASES = [
    split_case("trial-small", "Trial division: bounded small factor", "trial-division", "trial", 1019*1237, {"max_divisor": 2000}),
    split_case("rho-small", "Brent rho: fixed-seed split", "pollard-rho", "rho", 10007*10037, {"max_steps": 20000}, seed=23),
    split_case("fermat-close", "Fermat: close odd factors above binary64 exact range", "fermat", "fermat", 1000000007*1000000009, {"max_steps": 4}),
    split_case("pminus1-smooth", "Pollard p-1: stage-one smoothness", "pollard-p-minus-1", "pminus1", 97*1019, {"b1": 32, "bases": [2, 3, 5]}, scope="Synthetic modulus with a smooth p-1; stage one only, not a general success guarantee."),
    split_case("ecm-stage1", "Affine ECM: seeded stage-one curves", "ecm", "ecm", 1009*1013, {"b1": 50, "curves": 30}, scope="Synthetic small modulus; affine Weierstrass stage one, without Montgomery arithmetic or a second stage."),
    split_case("qs-relations", "Quadratic sieve: relations and GF(2) dependency", "quadratic-sieve", "qs", 1009*1013, {"bound": 50, "max_candidates": 4096, "block_size": 128}, scope="Synthetic small modulus; complete smooth relations/GF(2)/square-root gcd, not MPQS or SIQS. Statistics show the executed stages."),
    PracticeCase("perfect-power", "Exact perfect-power preprocessing", ("trial-division",), "perfect-power",
                 {"n": str(((1 << 80)+7)**5)}, {"max_exponent": 5}, 0,
                 "Synthetic exact fifth power; root need not be prime and this is preprocessing, not general factoring.",
                 ("algorithms/perfect_power.py", "practices/cases.py"), run_power, validate_power),
]
for method in ("pair", "batch"):
    CASES.append(PracticeCase(f"{method}-gcd", f"{method.title()} gcd: shared-factor collection", ("batch-gcd",), "shared-factor-splits",
                 {"moduli": list(map(str, [101*113, 101*127, 131*137, 139*149, 101*113]))}, {}, 0,
                 "Synthetic multiple-modulus collection including an exact duplicate; shared information is supplied, not inferred from a lone N. No prime status is claimed.",
                 ("algorithms/structured.py", "practices/cases.py"), shared_runner(method), validate_shared))
CASES += [
    split_case("wiener-small-d", "Wiener: balanced RSA and a small private exponent", "wiener", "wiener", 1009*1013, {},
               inputs={"e": str(pow(5, -1, (1009-1)*(1013-1)))}, scope="Synthetic balanced two-prime RSA with d=5 in the sufficient small-d range; only N,e are sent to the splitter."),
    split_case("known-phi", "Known phi: two-prime quadratic equation", "totient-reduction", "phi", 107*113, {}, inputs={"phi": str(106*112)},
               scope="Synthetic distinct-prime pq with phi supplied. The quadratic formula assumes this model, not arbitrary multi-prime N."),
    split_case("known-order-multiple", "Supplied lambda multiple: repeated squaring", "totient-reduction", "multiple", 101*103, {"attempts": 32}, inputs={"multiple": str(lcm(100, 102))},
               scope="Synthetic modulus with a valid group-exponent multiple supplied; the routine does not compute that information from N."),
    split_case("known-private-exponent", "Known e,d: use ed-1 as a lambda multiple", "totient-reduction", "private-exponent", 61*53, {"attempts": 32}, inputs={"e": "17", "d": "2753"},
               scope="Synthetic known full private exponent. ed-1 is a supplied multiple of lambda, not asserted to equal phi."),
    split_case("crt-signature-component", "CRT signature component: nontrivial gcd", "crt-signature-gcd", "crt-signature", 101*113, {},
               inputs={"e": "17", "message": "42", "signatureComponent": str(pow(42, pow(17, -1, 100*112) % 100, 101))},
               scope="Synthetic signature correct modulo one prime only; extra signature/message/exponent data are required. A fully correct signature would give gcd=N."),
]
root_n, root_m, broadcast_m = 1000000007*1000000009, 12345, 1234
broadcast_ns = [101*113, 107*127, 109*131]
CASES += [
    PracticeCase("rsa-exact-root", "RSA message: integer root without wraparound", ("rsa-message-recovery",), "message",
                 {"n": str(root_n), "e": "3", "ciphertext": str(root_m**3)}, {}, 0,
                 "Unpadded synthetic message with m^e<N; message recovery only, with no factors output.",
                 ("algorithms/rsa_messages.py", "algorithms/perfect_power.py", "practices/cases.py"), run_root, message_validator(root_m, "root")),
    PracticeCase("rsa-broadcast", "RSA message: broadcast CRT and exact root", ("rsa-message-recovery",), "message",
                 {"moduli": list(map(str, broadcast_ns)), "e": "3", "ciphertexts": [str(pow(broadcast_m, 3, n)) for n in broadcast_ns]}, {}, 0,
                 "The same unpadded synthetic message, three coprime moduli, and m^3 below their product; no modulus is factored.",
                 ("algorithms/rsa_messages.py", "algorithms/perfect_power.py", "practices/cases.py"), run_broadcast, message_validator(broadcast_m, "broadcast")),
    PracticeCase("rsa-common-modulus", "RSA message: coprime-exponent Bezout recovery", ("rsa-message-recovery",), "message",
                 {"n": str(101*113), "e1": "11", "e2": "17", "c1": str(pow(42, 11, 101*113)), "c2": str(pow(42, 17, 101*113))}, {}, 0,
                 "Same unpadded synthetic message and modulus, coprime exponents, invertible ciphertexts. This is message recovery, not factoring.",
                 ("algorithms/rsa_messages.py", "practices/cases.py"), run_common, message_validator(42, "common")),
]
