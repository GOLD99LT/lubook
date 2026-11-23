import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / 'packages' / 'tooling' / 'src' / 'sync_summary.py'


class SyncSummaryTests(unittest.TestCase):
    def test_check_mode_does_not_modify_tracked_summary(self):
        path = ROOT / 'apps' / 'embedded' / 'docs' / 'SUMMARY.md'
        before = path.read_bytes()
        result = subprocess.run(
            [sys.executable, str(SCRIPT), '--app', 'embedded', '--check'],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(path.read_bytes(), before)


if __name__ == '__main__':
    unittest.main()
