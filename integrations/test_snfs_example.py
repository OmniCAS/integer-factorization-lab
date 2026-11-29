from pathlib import Path
import unittest

from .snfs_example import build_command, special_polynomial


class SpecialPolynomialTests(unittest.TestCase):
    def test_special_polynomial_resultant_and_common_root(self):
        n, root, text = special_polynomial()
        self.assertEqual(n, 2 ** 101 - 1)
        self.assertEqual(2 * root ** 5 - 1, n)
        self.assertEqual((2 * pow(root, 5, n) - 1) % n, 0)
        self.assertIn("c5: 2", text)
        self.assertIn("c0: -1", text)

    def test_command_imports_special_polynomial_and_local_client(self):
        command = build_command(Path("/prefix"), Path("/work"), Path("/special.poly"))
        self.assertEqual(command[1], "-p")
        self.assertIn("tasks.polyselect.admax=0", command)
        self.assertIn("tasks.polyselect.import=/special.poly", command)
        self.assertIn("server.address=127.0.0.1", command)
        self.assertIn("slaves.hostnames=localhost", command)
        self.assertNotIn("tasks.polyselect.degree=3", command)


if __name__ == "__main__":
    unittest.main()
