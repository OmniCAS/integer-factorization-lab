import math
import os
import multiprocessing as mp
from pathlib import Path
import tempfile
import unittest
from unittest import mock
import time

from server import engines

from server.engines import run_engine, engine_registry


class NativeEngineTests(unittest.TestCase):
    def setUp(self):
        directory = Path(os.environ.get('INT_FAC_TEST_TMP', str(Path.cwd() / 'playground/native-engine-tests')))
        directory.mkdir(parents=True, exist_ok=True)
        self.directory = tempfile.TemporaryDirectory(prefix='engine-test-', dir=directory)
        self.events = []

    def tearDown(self):
        self.directory.cleanup()

    def run_native(self, algorithm, n, workers=1, **extra):
        result = run_engine({'algorithm': algorithm, 'n': str(n), 'workers': workers,
                             'seed': '0', 'job_dir': self.directory.name, **extra}, self.events.append)
        product = math.prod(int(item['value']) ** item['exponent'] for item in result['factors']) * math.prod(map(int, result['remaining']))
        self.assertEqual(product, int(n))
        self.assertTrue(result['verified_product'])
        self.assertGreaterEqual(result['cpu_seconds'], 0)
        self.assertGreaterEqual(result['wall_seconds'], 0)
        for event in self.events:
            if 'factors' in event or 'remaining' in event:
                self.assertIn('factors', event)
                self.assertIn('remaining', event)
                self.assertEqual(math.prod(int(x['value']) ** x['exponent'] for x in event['factors']) * math.prod(map(int, event['remaining'])), int(n))
        return result

    def test_flint_complete_and_verified_resume(self):
        result = self.run_native('flint', 9 * 7 * 11, workers=2,
                                 resume={'factors': [{'value': '3', 'exponent': 2, 'primality': 'prime'}], 'remaining': ['77']})
        self.assertEqual(result['status'], 'complete')
        self.assertEqual([(x['value'], x['exponent']) for x in result['factors']], [('3', 2), ('7', 1), ('11', 1)])
        self.assertTrue(all(x['primality'] == 'prime' for x in result['factors']))
        with self.assertRaises(ValueError):
            self.run_native('flint', 77, resume={'factors': [{'value': '5', 'exponent': 1}], 'remaining': ['11']})

    def test_rho_distinct_seeds_and_attempts(self):
        first = self.run_native('rho', 1000003 * 1000033, workers=2)
        self.assertEqual(first['status'], 'complete')
        assignment = next(event['workerSeeds'] for event in self.events if 'workerSeeds' in event)
        self.assertEqual(len(set(assignment)), 2)
        self.assertEqual(first['workerCount'], 2)
        self.events.clear()
        second = self.run_native('rho', 8051, workers=2, attempt=1)
        self.assertEqual(second['status'], 'complete')
        self.assertNotEqual(first['metrics']['resolved_seed'], second['metrics']['resolved_seed'])
        self.assertEqual(second['metrics']['attempt'], 1)

    def test_aks_finishes_actual_polynomial_branch_and_rejects_composite(self):
        prime = self.run_native('aks', 31, workers=2)
        self.assertEqual(prime['status'], 'complete')
        self.assertEqual(prime['decision'], 'prime')
        self.assertEqual(prime['evidence']['r'], 29)
        self.assertEqual(prime['evidence']['checkedA'], prime['evidence']['A'])
        self.assertEqual(prime['evidence']['A'], 30)
        self.events.clear()
        composite = self.run_native('aks', 313 * 317, workers=2)
        self.assertEqual(composite['status'], 'complete')
        self.assertEqual(composite['decision'], 'composite')
        witness = composite['evidence']['polynomialWitness']
        self.assertFalse(witness['passed'])
        self.assertNotEqual(witness['actual'], witness['expected'])
        self.assertFalse(composite['factorization_complete'])

    def test_miller_rabin_retains_probable_boundary(self):
        small = self.run_native('primality', 91214411111)
        self.assertEqual(small['decision'], 'prime')
        self.assertEqual(small['factors'][0]['primality'], 'prime')
        self.events.clear()
        large = self.run_native('primality', (1 << 127) - 1)
        self.assertEqual(large['decision'], 'probable')
        self.assertEqual(large['status'], 'partial')
        self.assertEqual(large['factors'][0]['primality'], 'probable')

    def test_pocklington_full_certificate(self):
        n = 2497142311551545653175809
        result = self.run_native('pocklington', n, workers=2)
        self.assertEqual(result['decision'], 'prime')
        evidence = result['evidence']
        self.assertEqual(math.prod(int(x['prime']) ** x['exponent'] for x in evidence['primeFactors']), n - 1)
        a = int(evidence['a'])
        self.assertEqual(pow(a, n - 1, n), 1)
        for check in evidence['checks']:
            self.assertEqual(math.gcd(pow(a, (n - 1) // int(check['q']), n) - 1, n), 1)

    @unittest.skipUnless(engine_registry()['ecm']['available'], 'GMP-ECM is unavailable')
    def test_ecm_proper_split_and_degenerate_whole_input(self):
        result = self.run_native('ecm', 1009000007063, workers=2, seed='5', ecm_b1=100, ecm_curves=2)
        self.assertEqual(result['status'], 'complete')
        self.assertEqual({x['value'] for x in result['factors']}, {'1009', '1000000007'})
        assignment = next(event['firstCurveSigmas'] for event in self.events if 'firstCurveSigmas' in event)
        self.assertEqual(len(set(assignment)), 2)
        self.events.clear()
        whole = self.run_native('ecm', 10403, seed='5', ecm_b1=100, ecm_curves=1)
        self.assertEqual(whole['status'], 'partial')
        self.assertEqual(whole['remaining'], ['10403'])
        self.assertEqual(whole['factors'], [])

    def test_full_decimal_exceeds_python_default_digit_limit(self):
        text = '1' + '0' * 5000
        result = self.run_native('primality', text)
        self.assertEqual(result['n'], text)
        self.assertEqual(result['decision'], 'composite')

    def test_callback_exception_reaps_native_factor_children(self):
        existing = {process.pid for process in mp.active_children()}

        class RequestedStop(Exception):
            pass

        def stop(event):
            if event.get('phase') == 'rho' and 'activeWorkers' in event and 'workerSeeds' not in event:
                raise RequestedStop()

        with self.assertRaises(RequestedStop):
            run_engine({'algorithm': 'rho', 'n': str(((1 << 127) - 1) * ((1 << 89) - 1)),
                        'workers': 2, 'seed': '0', 'job_dir': self.directory.name}, stop)
        self.assertEqual({process.pid for process in mp.active_children()}, existing)

    def test_discovery_precedes_proof_and_retains_actual_timings(self):
        result = self.run_native('rho', 1000003 * 1000033, workers=2)
        index = next(i for i, event in enumerate(self.events) if event.get('phase') == 'factor-discovered')
        discovery = self.events[index]
        self.assertTrue(all(item['primality'] == 'unknown' for item in discovery['factors']))
        self.assertTrue(all(item['primality_wall_seconds'] is None for item in discovery['factors']))
        self.assertGreater(discovery['discovery_wall_seconds'], 0)
        self.assertGreaterEqual(discovery['discovery_elapsed_seconds'], discovery['discovery_wall_seconds'])
        for factor in result['factors']:
            candidate = factor['value']
            proof_index = next(i for i, event in enumerate(self.events)
                               if event.get('type') == 'primality-start' and event.get('candidate') == candidate)
            self.assertGreater(proof_index, index)
            self.assertGreater(factor['primality_wall_seconds'], 0)
            self.assertEqual(factor['validation_seconds'], factor['primality_wall_seconds'])
            self.assertTrue(factor['shared_discovery_timing'])
        self.assertTrue(any(x['event'] == 'factor-discovered' for x in result['factor_history']))
        self.assertIn('primality-test', result['phase_times'])
        self.assertGreater(result['operations_used'], 0)

    def test_interrupted_unknown_checkpoint_resumes_with_different_engine(self):
        class StopAfterDiscovery(Exception):
            pass
        snapshots = []
        existing = {process.pid for process in mp.active_children()}

        def stop(event):
            if event.get('phase') == 'factor-discovered':
                snapshots.append(event)
                raise StopAfterDiscovery()

        n = 1000003 * 1000033
        with self.assertRaises(StopAfterDiscovery):
            run_engine({'algorithm': 'rho', 'n': str(n), 'workers': 2,
                        'seed': '0', 'job_dir': self.directory.name}, stop)
        self.assertEqual({process.pid for process in mp.active_children()}, existing)
        snapshot = snapshots[0]
        self.assertTrue(all(x['primality'] == 'unknown' for x in snapshot['factors']))
        result = self.run_native('flint', n, attempt=1,
                                 resume={k: snapshot[k] for k in ('factors', 'remaining', 'factor_history')},
                                 limits={'seconds': 0, 'operations': 0})
        self.assertEqual(result['status'], 'complete')
        self.assertEqual({x['value']: x['discovery_wall_seconds'] for x in result['factors']},
                         {x['value']: x['discovery_wall_seconds'] for x in snapshot['factors']})
        restored = next(x for x in self.events if x.get('phase') == 'restored')
        self.assertTrue(all(x['primality'] == 'unknown' for x in restored['factors']))

    def test_composite_discovery_is_split_and_history_survives(self):
        result = self.run_native('rho', 35 * 11, workers=2,
                                 resume={'factors': [{'value': '35', 'exponent': 1, 'primality': 'unknown',
                                                      'discovery_wall_seconds': 0.012}],
                                         'remaining': ['11'],
                                         'factor_history': [{'event': 'factor-discovered', 'value': '35',
                                                             'discovery_wall_seconds': 0.012}]})
        self.assertEqual(result['status'], 'complete')
        self.assertEqual({x['value'] for x in result['factors']}, {'5', '7', '11'})
        self.assertTrue(any(x.get('value') == '35' and x.get('primality') == 'composite'
                            for x in result['factor_history']))
        self.assertEqual(result['factor_history'][0]['discovery_wall_seconds'], 0.012)

    def test_cooperative_operation_budgets_and_explicit_unsupported(self):
        registry = engine_registry()
        for algorithm in ('flint', 'ecm', 'pocklington'):
            self.assertFalse(registry[algorithm]['operationBudgetSupported'])
            with self.assertRaisesRegex(ValueError, 'does not support an operation budget'):
                self.run_native(algorithm, 91, limits={'operations': 1})
        for algorithm, n, budget in [('rho', 1000000007 * 1000000009, 17),
                                     ('aks', 31, 10), ('primality', 91214411111, 13)]:
            self.events.clear()
            result = self.run_native(algorithm, n, workers=2, limits={'seconds': 0, 'operations': budget})
            self.assertEqual(result['status'], 'partial')
            self.assertEqual(result['termination_reason'], 'operations-budget')
            self.assertEqual(result['operations_used'], budget)
            self.assertTrue(result['operations_supported'])
            self.assertNotEqual(result.get('decision'), 'prime')
        self.events.clear()
        complete = self.run_native('rho', 8051, workers=2, limits={'seconds': 0, 'operations': 0})
        self.assertEqual(complete['status'], 'complete')

    def test_wall_budget_keeps_unknown_split_before_blocking_proof(self):
        original = time.monotonic
        state = {'expired': False}
        def now():
            return original() + (100 if state['expired'] else 0)
        def observe(event):
            self.events.append(event)
            if event.get('phase') == 'factor-discovered':
                state['expired'] = True
        with mock.patch.object(engines.time, 'monotonic', side_effect=now):
            result = run_engine({'algorithm': 'rho', 'n': str(2 * 1009), 'workers': 1,
                                 'job_dir': self.directory.name, 'limits': {'seconds': 10}}, observe)
        self.assertEqual(result['status'], 'partial')
        self.assertEqual(result['termination_reason'], 'time-budget')
        self.assertEqual(math.prod(int(x['value']) ** x['exponent'] for x in result['factors']), 2 * 1009)
        self.assertTrue(all(x['primality'] == 'unknown' for x in result['factors']))
        self.events.clear()
        resumed = self.run_native('flint', 2 * 1009, resume=result,
                                  limits={'seconds': 0, 'operations': 0})
        self.assertEqual(resumed['status'], 'complete')

    def test_proof_timer_measures_native_call_and_cache_is_explicit(self):
        execution = engines._Execution({'algorithm': 'rho', 'n': '49', 'workers': 1,
                                         'job_dir': self.directory.name}, self.events.append)
        class SlowInteger:
            def is_prime(self):
                time.sleep(0.01)
                return 1
        class SlowLibrary:
            @staticmethod
            def fmpz(value):
                return SlowInteger()
        with mock.patch.object(engines, '_library', return_value=SlowLibrary()):
            prime, first = execution.prove(7)
            self.assertTrue(prime)
            self.assertGreaterEqual(first['primality_wall_seconds'], 0.009)
            _, cached = execution.prove(7)
        self.assertTrue(cached['primality_cached'])
        self.assertIsNone(cached['primality_wall_seconds'])
        self.assertEqual(cached['cached_primality_wall_seconds'], first['primality_wall_seconds'])

    def test_flint_batch_is_not_claimed_as_internal_discovery_callback(self):
        result = self.run_native('flint', 83 * 97)
        discovered = next(x for x in self.events if x.get('phase') == 'factor-discovered')
        self.assertEqual(discovered['discovery_scope'], 'flint-batch-includes-internal-primality')
        self.assertTrue(discovered['shared_discovery_timing'])
        self.assertTrue(all(x['primality'] == 'unknown' for x in discovered['factors']))
        self.assertTrue(all(x['primality_wall_seconds'] > 0 for x in result['factors']))

    def test_polynomial_budget_reaps_children_and_duplicate_factor_uses_proof_cache(self):
        existing = {process.pid for process in mp.active_children()}
        self.run_native('aks', 31, workers=2)
        parameter_work = next(x['operations_used'] for x in self.events if x.get('phase') == 'polynomial')
        self.events.clear()
        result = self.run_native('aks', 31, workers=2,
                                 limits={'operations': parameter_work + 1, 'seconds': 0})
        self.assertEqual(result['termination_reason'], 'operations-budget')
        self.assertEqual(result['operations_used'], parameter_work + 1)
        self.assertEqual(result['decision'], 'unknown')
        self.assertEqual({process.pid for process in mp.active_children()}, existing)
        self.events.clear()
        square = self.run_native('rho', 49, workers=2)
        self.assertEqual(square['status'], 'complete')
        self.assertEqual([(x['value'], x['exponent']) for x in square['factors']], [('7', 2)])
        self.assertGreater(square['factors'][0]['primality_wall_seconds'], 0)
        proofs = [x for x in square['factor_history'] if x.get('event') == 'primality-result' and x['value'] == '7']
        self.assertEqual(len(proofs), 2)
        self.assertEqual(sum(not x['primality_cached'] for x in proofs), 1)

    def test_small_discovered_factor_is_proved_before_large_cofactor(self):
        result = self.run_native('rho', 2 * 1009)
        self.assertEqual(result['status'], 'complete')
        candidates = [x['candidate'] for x in self.events if x.get('type') == 'primality-start']
        self.assertLess(candidates.index('2'), candidates.index('1009'))

    def test_controlled_resume_preserves_prime_proof_and_untrusted_label_does_not(self):
        previous = {'value': '7', 'exponent': 2, 'primality': 'prime',
                    'primality_wall_seconds': 0.123, 'validation_seconds': 0.123,
                    'discovery_wall_seconds': 0.456,
                    'evidence': {'method': 'FLINT fmpz.is_prime', 'proved': True}}
        with mock.patch.object(engines._Execution, 'prove', side_effect=AssertionError('proof must be reused')):
            result = self.run_native('flint', 49, trusted_resume=True,
                                     resume={'factors': [previous], 'remaining': []})
        self.assertEqual(result['status'], 'complete')
        self.assertEqual(result['factors'][0]['primality_wall_seconds'], 0.123)
        self.assertEqual(result['factors'][0]['discovery_wall_seconds'], 0.456)
        self.events.clear()
        result = self.run_native('flint', 49,
                                 resume={'factors': [{'value': '49', 'exponent': 1, 'primality': 'prime'}],
                                         'remaining': []})
        self.assertEqual([(x['value'], x['exponent']) for x in result['factors']], [('7', 2)])


if __name__ == '__main__':
    unittest.main()
