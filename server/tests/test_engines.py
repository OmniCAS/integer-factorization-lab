import math
import os
import multiprocessing as mp
from pathlib import Path
import tempfile
import unittest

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


if __name__ == '__main__':
    unittest.main()
