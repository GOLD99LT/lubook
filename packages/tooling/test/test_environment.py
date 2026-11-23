import unittest
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'packages' / 'tooling' / 'src'))
from check_environment import validate_environment


class EnvironmentContractTests(unittest.TestCase):
    def test_accepts_supported_versions(self):
        report = validate_environment(
            node_version='22.23.2',
            pnpm_version='12.11.2',
            python_version='3.11.9',
            expected_node='22.23.2',
            expected_pnpm='12.11.2',
            minimum_python=(3, 11),
        )
        self.assertEqual(report, [])

    def test_rejects_node_outside_pinned_major_minor(self):
        report = validate_environment(
            node_version='24.1.0',
            pnpm_version='12.11.2',
            python_version='3.11.9',
            expected_node='22.23.2',
            expected_pnpm='12.11.2',
            minimum_python=(3, 11),
        )
        self.assertTrue(any('Node' in item for item in report))

    def test_rejects_pnpm_mismatch(self):
        report = validate_environment(
            node_version='22.23.2',
            pnpm_version='10.0.0',
            python_version='3.11.9',
            expected_node='22.23.2',
            expected_pnpm='12.11.2',
            minimum_python=(3, 11),
        )
        self.assertTrue(any('pnpm' in item for item in report))

    def test_rejects_old_python(self):
        report = validate_environment(
            node_version='22.23.2',
            pnpm_version='12.11.2',
            python_version='3.10.9',
            expected_node='22.23.2',
            expected_pnpm='12.11.2',
            minimum_python=(3, 11),
        )
        self.assertTrue(any('Python' in item for item in report))


if __name__ == '__main__':
    unittest.main()
