"""Native arithmetic engines executed only inside an isolated job process.

There are no default wall/operation/size limits. Explicit cooperative limits
are supported where meaningful; the manager also interrupts blocking native C
calls by wall budget and owns CPU affinity, process groups, and storage.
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
                        'operationBudgetSupported': name in ('rho', 'aks', 'primality'),
                        'operations_supported': name in ('rho', 'aks', 'primality'),
                        'operation_unit': {'rho': 'Completed polynomial recurrence evaluations across all workers',
                                           'aks': 'Started parameter/root/gcd checks and complete polynomial congruence requests',
                                           'primality': 'Started trial checks, modular powers and modular squarings'}.get(name),
                        'resume': 'Exact-product factors, including unproved discoveries, and unresolved integers; native internal state is not checkpointed.'}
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
            previous = result[key]
            previous['exponent'] += entry['exponent']
            # A pending copy remains visibly pending until its proof/cache event.
            if previous['primality'] != entry['primality']:
                previous['primality'] = 'unknown'
            previous.setdefault('discoveries', []).extend(entry.get('discoveries', []))
            if previous.get('primality_wall_seconds') is None and entry.get('primality_wall_seconds') is not None:
                for field in ('primality_wall_seconds', 'validation_seconds', 'primality_cached',
                              'primality_elapsed_seconds', 'evidence'):
                    if field in entry:
                        previous[field] = entry[field]
        else:
            result[key] = dict(entry)
            if 'discoveries' in entry:
                result[key]['discoveries'] = [dict(item) for item in entry['discoveries']]
    return sorted(result.values(), key=lambda item: int(item['value']))


def _restore(n, spec, progress):
    resume = spec.get('resume') or {}
    factors = resume.get('factors', spec.get('factors'))
    remaining = resume.get('remaining', spec.get('remaining'))
    if factors is None and remaining is None:
        return [], [n] if n > 1 else []
    if factors is None or remaining is None or not isinstance(factors, list) or not isinstance(remaining, list):
        raise ValueError('Resume requires both factors and remaining lists')
    restored, work, total = [], [], 1
    for entry in factors:
        value = _integer(entry.get('value'), 'resume factor', 2)
        exponent = _integer(entry.get('exponent'), 'resume exponent', 1)
        if value > n or exponent > n.bit_length() or (value.bit_length() - 1) * exponent > n.bit_length():
            raise ValueError('Resume factor cannot divide the original input')
        total *= value ** exponent
        if total > n or n % total:
            raise ValueError('Resume factors do not divide the original input')
        # Only the manager/worker may attest that a persisted prime proof was
        # already independently checked. A caller's arbitrary prime label is
        # not such an attestation. Never prove an unknown before its checkpoint.
        copy = dict(entry, value=str(value), exponent=exponent)
        if not (spec.get('trusted_resume') is True and entry.get('primality') == 'prime'):
            copy['previous_primality'] = entry.get('primality', 'unknown')
            copy['primality'] = 'unknown'
        restored.append(copy)
    for value in remaining:
        number = _integer(value, 'resume remaining', 1)
        total *= number
        if total > n or n % total:
            raise ValueError('Resume remaining integers do not divide the original input')
        if number > 1:
            work.append(number)
    if total != n:
        raise ValueError('Resume product does not equal the original input')
    return restored, work


class _LimitReached(Exception):
    def __init__(self, reason):
        self.reason = reason
        super().__init__(reason)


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
        limits = spec.get('limits') or {}
        if not isinstance(limits, dict):
            raise ValueError('limits must be an object')
        seconds = limits.get('seconds', 0)
        if isinstance(seconds, bool) or not isinstance(seconds, (int, float)) or not math.isfinite(seconds) or seconds < 0:
            raise ValueError('limits.seconds must be a nonnegative finite number')
        operations = limits.get('operations', 0)
        if isinstance(operations, bool) or not isinstance(operations, int) or operations < 0:
            raise ValueError('limits.operations must be a nonnegative integer')
        self.limits = {'seconds': seconds, 'operations': operations}
        self.operations_supported = self.algorithm in ('rho', 'aks', 'primality')
        if operations and not self.operations_supported:
            raise ValueError(f'{self.algorithm} does not support an operation budget; use limits.seconds')
        self.operations_used = 0
        self.phase, self.phase_started, self.phase_times = None, self.started, {}
        self.latest_factors, self.latest_remaining = [], [str(self.n)]
        self.factor_history = [dict(item) for item in (spec.get('resume') or {}).get('factor_history', [])]
        self.proof_cache = {}
        self.cpu_started = time.process_time()
        usage = resource.getrusage(resource.RUSAGE_CHILDREN)
        self.child_cpu_started = usage.ru_utime + usage.ru_stime
        flint = _library()
        flint.ctx.threads = 1
        self.versions = {'pythonFlint': flint.__version__, 'flint': flint.__FLINT_VERSION__, 'python': sys.version.split()[0]}
        self.used_workers = 1

    def check_wall(self):
        if self.limits['seconds'] and time.monotonic() - self.started >= self.limits['seconds']:
            raise _LimitReached('time-budget')

    def tick(self, amount=1):
        self.check_wall()
        limit = self.limits['operations']
        if limit and self.operations_used + amount > limit:
            raise _LimitReached('operations-budget')
        self.operations_used += amount

    def _phase(self, phase):
        now = time.monotonic()
        changed = self.phase != phase
        if changed:
            if self.phase is not None:
                self.phase_times[self.phase] = self.phase_times.get(self.phase, 0.0) + now - self.phase_started
            self.phase, self.phase_started = phase, now
        return now, changed

    def timing(self, now=None):
        now = time.monotonic() if now is None else now
        phases = dict(self.phase_times)
        if self.phase is not None:
            phases[self.phase] = phases.get(self.phase, 0.0) + now - self.phase_started
        return {'wall_seconds': now - self.started, 'wallSeconds': now - self.started,
                'phase_times': phases, 'limits': self.limits, 'attempt': self.attempt,
                'operations_supported': self.operations_supported,
                'operations_used': self.operations_used if self.operations_supported else None}

    def progress(self, phase, force=False, **data):
        now, changed = self._phase(phase)
        if not force and not changed and now - self.last_progress < 0.25:
            return
        self.last_progress = now
        self.emit({'type': 'progress', 'phase': phase, 'engine': self.algorithm,
                   **self.timing(now), **data})

    def checkpoint(self, factors, remaining, phase='factor', **data):
        factors = _consolidate(factors)
        remaining = [str(value) for value in remaining if int(value) > 1]
        if _product(factors, remaining) != self.n:
            raise ArithmeticError('Internal factor checkpoint failed exact product verification')
        self.latest_factors = [dict(item) for item in factors]
        self.latest_remaining = remaining[:]
        self._phase(phase)
        self.emit({'type': 'checkpoint', 'phase': phase, 'engine': self.algorithm,
                   'factors': factors, 'remaining': remaining, 'verified_product': True,
                   'factor_history': [dict(item) for item in self.factor_history],
                   **self.timing(), **data})

    def prove(self, value, record=None):
        self.check_wall()
        self._phase('primality-test')
        cached = value in self.proof_cache
        self.emit({'type': 'primality-start', 'phase': 'primality-test',
                   'engine': self.algorithm, 'candidate': str(value),
                   'primality_cached': cached, **self.timing()})
        started = time.monotonic()
        if cached:
            prime, original_duration = self.proof_cache[value]
            duration = None
        else:
            prime = int(_library().fmpz(value).is_prime()) == 1
            duration = time.monotonic() - started
            original_duration = duration
            self.proof_cache[value] = prime, duration
        timing = {'primality_attempt': self.attempt, 'primality_wall_seconds': duration, 'validation_seconds': duration,
                  'primality_cached': cached,
                  'primality_elapsed_seconds': time.monotonic() - self.started}
        if cached:
            timing['cached_primality_wall_seconds'] = original_duration
        history = {'event': 'primality-result', 'value': str(value),
                   'attempt': self.attempt, 'observed_at_unix_seconds': time.time(),
                   'primality': 'prime' if prime else 'composite', **timing}
        self.factor_history.append(history)
        if record is not None:
            record.update(timing, primality='prime' if prime else 'composite',
                          evidence={'method': 'FLINT fmpz.is_prime', 'proved': prime})
        return prime, timing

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
                              'worker_count': self.used_workers, 'base_seed': str(self.base_seed), 'resolved_seed': str(self.seed), 'attempt': self.attempt,
                              'operations_supported': self.operations_supported,
                              'operations_used': self.operations_used if self.operations_supported else None},
                  'parallelism': engine_registry()[self.algorithm]['parallelism'],
                  'resumeScope': 'Exact-product discoveries and unresolved integers; no native internal checkpoint.',
                  'factor_history': self.factor_history, **self.timing(),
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
            factors = [{'value': str(divisor), 'exponent': 1, 'primality': 'unknown',
                        'evidence': {'method': 'exact divisibility', 'proved': False}}]
            remaining = [str(self.n // divisor)]
            extra['divisor'] = str(divisor)
        else:
            factors, remaining = [], [str(self.n)]
        return self.finish('primality', factors, remaining, decision,
                           evidence.get('guarantee'), evidence=evidence, **extra)


def _rho_child(n_text, seed, index, output, quota, counters, deadline):
    operations = 0
    try:
        flint = _library()
        flint.ctx.threads = 1
        n, rng = flint.fmpz(n_text), random.Random(seed)
        last = time.monotonic()

        def step(value, constant):
            nonlocal operations
            if quota is not None and operations >= quota:
                raise _LimitReached('operations-budget')
            if operations % 64 == 0 and deadline and time.monotonic() >= deadline:
                raise _LimitReached('time-budget')
            value = (value * value + constant) % n
            operations += 1
            counters[index * 16] = operations
            return value

        while True:
            y, c = flint.fmpz(rng.randrange(1, int(n))), flint.fmpz(rng.randrange(1, int(n)))
            size, g, product = 1, flint.fmpz(1), flint.fmpz(1)
            while g == 1:
                x = y
                for _ in range(size):
                    y = step(y, c)
                offset = 0
                while offset < size and g == 1:
                    saved = y
                    for _ in range(min(128, size - offset)):
                        y = step(y, c)
                        product = product * abs(x - y) % n
                    g = product.gcd(n)
                    offset += 128
                    now = time.monotonic()
                    if now - last >= 0.5:
                        output.put({'event': 'progress', 'worker': index, 'seed': str(seed), 'operations': operations})
                        last = now
                size *= 2
            if g == n:
                while True:
                    saved = step(saved, c)
                    g = abs(x - saved).gcd(n)
                    if g > 1:
                        break
            if 1 < g < n:
                output.put({'event': 'factor', 'worker': index, 'seed': str(seed), 'factor': str(g), 'operations': operations})
                return
    except _LimitReached as error:
        output.put({'event': 'exhausted', 'worker': index, 'operations': operations, 'termination_reason': error.reason})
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
    base_operations = execution.operations_used
    available = execution.limits['operations'] - base_operations if execution.limits['operations'] else None
    if kind == 'rho' and available is not None:
        if available <= 0:
            raise _LimitReached('operations-budget')
        count = min(count, available)
    quotas = [None if available is None else available // count + (i < available % count) for i in range(count)]
    # Independent single-writer slots provide exact completed work counts without
    # serializing every recurrence through an interprocess lock.
    counters = context.RawArray('Q', count * 16)  # Separate cache lines for independent writers.
    deadline = execution.started + execution.limits['seconds'] if execution.limits['seconds'] else None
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
                target, args = _rho_child, (str(n), seed, index, output, quotas[index], counters, deadline)
            else:
                directory = execution.job_dir / f'ecm-{split_index}-{index}'
                directory.mkdir(parents=True, exist_ok=True)
                target, args = _ecm_child, (str(n), execution.seed + split_index * 1000000007,
                                            index, count, b1, curves, _ecm_binary(), str(directory), output)
            process = context.Process(target=target, args=args)
            process.start()
            processes.append(process)
        while True:
            if kind == 'rho':
                execution.operations_used = base_operations + sum(counters[::16])
            execution.check_wall()
            try:
                event = output.get(timeout=0.1)
            except queue.Empty:
                if processes and not any(process.is_alive() for process in processes):
                    if len(exhausted) == count:
                        if kind == 'rho':
                            raise _LimitReached('operations-budget')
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
                if event.get('termination_reason') == 'time-budget':
                    raise _LimitReached('time-budget')
                if len(exhausted) == count:
                    if kind == 'rho':
                        raise _LimitReached('operations-budget')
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
        if kind == 'rho':
            execution.operations_used = base_operations + sum(counters[::16])
        output.close()
        output.join_thread()


def _factor(execution):
    n, flint = execution.n, _library()
    if n == 0:
        raise ValueError('Zero has no finite prime factorization')
    factors, remaining = _restore(n, execution.spec, execution.progress)
    execution.checkpoint(factors, remaining, phase='restored')
    if execution.algorithm == 'ecm' and _ecm_binary() is None:
        return execution.finish('factorization', factors, remaining, unsupported=True,
                                stop_reason='GMP-ECM executable unavailable')
    # The current partition always includes every candidate, even while it is
    # being proved or split. A stopped proof cannot erase a discovered divisor.
    tasks = []
    for item in factors:
        if item['primality'] == 'prime':
            execution.proof_cache[int(item['value'])] = True, item.get('primality_wall_seconds')
        else:
            tasks.append((int(item['value']), item, False))
    tasks += [(value, None, False) for value in remaining]
    split_index = 0
    while tasks:
        execution.check_wall()
        # A large cofactor must not delay proof/display of the small divisor
        # already found. Use the smallest pending candidate across all splits.
        tasks.sort(key=lambda task: task[0], reverse=True)
        value, record, batch_terminal = tasks.pop()
        prime, timing = execution.prove(value, record)
        if prime:
            if record is None:
                remaining.remove(value)
                record = _prime_entry(value)
                record.update(timing, discovery_wall_seconds=None,
                              discovery_elapsed_seconds=None, discovery_scope='input-or-resumed-remainder')
                factors.append(record)
            execution.checkpoint(factors, remaining, phase='factor-primality-result',
                                 candidate=str(value), candidate_primality='prime', **timing)
            continue
        execution.checkpoint(factors, remaining, phase='factor-primality-result',
                             candidate=str(value), candidate_primality='composite', **timing)
        execution.check_wall()
        if batch_terminal:
            return execution.finish('factorization', factors, remaining,
                                    stop_reason='A returned native candidate was composite; its exact partition is retained')
        started = time.monotonic()
        if execution.algorithm == 'flint':
            flint.ctx.threads = execution.native_threads
            execution.used_workers = execution.native_threads
            execution.progress('flint-factor', force=True, candidate=str(value), nativeThreadLimit=execution.native_threads,
                               progressDetail='FLINT factor() has no inner discovery callback; this duration includes its internal tests.')
            raw = [(int(base), int(power)) for base, power in flint.fmpz(value).factor()]
            if math.prod(base ** power for base, power in raw) != value:
                raise ArithmeticError('FLINT factor product mismatch')
            scope = 'flint-batch-includes-internal-primality'
        else:
            execution.progress('factor-search', force=True, candidate=str(value))
            divisor = 2 if value % 2 == 0 else _race_factor(execution, value, split_index)
            split_index += 1
            if divisor is None:
                execution.checkpoint(factors, remaining, phase='curve-budget-exhausted')
                return execution.finish('factorization', factors, remaining,
                                        stop_reason='Explicit ECM curve count exhausted; remaining integers are unresolved')
            raw = [(divisor, 1), (value // divisor, 1)]
            scope = 'split-search-and-derived-cofactor'
        duration = time.monotonic() - started
        elapsed = time.monotonic() - execution.started
        exponent = record['exponent'] if record is not None else 1
        if record is None:
            remaining.remove(value)
        else:
            factors.remove(record)
        event_id = f'{execution.attempt}:{split_index}:{len(execution.factor_history)}'
        for base, power in raw:
            item = {'value': str(base), 'exponent': power * exponent, 'primality': 'unknown',
                    'discovery_wall_seconds': duration, 'discovery_elapsed_seconds': elapsed,
                    'discovery_scope': scope, 'discovery_event_id': event_id,
                    'discovery_attempt': execution.attempt,
                    'shared_discovery_timing': len(raw) > 1,
                    'primality_wall_seconds': None, 'validation_seconds': None,
                    'primality_cached': False}
            item['discoveries'] = [{'event_id': event_id, 'source': str(value),
                                    'wall_seconds': duration, 'elapsed_seconds': elapsed, 'attempt': execution.attempt,
                                    'scope': scope, 'shared': len(raw) > 1}]
            factors.append(item)
            execution.factor_history.append({'event': 'factor-discovered', 'attempt': execution.attempt,
                                             'observed_at_unix_seconds': time.time(), **item})
            tasks.append((base, item, execution.algorithm == 'flint'))
        # This event is deliberately before check_wall()/is_prime(): external
        # interruption while the next native proof runs can resume this split.
        execution.checkpoint(factors, remaining, phase='factor-discovered',
                             source=str(value), discovered=[str(base) for base, _ in raw],
                             discovery_wall_seconds=duration, discovery_elapsed_seconds=elapsed,
                             discovery_scope=scope, shared_discovery_timing=len(raw) > 1)
    return execution.finish('factorization', factors, remaining,
                            guarantee='Every terminal factor has a rigorous native primality check')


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
    execution.tick()
    if flint.fmpz(n).is_perfect_power():
        for exponent in range(2, L + 1):
            low, high = 2, 1 << ((L + exponent - 1) // exponent)
            while low <= high:
                execution.tick()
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
        execution.tick()
        divisor = math.gcd(n, r)
        if 1 < divisor < n:
            return execution.primality_result('composite', {'method': 'AKS gcd', 'r': r, 'guarantee': 'exact'}, divisor)
        if divisor != 1:
            continue
        residue, value = n % r, 1
        for k in range(1, bound + 1):
            execution.tick()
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
        execution.tick()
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
            execution.tick()
            inputs.put(a)
            submitted += 1
        with journal.open('a') as handle:
            while checked < A:
                execution.check_wall()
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
                    execution.tick()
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
        execution.tick()
        if n == p:
            return execution.primality_result('prime', {'method': 'small prime', 'guarantee': 'exact'})
        if n % p == 0:
            return execution.primality_result('composite', {'method': 'exact small divisor', 'guarantee': 'exact'}, p)
    d, s = n - 1, 0
    while d % 2 == 0:
        execution.tick()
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
        execution.tick()
        x = int(pow(flint.fmpz(a), d, flint.fmpz(n)))
        passed = x in (1, n - 1)
        if not passed:
            for _ in range(s - 1):
                execution.tick()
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
    execution.check_wall()
    raw = flint.fmpz(n - 1).factor()
    factors = []
    for q, exponent in raw:
        execution.check_wall()
        if int(q.is_prime()) != 1:
            return execution.finish('primality', [], [str(n)], decision='inconclusive',
                                    stop_reason='A factor of n-1 was not rigorously proved prime')
        factors.append({'prime': str(q), 'exponent': int(exponent), 'proved': True})
    F = math.prod(int(item['prime']) ** item['exponent'] for item in factors)
    if F != n - 1 or F * F <= n:
        raise ArithmeticError('Pocklington factored part failed exact verification')
    execution.progress('certificate', force=True, distinctPrimeFactors=len(factors))
    for a in range(2, n):
        execution.check_wall()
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
            execution.check_wall()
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
    try:
        execution.check_wall()
        if execution.algorithm in ('flint', 'rho', 'ecm'):
            return _factor(execution)
        if execution.algorithm == 'aks':
            return _aks(execution)
        if execution.algorithm == 'primality':
            return _miller_rabin(execution)
        return _pocklington(execution)
    except _LimitReached as error:
        kind = 'factorization' if execution.algorithm in ('flint', 'rho', 'ecm') else 'primality'
        result = execution.finish(kind, execution.latest_factors, execution.latest_remaining,
                                  decision=None if kind == 'factorization' else 'unknown',
                                  termination_reason=error.reason, stop_reason=error.reason)
        result['status'] = 'partial'
        return result
