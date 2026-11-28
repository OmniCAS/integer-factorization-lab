"""Native arithmetic engines executed only inside an isolated job process.

No operational wall/step/size cutoff is imposed here. The job manager owns
admission, CPU affinity, priority, process groups, cancellation, and storage.
FLINT's internal factor() does not expose a resumable checkpoint; snapshots
below contain only independently checked factors and unresolved integers.
"""
from __future__ import annotations

import hashlib
import functools
import itertools
import json
import math
import multiprocessing as mp
import os
from pathlib import Path
import queue
import random
import re
import resource
import shutil
import signal
import subprocess
import sys
import time


def _library():
    import flint
    return flint


def _ecm_binary():
    installed = Path.home() / '.chatarch/int-fac/engines/gmp-ecm/bin/ecm'
    return str(installed) if installed.is_file() and os.access(installed, os.X_OK) else shutil.which('ecm')


@functools.lru_cache(maxsize=4)
def _ecm_version(executable, modified):
    try:
        result = subprocess.run([executable, '2'], input='', capture_output=True, text=True, timeout=2)
        match = re.search(r'GMP-ECM\s+([0-9][^\s\[]*)', result.stdout + result.stderr)
        return match.group(1) if match else 'version not reported on empty-input startup'
    except (OSError, subprocess.TimeoutExpired):
        return 'version probe unavailable'


def engine_registry():
    try:
        flint = _library()
        available, version = True, {'pythonFlint': flint.__version__, 'flint': flint.__FLINT_VERSION__}
    except ImportError:
        available, version = False, {}
    definitions = {
        'flint': ('FLINT 原生完整分解', 'Native FLINT threads; SIQS stages can use the thread pool.', 'All returned factors are rechecked with rigorous fmpz.is_prime.'),
        'rho': ('Brent ρ 多进程分解', 'Independent processes with distinct reproducible seeds; native fmpz arithmetic.', 'Only exact nontrivial divisors are accepted; prime factors require rigorous proof.'),
        'ecm': ('GMP-ECM 多进程分解', 'Independent curves with distinct sigma values, one CLI subprocess per curve.', 'CLI PRP labels never establish primality; factors and cofactors are proved separately.'),
        'aks': ('AKS 原生确定性检验', 'Independent FLINT modular-polynomial congruences in multiple processes.', 'Prime only after exact perfect-power/order/gcd checks and every required congruence.'),
        'primality': ('Miller–Rabin 原生检验', 'One arithmetic process; other selected cores are not claimed to accelerate this test.', 'Deterministic below 2^64; larger passed inputs remain probable, not proved.'),
        'pocklington': ('Pocklington 原生证书', 'FLINT threads for factoring n-1; exact certificate checks.', 'Full n-1 factorization with proved prime bases and exact Pocklington conditions.'),
    }
    result = {}
    for name, (label, parallelism, guarantee) in definitions.items():
        enabled = available and (name != 'ecm' or _ecm_binary() is not None)
        result[name] = {'id': name, 'name': label, 'label': label,
                        'available': enabled, 'versions': dict(version),
                        'parallelism': parallelism, 'guarantee': guarantee,
                        'parameters': ({'b1': {'default': 50000, 'minimum': 2},
                                        'curves': {'default': 0, 'minimum': 0, 'zeroMeansContinuous': True}}
                                       if name == 'ecm' else {}),
                        'resume': 'Verified factors and unresolved integers only; native internal state is not checkpointed.'}
        if name == 'ecm' and enabled:
            executable = _ecm_binary()
            result[name]['versions']['gmpEcm'] = _ecm_version(executable, Path(executable).stat().st_mtime_ns)
        if not enabled:
            result[name]['reason'] = 'python-flint unavailable' if not available else 'Official GMP-ECM executable is not installed.'
    return result


def _integer(text, name='n', minimum=0):
    if not isinstance(text, (str, int)) or isinstance(text, bool):
        raise ValueError(f'{name} must be a full decimal integer string')
    value = str(text).strip()
    if not re.fullmatch(r'[0-9]+', value):
        raise ValueError(f'{name} must contain continuous decimal digits')
    number = int(value)
    if number < minimum:
        raise ValueError(f'{name} must be at least {minimum}')
    return number


def _product(factors, remaining):
    return math.prod(int(item['value']) ** int(item['exponent']) for item in factors) * math.prod(map(int, remaining))


def _prime_entry(value, exponent=1, evidence=None):
    return {'value': str(value), 'exponent': int(exponent), 'primality': 'prime',
            'evidence': evidence or {'method': 'FLINT fmpz.is_prime', 'proved': True}}


def _consolidate(entries):
    result = {}
    for entry in entries:
        key = entry['value']
        if key in result:
            result[key]['exponent'] += entry['exponent']
        else:
            result[key] = dict(entry)
    return sorted(result.values(), key=lambda item: int(item['value']))


def _restore(n, spec, progress):
    resume = spec.get('resume') or {}
    factors = resume.get('factors', spec.get('factors'))
    remaining = resume.get('remaining', spec.get('remaining'))
    if factors is None and remaining is None:
        return [], [n] if n > 1 else []
    if factors is None or remaining is None or not isinstance(factors, list) or not isinstance(remaining, list):
        raise ValueError('Resume requires both factors and remaining lists')
    primes, work, total = [], [], 1
    flint = _library()
    for entry in factors:
        value = _integer(entry.get('value'), 'resume factor', 2)
        exponent = _integer(entry.get('exponent'), 'resume exponent', 1)
        if value > n or exponent > n.bit_length() or (value.bit_length() - 1) * exponent > n.bit_length():
            raise ValueError('Resume factor cannot divide the original input')
        power = value ** exponent
        total *= power
        if total > n or n % total:
            raise ValueError('Resume factors do not divide the original input')
        progress('resume-validation', candidateFactor=str(value))
        if int(flint.fmpz(value).is_prime()) == 1:
            primes.append(_prime_entry(value, exponent, {'method': 'FLINT fmpz.is_prime on resumed factor', 'proved': True}))
        else:
            work.append(power)
    for value in remaining:
        number = _integer(value, 'resume remaining', 1)
        total *= number
        if total > n or n % total:
            raise ValueError('Resume remaining integers do not divide the original input')
        if number > 1:
            work.append(number)
    if total != n:
        raise ValueError('Resume product does not equal the original input')
    return _consolidate(primes), work


class _Execution:
    def __init__(self, spec, emit):
        self.spec, self.emit = spec, emit
        self.n = _integer(spec['n'])
        self.algorithm = spec['algorithm']
        self.workers = _integer(spec.get('workers', 1), 'workers', 1)
        self.native_threads = min(self.workers, 64)  # Actual python-flint 0.9 context API boundary.
        seed = str(spec.get('seed', '0'))
        if not re.fullmatch(r'-?[0-9]+', seed):
            raise ValueError('seed must be an integer string')
        self.base_seed = int(seed)
        self.attempt = _integer(spec.get('attempt', 0), 'attempt', 0)
        self.seed = self.base_seed + self.attempt * 1000000000000000003
        self.job_dir = Path(spec['job_dir']).resolve()
        self.job_dir.mkdir(parents=True, exist_ok=True)
        self.started, self.last_progress = time.monotonic(), 0.0
        self.cpu_started = time.process_time()
        usage = resource.getrusage(resource.RUSAGE_CHILDREN)
        self.child_cpu_started = usage.ru_utime + usage.ru_stime
        flint = _library()
        flint.ctx.threads = 1
        self.versions = {'pythonFlint': flint.__version__, 'flint': flint.__FLINT_VERSION__, 'python': sys.version.split()[0]}
        self.used_workers = 1

    def progress(self, phase, force=False, **data):
        now = time.monotonic()
        if not force and now - self.last_progress < 0.25:
            return
        self.last_progress = now
        self.emit({'type': 'progress', 'phase': phase, 'engine': self.algorithm,
                   'wallSeconds': now - self.started, **data})

    def checkpoint(self, factors, remaining, phase='factor', **data):
        factors = _consolidate(factors)
        remaining = [str(value) for value in remaining if int(value) > 1]
        if _product(factors, remaining) != self.n:
            raise ArithmeticError('Internal factor checkpoint failed exact product verification')
        self.emit({'type': 'checkpoint', 'phase': phase, 'engine': self.algorithm,
                   'factors': factors, 'remaining': remaining, 'verified_product': True, **data})

    def finish(self, kind, factors, remaining, decision=None, guarantee=None, **extra):
        factors, remaining = _consolidate(factors), list(map(str, remaining))
        verified = _product(factors, remaining) == self.n
        if not verified:
            raise ArithmeticError('Native engine result failed exact product verification')
        factorization_complete = not remaining and all(x['primality'] == 'prime' for x in factors)
        complete = factorization_complete if kind == 'factorization' else decision in ('prime', 'composite', 'not-prime')
        usage = resource.getrusage(resource.RUSAGE_CHILDREN)
        cpu = time.process_time() - self.cpu_started + usage.ru_utime + usage.ru_stime - self.child_cpu_started
        wall = time.monotonic() - self.started
        result = {'kind': kind, 'status': 'complete' if complete else 'partial',
                  'n': str(self.n), 'input': str(self.n), 'factors': factors,
                  'remaining': remaining, 'verified_product': verified,
                  'factorization_complete': factorization_complete,
                  'engine': self.algorithm, 'versions': self.versions,
                  'workerCount': self.used_workers, 'requestedWorkers': self.workers,
                  'wallSeconds': wall, 'cpuSeconds': max(cpu, 0.0),
                  'coreUtilization': max(cpu, 0.0) / wall if wall else 0.0,
                  'wall_seconds': wall, 'cpu_seconds': max(cpu, 0.0),
                  'metrics': {'wall_seconds': wall, 'cpu_seconds': max(cpu, 0.0), 'core_utilization': max(cpu, 0.0) / wall if wall else 0.0,
                              'worker_count': self.used_workers, 'base_seed': str(self.base_seed), 'resolved_seed': str(self.seed), 'attempt': self.attempt},
                  'parallelism': engine_registry()[self.algorithm]['parallelism'],
                  'resumeScope': 'Only verified factors and unresolved integers; no native internal checkpoint.',
                  **extra}
        if decision is not None:
            result['decision'] = decision
        if guarantee is not None:
            result['guarantee'] = guarantee
        return result

    def primality_result(self, decision, evidence, divisor=None, **extra):
        if decision == 'prime':
            factors, remaining = [_prime_entry(self.n, evidence=evidence)], []
        elif decision == 'probable':
            factors, remaining = [{'value': str(self.n), 'exponent': 1, 'primality': 'probable', 'evidence': evidence}], []
        elif divisor is not None:
            if not 1 < divisor < self.n or self.n % divisor:
                raise ArithmeticError('Invalid native nontrivial divisor')
            proved = int(_library().fmpz(divisor).is_prime()) == 1
            factors = [{'value': str(divisor), 'exponent': 1,
                        'primality': 'prime' if proved else 'unknown',
                        'evidence': {'method': 'FLINT fmpz.is_prime', 'proved': proved}}]
            remaining = [str(self.n // divisor)]
            extra['divisor'] = str(divisor)
        else:
            factors, remaining = [], [str(self.n)]
        return self.finish('primality', factors, remaining, decision,
                           evidence.get('guarantee'), evidence=evidence, **extra)


def _rho_child(n_text, seed, index, output):
    try:
        flint = _library()
        flint.ctx.threads = 1
        n, rng = flint.fmpz(n_text), random.Random(seed)
        operations, last = 0, time.monotonic()
        while True:
            y, c = flint.fmpz(rng.randrange(1, int(n))), flint.fmpz(rng.randrange(1, int(n)))
            size, g, product = 1, flint.fmpz(1), flint.fmpz(1)
            while g == 1:
                x = y
                for _ in range(size):
                    y = (y * y + c) % n
                    operations += 1
                offset = 0
                while offset < size and g == 1:
                    saved = y
                    for _ in range(min(128, size - offset)):
                        y = (y * y + c) % n
                        product = product * abs(x - y) % n
                        operations += 1
                    g = product.gcd(n)
                    offset += 128
                    now = time.monotonic()
                    if now - last >= 0.5:
                        output.put({'event': 'progress', 'worker': index, 'seed': str(seed), 'operations': operations})
                        last = now
                size *= 2
            if g == n:
                while True:
                    saved = (saved * saved + c) % n
                    g = abs(x - saved).gcd(n)
                    operations += 1
                    if g > 1:
                        break
            if 1 < g < n:
                output.put({'event': 'factor', 'worker': index, 'seed': str(seed), 'factor': str(g), 'operations': operations})
                return
    except BaseException as error:
        output.put({'event': 'error', 'worker': index, 'message': f'{type(error).__name__}: {error}'})


def _ecm_child(n_text, seed, index, workers, b1, curves, executable, job_dir, output):
    active = None

    def stop(signum, frame):
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        if active is not None and active.poll() is None:
            active.terminate()
            try:
                active.wait(timeout=0.5)
            except subprocess.TimeoutExpired:
                active.kill()
                active.wait()
        os._exit(128 + signum)  # Cancellation is not a Python shutdown exception.

    signal.signal(signal.SIGTERM, stop)
    try:
        ordinal, completed, last = index, 0, time.monotonic()
        n = int(n_text)
        while curves == 0 or ordinal < curves:
            sigma = 6 + (seed + ordinal * 2654435761) % (2**32 - 6)
            active = subprocess.Popen([executable, '-q', '-one', '-sigma', str(sigma), str(b1)],
                                      stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                      text=True, cwd=job_dir)
            stdout, stderr = active.communicate(n_text + '\n')
            code = active.returncode
            active = None
            completed += 1
            if code < 0 or code & 1:
                raise RuntimeError(f'GMP-ECM failed with exit {code}: {stderr[-500:]}')
            # Quiet output must be decimal factors/cofactors only. Exit codes
            # and PRP labels are never accepted as primality evidence.
            tokens = stdout.split()
            if any(not re.fullmatch(r'[0-9]+', token) for token in tokens):
                raise RuntimeError('Unexpected nondecimal GMP-ECM quiet output')
            for token in tokens:
                factor = int(token)
                if 1 < factor < n and n % factor == 0:
                    output.put({'event': 'factor', 'worker': index, 'factor': str(factor),
                                'curve': ordinal, 'sigma': str(sigma), 'b1': b1, 'curvesCompleted': completed,
                                'cliExitCode': code})
                    return
            now = time.monotonic()
            if now - last >= 0.5:
                output.put({'event': 'progress', 'worker': index, 'curvesCompleted': completed,
                            'curve': ordinal, 'sigma': str(sigma), 'b1': b1})
                last = now
            ordinal += workers
        output.put({'event': 'exhausted', 'worker': index, 'curvesCompleted': completed})
    except SystemExit:
        raise
    except BaseException as error:
        output.put({'event': 'error', 'worker': index, 'message': f'{type(error).__name__}: {error}'})
    finally:
        if active is not None and active.poll() is None:
            active.terminate()
            try:
                active.wait(timeout=0.5)
            except subprocess.TimeoutExpired:
                active.kill()
                active.wait()


def _race_factor(execution, n, split_index):
    context = mp.get_context('spawn')
    output = context.Queue()
    processes, exhausted = [], set()
    kind = execution.algorithm
    b1 = _integer(execution.spec.get('ecm_b1', 50000), 'ECM B1', 2)
    curves = _integer(execution.spec.get('ecm_curves', 0), 'ECM curves', 0)
    count = execution.workers if kind != 'ecm' or curves == 0 else min(execution.workers, curves)
    execution.used_workers = max(execution.used_workers, count)
    # Python integer RNG seeds use abs(seed); map signed user seeds into a
    # nonnegative domain so distinct workers cannot become +/- duplicates.
    seed_origin = 2 * execution.seed if execution.seed >= 0 else -2 * execution.seed - 1
    seeds = [seed_origin + split_index * 1000000007 + index * 6364136223846793005 for index in range(count)]
    assignments = ({'workerSeeds': list(map(str, seeds))} if kind == 'rho' else
                   {'firstCurveSigmas': [str(6 + (execution.seed + split_index * 1000000007 + i * 2654435761) % (2**32 - 6)) for i in range(count)], 'b1': b1, 'curves': curves})
    execution.progress(kind, force=True, candidate=str(n), activeWorkers=count, **assignments)
    try:
        for index, seed in enumerate(seeds):
            if kind == 'rho':
                target, args = _rho_child, (str(n), seed, index, output)
            else:
                directory = execution.job_dir / f'ecm-{split_index}-{index}'
                directory.mkdir(parents=True, exist_ok=True)
                target, args = _ecm_child, (str(n), execution.seed + split_index * 1000000007,
                                            index, count, b1, curves, _ecm_binary(), str(directory), output)
            process = context.Process(target=target, args=args)
            process.start()
            processes.append(process)
        while True:
            try:
                event = output.get(timeout=0.25)
            except queue.Empty:
                if processes and not any(process.is_alive() for process in processes):
                    if len(exhausted) == count:
                        return None
                    raise RuntimeError('All native factor workers exited without a result')
                execution.progress(kind, activeWorkers=sum(process.is_alive() for process in processes))
                continue
            if event['event'] == 'factor':
                factor = int(event['factor'])
                if not 1 < factor < n or n % factor:
                    raise ArithmeticError('Native factor worker returned an invalid divisor')
                execution.progress(kind, force=True, **event)
                return factor
            if event['event'] == 'error':
                raise RuntimeError(event['message'])
            if event['event'] == 'exhausted':
                exhausted.add(event['worker'])
                if len(exhausted) == count:
                    return None
            else:
                execution.progress(kind, **event)
    finally:
        for process in processes:
            if process.is_alive():
                process.terminate()
        for process in processes:
            process.join(timeout=2)
            if process.is_alive():
                process.kill()
                process.join()
        output.close()
        output.join_thread()


def _factor(execution):
    n, flint = execution.n, _library()
    if n == 0:
        raise ValueError('Zero has no finite prime factorization')
    primes, remaining = _restore(n, execution.spec, execution.progress)
    execution.checkpoint(primes, remaining, phase='restored')
    if execution.algorithm == 'ecm' and _ecm_binary() is None:
        return execution.finish('factorization', primes, remaining, unsupported=True,
                                stop_reason='GMP-ECM executable unavailable')
    split_index = 0
    while remaining:
        value = remaining.pop()
        execution.progress('prime-proof', force=True, candidate=str(value))
        if int(flint.fmpz(value).is_prime()) == 1:
            primes.append(_prime_entry(value))
            execution.checkpoint(primes, remaining, candidatePrime=str(value))
            continue
        if execution.algorithm == 'flint':
            flint.ctx.threads = execution.native_threads
            execution.used_workers = execution.native_threads
            execution.progress('flint-factor', force=True, candidate=str(value), nativeThreadLimit=execution.native_threads,
                               progressDetail='FLINT factor() has no inner progress callback.')
            raw = flint.fmpz(value).factor()
            if math.prod(int(base) ** int(power) for base, power in raw) != value:
                raise ArithmeticError('FLINT factor product mismatch')
            unresolved = []
            for base, power in raw:
                if int(base.is_prime()) == 1:
                    primes.append(_prime_entry(int(base), int(power)))
                else:
                    unresolved.append(int(base) ** int(power))
            remaining.extend(unresolved)
            execution.checkpoint(primes, remaining, phase='flint-factor-complete')
            if unresolved:
                return execution.finish('factorization', primes, remaining,
                                        stop_reason='Native factors were not all proved prime')
        else:
            if value % 2 == 0:
                divisor = 2
            else:
                divisor = _race_factor(execution, value, split_index)
                split_index += 1
            if divisor is None:
                remaining.append(value)
                execution.checkpoint(primes, remaining, phase='curve-budget-exhausted')
                return execution.finish('factorization', primes, remaining,
                                        stop_reason='Explicit ECM curve count exhausted; remaining integers are unresolved')
            remaining.extend([divisor, value // divisor])
            execution.checkpoint(primes, remaining, divisor=str(divisor), cofactor=str(value // divisor))
    return execution.finish('factorization', primes, [], guarantee='Every terminal factor has a rigorous native primality check')


_AKS = None


def _aks_initialize(n_text, r):
    global _AKS
    flint = _library()
    flint.ctx.threads = 1
    n = int(n_text)
    ring = flint.fmpz_mod_poly_ctx(n)
    x = ring.gen()
    modulus = x**r - 1
    inverse = modulus.reverse().inverse_series_trunc(modulus.length())
    _AKS = n, r, x, modulus, inverse, x**(n % r)


def _aks_congruence(a):
    n, r, x, modulus, inverse, expected_x = _AKS
    started, cpu = time.monotonic(), time.process_time()
    actual = (x + a).pow_mod(n, modulus, inverse)
    expected = expected_x + a
    coefficients = [int(actual[index]) for index in range(r)]
    failed = next((index for index, value in enumerate(coefficients) if value != int(expected[index])), None)
    return {'a': a, 'passed': failed is None, 'coefficient': failed,
            'actual': None if failed is None else str(coefficients[failed]),
            'expected': None if failed is None else str(int(expected[failed])),
            'digest': hashlib.sha256(json.dumps(coefficients, separators=(',', ':')).encode()).hexdigest(),
            'cpuSeconds': time.process_time() - cpu, 'wallSeconds': time.monotonic() - started,
            'workerPid': os.getpid()}


def _aks_batch_child(n_text, r, inputs, output):
    try:
        _aks_initialize(n_text, r)
        while True:
            a = inputs.get()
            if a is None:
                return
            output.put({'event': 'result', 'result': _aks_congruence(a)})
    except BaseException as error:
        output.put({'event': 'error', 'message': f'{type(error).__name__}: {error}'})


def _aks(execution):
    n, flint = execution.n, _library()
    if n < 2:
        return execution.primality_result('not-prime', {'method': 'AKS input definition', 'guarantee': 'exact'})
    L = (n - 1).bit_length()
    execution.progress('perfect-power', force=True, L=L)
    if flint.fmpz(n).is_perfect_power():
        for exponent in range(2, L + 1):
            low, high = 2, 1 << ((L + exponent - 1) // exponent)
            while low <= high:
                base = (low + high) // 2
                value = pow(base, exponent)
                if value == n:
                    return execution.primality_result('composite', {'method': 'AKS exact perfect power',
                        'base': str(base), 'exponent': exponent, 'guarantee': 'exact'}, divisor=base)
                if value < n:
                    low = base + 1
                else:
                    high = base - 1
                execution.progress('perfect-power', exponent=exponent)
        raise ArithmeticError('Perfect-power predicate and exact root search disagree')
    bound = L * L
    execution.progress('order', force=True, L=L, orderBound=bound)
    modular_steps = 0
    for r in itertools.count(bound + 2):
        divisor = math.gcd(n, r)
        if 1 < divisor < n:
            return execution.primality_result('composite', {'method': 'AKS gcd', 'r': r, 'guarantee': 'exact'}, divisor)
        if divisor != 1:
            continue
        residue, value = n % r, 1
        for k in range(1, bound + 1):
            value = value * residue % r
            modular_steps += 1
            if modular_steps % 4096 == 0:
                execution.progress('order', candidateR=r, operationSteps=modular_steps, orderBound=bound)
            if value == 1:
                break
        else:
            break
    execution.progress('gcd', force=True, r=r)
    for a in range(2, r + 1):
        divisor = math.gcd(n, a)
        if 1 < divisor < n:
            return execution.primality_result('composite', {'method': 'AKS gcd', 'r': r, 'guarantee': 'exact'}, divisor)
        if a % 4096 == 0:
            execution.progress('gcd', r=r, checkedThrough=a)
    if n <= r:
        return execution.primality_result('prime', {'method': 'AKS n<=r after complete gcd checks', 'L': L, 'r': r, 'guarantee': 'deterministic-aks'})
    phi = int(flint.fmpz(r).euler_phi())
    root = math.isqrt(phi)
    A = (root + (root * root < phi)) * L
    count = min(execution.workers, A)
    execution.used_workers = count
    execution.progress('polynomial', force=True, r=r, checkedA=0, targetA=A, activeWorkers=count)
    context = mp.get_context('spawn')
    inputs, output = context.Queue(maxsize=max(2, count * 2)), context.Queue()
    processes = []
    digests, checked, submitted = {}, 0, 0
    journal = execution.job_dir / 'aks-congruences.ndjson'
    try:
        for _ in range(count):
            process = context.Process(target=_aks_batch_child, args=(str(n), r, inputs, output))
            process.start()
            processes.append(process)
        for a in range(1, min(A, count * 2) + 1):
            inputs.put(a)
            submitted += 1
        with journal.open('a') as handle:
            while checked < A:
                try:
                    message = output.get(timeout=0.25)
                except queue.Empty:
                    if not any(process.is_alive() for process in processes):
                        raise RuntimeError('All AKS workers exited before complete coverage')
                    execution.progress('polynomial', r=r, checkedA=checked, targetA=A, activeWorkers=count)
                    continue
                if message['event'] == 'error':
                    raise RuntimeError(message['message'])
                result = message['result']
                checked += 1
                handle.write(json.dumps(result) + '\n')
                handle.flush()
                if not result['passed']:
                    return execution.primality_result('composite', {'method': 'AKS polynomial mismatch',
                        'L': L, 'r': r, 'phi': phi, 'A': A, 'checkedA': checked,
                        'polynomialWitness': result, 'guarantee': 'exact'})
                digests[result['a']] = result['digest']
                if submitted < A:
                    submitted += 1
                    inputs.put(submitted)
                execution.progress('polynomial', r=r, checkedA=checked, targetA=A)
    finally:
        for process in processes:
            if process.is_alive():
                process.terminate()
        for process in processes:
            process.join(timeout=2)
            if process.is_alive():
                process.kill()
                process.join()
        for pipe in (inputs, output):
            pipe.cancel_join_thread()
            pipe.close()
    if set(digests) != set(range(1, A + 1)):
        raise ArithmeticError('AKS polynomial coverage incomplete')
    digest = hashlib.sha256(''.join(f'{a}:{digests[a]}\n' for a in sorted(digests)).encode()).hexdigest()
    return execution.primality_result('prime', {'method': 'AKS full exact congruences using native FLINT',
        'L': L, 'r': r, 'phi': phi, 'A': A, 'checkedA': checked,
        'perfectPowerExcluded': True, 'orderGreaterThanBound': True,
        'allGcdChecksPassed': True, 'allRequiredCongruencesPassed': True,
        'coefficientDigest': digest, 'guarantee': 'deterministic-aks'})


def _miller_rabin(execution):
    n, flint = execution.n, _library()
    if n < 2:
        return execution.primality_result('not-prime', {'method': 'integer definition', 'guarantee': 'exact'})
    for p in (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37):
        if n == p:
            return execution.primality_result('prime', {'method': 'small prime', 'guarantee': 'exact'})
        if n % p == 0:
            return execution.primality_result('composite', {'method': 'exact small divisor', 'guarantee': 'exact'}, p)
    d, s = n - 1, 0
    while d % 2 == 0:
        d //= 2
        s += 1
    deterministic = n < 1 << 64
    rng = random.Random(execution.seed)
    bases = (2, 325, 9375, 28178, 450775, 9780504, 1795265022) if deterministic else [rng.randrange(2, n - 1) for _ in range(16)]
    completed = []
    for base in bases:
        a = base % n
        if a < 2:
            continue
        x = int(pow(flint.fmpz(a), d, flint.fmpz(n)))
        passed = x in (1, n - 1)
        if not passed:
            for _ in range(s - 1):
                x = x * x % n
                if x == n - 1:
                    passed = True
                    break
        completed.append(str(a))
        execution.progress('miller-rabin', checkedBases=len(completed), targetBases=len(bases))
        if not passed:
            return execution.primality_result('composite', {'method': 'Miller-Rabin strong witness', 'witness': str(a), 'bases': completed, 'guarantee': 'exact'})
    return execution.primality_result('prime' if deterministic else 'probable', {'method': 'Miller-Rabin', 'bases': completed,
        'deterministicRangeExclusive': str(1 << 64), 'guarantee': 'deterministic-below-2^64' if deterministic else 'seeded-probable-only'})


def _pocklington(execution):
    n, flint = execution.n, _library()
    if n < 2:
        return execution.primality_result('not-prime', {'method': 'integer definition', 'guarantee': 'exact'})
    if n == 2:
        return execution.primality_result('prime', {'method': 'small prime', 'guarantee': 'exact'})
    flint.ctx.threads = execution.native_threads
    execution.used_workers = execution.native_threads
    execution.progress('factor-n-minus-one', force=True, nativeThreadLimit=execution.native_threads)
    raw = flint.fmpz(n - 1).factor()
    factors = []
    for q, exponent in raw:
        if int(q.is_prime()) != 1:
            return execution.finish('primality', [], [str(n)], decision='inconclusive',
                                    stop_reason='A factor of n-1 was not rigorously proved prime')
        factors.append({'prime': str(q), 'exponent': int(exponent), 'proved': True})
    F = math.prod(int(item['prime']) ** item['exponent'] for item in factors)
    if F != n - 1 or F * F <= n:
        raise ArithmeticError('Pocklington factored part failed exact verification')
    execution.progress('certificate', force=True, distinctPrimeFactors=len(factors))
    for a in range(2, n):
        divisor = math.gcd(a, n)
        if 1 < divisor < n:
            return execution.primality_result('composite', {'method': 'Pocklington gcd', 'guarantee': 'exact'}, divisor)
        if divisor != 1:
            continue
        residue = int(pow(flint.fmpz(a), n - 1, flint.fmpz(n)))
        if residue != 1:
            return execution.primality_result('composite', {'method': 'Fermat witness', 'witnessType': 'fermat',
                'a': str(a), 'fermatResidue': str(residue), 'guarantee': 'exact'})
        checks = []
        for item in factors:
            q = int(item['prime'])
            residue = int(pow(flint.fmpz(a), (n - 1) // q, flint.fmpz(n)))
            divisor = math.gcd(residue - 1, n)
            if 1 < divisor < n:
                return execution.primality_result('composite', {'method': 'Pocklington gcd', 'guarantee': 'exact'}, divisor)
            if divisor != 1:
                break
            checks.append({'q': str(q), 'gcd': '1'})
        else:
            return execution.primality_result('prime', {'method': 'Pocklington full n-1 certificate',
                'primeFactors': factors, 'a': str(a), 'fermatResidue': '1',
                'checks': checks, 'factoredPart': str(F), 'guarantee': 'deterministic-pocklington'})
        execution.progress('certificate', candidateBase=str(a))
    return execution.finish('primality', [], [str(n)], decision='inconclusive',
                            stop_reason='No common Pocklington witness found')


def run_engine(spec, emit):
    if hasattr(sys, 'set_int_max_str_digits'):
        sys.set_int_max_str_digits(0)
    execution = _Execution(spec, emit)
    registry = engine_registry()
    if execution.algorithm not in registry:
        raise ValueError('Unknown native engine')
    if not registry[execution.algorithm]['available']:
        return execution.finish('factorization', [], [str(execution.n)], unsupported=True,
                                stop_reason=registry[execution.algorithm].get('reason', 'Engine unavailable'))
    if execution.algorithm == 'ecm':
        execution.versions.update(registry['ecm']['versions'])
    execution.progress('starting', force=True, versions=execution.versions, requestedWorkers=execution.workers,
                       base_seed=str(execution.base_seed), resolved_seed=str(execution.seed), attempt=execution.attempt)
    if execution.algorithm in ('flint', 'rho', 'ecm'):
        return _factor(execution)
    if execution.algorithm == 'aks':
        return _aks(execution)
    if execution.algorithm == 'primality':
        return _miller_rabin(execution)
    return _pocklington(execution)
