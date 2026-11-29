"""First-party CPU driver; calls the pinned Apache-2.0 author implementation.

No upstream algorithm is copied or replaced. Only the simulator factory and
seeded transpilation/execution configuration are overridden at runtime.
"""
import importlib.metadata
import json
import math
import pathlib
import random
import sys
import time

started = time.perf_counter()
upstream, destination = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
sys.path.insert(0, str(upstream))
import numpy as np
from qiskit import transpile
from qiskit_aer import AerSimulator
from implementations.r_haner import HanerRegev
from implementations.regev_parts import classical, simulation
print("PHASE imports_ready", flush=True)

random.seed(1)
np.random.seed(1)
circuit_details = {}


def cpu_simulator(shots):
    return AerSimulator(device="CPU", method="statevector", precision="double", shots=shots,
                        max_parallel_threads=1, max_parallel_experiments=1,
                        max_parallel_shots=1, max_memory_mb=2048,
                        blocking_enable=False, seed_simulator=1)


def seeded_execution(circuit, simulator, shots):
    print("PHASE transpile_start", circuit.num_qubits, flush=True)
    phase = time.perf_counter()
    circuit_details.update(qubits=circuit.num_qubits, classical_bits=circuit.num_clbits,
                           original_gate_count=circuit.size(), original_depth=circuit.depth())
    compiled = transpile(circuit, simulator, seed_transpiler=1, optimization_level=1)
    circuit_details.update(transpiled_gate_count=compiled.size(), transpiled_depth=compiled.depth(),
                           transpiled_operations=dict(compiled.count_ops()), transpile_wall_seconds=time.perf_counter() - phase)
    print("PHASE transpile_complete", compiled.size(), flush=True)
    phase = time.perf_counter()
    result = simulator.run(compiled, shots=shots, seed_simulator=1).result()
    print("PHASE simulation_complete", flush=True)
    circuit_details.update(simulation_wall_seconds=time.perf_counter() - phase,
                           simulator_success=bool(result.success), backend_metadata=result.results[0].metadata)
    return result.get_counts(0)


simulation.build_simulator = cpu_simulator
simulation.run_circuit = seeded_execution
imports_wall = time.perf_counter() - started
n, shots, combinations = 15, 32, 8
engine = HanerRegev(shots, "bounded_cpu_practice")
quantum_started = time.perf_counter()
print("PHASE quantum_start", flush=True)
sample = engine.get_vectors(n, d_ceil=True, qd_ceil=True, gauss_init=[0, False],
                            measure_output_register=True, is_R_big=False,
                            use_grover_rudolph=True)
quantum_wall = time.perf_counter() - quantum_started
print("PHASE quantum_complete", sample.total_shots, flush=True)
classical_started = time.perf_counter()
recovered = classical.run_classical_part(combinations, n, sample.n,
                                          sample.number_of_primes, sample.exp_register_width,
                                          sample.squared_primes, sample.output_data, 1,
                                          find_pq=True, meas_R_list=[[True, False]])
classical_wall = time.perf_counter() - classical_started
print("PHASE classical_complete", flush=True)
validation_started = time.perf_counter()
factors, vector, root_of_one = [], None, None
if recovered is not None and recovered.p_q_vectors:
    vector = [int(value) for value in recovered.p_q_vectors[0]]
    roots = [math.isqrt(value) for value in sample.squared_primes]
    assert all(root * root == value for root, value in zip(roots, sample.squared_primes))
    root_of_one = math.prod(pow(root, power, n) for root, power in zip(roots, vector)) % n
    factor = math.gcd(root_of_one + 1, n)
    assert root_of_one * root_of_one % n == 1 and root_of_one not in (1, n - 1)
    assert 1 < factor < n and n % factor == 0
    factors = [str(factor), str(n // factor)]
    assert sorted(factors) == sorted([str(recovered.p), str(recovered.q)])
verified = bool(factors) and math.prod(map(int, factors)) == n
report = {
    "method_id": "regev", "source_commit": "2b500c4e0aaa61db0d4d90b1429b8149f2289fd4",
    "status": "completed" if verified else "executed_no_factor", "input": str(n),
    "parameters": {"shots": shots, "combinations": combinations, "d_ceil": True, "qd_ceil": True,
                   "gaussian_initialization": True, "grover_rudolph_gate": True,
                   "measure_output_register": True, "R_variant": "authors empirical small-R",
                   "classical_test_type": 1, "random_seed": "1", "numpy_seed": "1",
                   "seed_simulator": "1", "seed_transpiler": "1"},
    "backend_overrides": {"device": "CPU", "method": "statevector", "precision": "double",
                          "max_parallel_threads": 1, "max_parallel_experiments": 1,
                          "max_parallel_shots": 1, "max_memory_mb": 2048, "blocking_enable": False},
    "upstream_algorithm_modified": False,
    "source_functions": ["HanerRegev.get_vectors", "classical.run_classical_part(type_of_test=1)"],
    "quantum_result": {"n_bits": sample.n, "d": sample.number_of_primes, "qd": sample.exp_register_width,
                       "basis_squares": [str(x) for x in sample.squared_primes], "gaussian_R": sample.gauss_R,
                       "gaussian_probability_sum": sample.probs_sum, "total_shots": sample.total_shots,
                       "distinct_measurements": sample.total_counts, "measured_vectors": sample.output_data,
                       "circuit": circuit_details},
    "outputs": {"factors": factors, "lattice_vector": vector, "nontrivial_square_root_of_one": str(root_of_one)},
    "validation": {"passed": verified, "exact_product": verified,
                   "derived_from_quantum_type1_vectors": True,
                   "nontrivial_square_root_verified": root_of_one is not None,
                   "not_shor_or_classical_order_finder": True},
    "timing": {"imports_wall_seconds": imports_wall, "quantum_wall_seconds": quantum_wall,
               "classical_wall_seconds": classical_wall, "validation_wall_seconds": time.perf_counter() - validation_started,
               "worker_total_wall_seconds": time.perf_counter() - started},
    "versions": {name: importlib.metadata.version(name) for name in ("qiskit", "qiskit-aer", "numpy", "scipy", "sympy", "matplotlib", "olll")},
    "scope": "Researchers' finite-size Gaussian Regev variant with full author arithmetic circuit and LLL, CPU Aer; not full asymptotic theorem/hardware demonstration. Tiny-base selection can notice divisors but output is recovered only from measured vectors and LLL."
}
destination.write_text(json.dumps(report, indent=2, default=lambda value: int(value) if isinstance(value, np.integer) else str(value)) + "\n")
print("CPU_PRACTICE_RESULT", json.dumps({"status": report["status"], "factors": factors, "qubits": sample.qubits_num}), flush=True)
