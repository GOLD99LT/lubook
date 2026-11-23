from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / "packages" / "tooling" / "src" / "build_single_html.py"
MANIFEST = ROOT / ".generated" / "embedded-content-manifest.json"


class OfflineRouteParityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("build_single_html", SCRIPT)
        cls.builder = importlib.util.module_from_spec(spec)
        assert spec.loader is not None
        spec.loader.exec_module(cls.builder)

    def test_embedded_route_references_manifest_chapters(self):
        route = self.builder.load_learning_route("embedded")
        self.assertIsNotNone(route)
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        chapter_ids = {entry["id"] for entry in manifest["docs"]}
        route_ids = {
            chapter_id
            for node in route["nodes"]
            for chapter_id in node["chapterIds"]
        }
        self.assertTrue(route_ids)
        self.assertTrue(route_ids <= chapter_ids)

    def test_offline_html_embeds_the_same_route_contract(self):
        route = self.builder.load_learning_route("embedded")
        with tempfile.TemporaryDirectory() as temp_dir:
            result = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT),
                    "--app",
                    "embedded",
                    "--manifest",
                    str(MANIFEST),
                    "--out",
                    temp_dir,
                ],
                cwd=ROOT,
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            html = (Path(temp_dir) / "embedded.html").read_text(encoding="utf-8")
            self.assertIn('window.LEARNING_ROUTE=', html)
            self.assertIn(route["routeId"], html)
            self.assertIn(route["nodes"][0]["tasks"][0]["id"], html)
            self.assertIn('readingStatus', html)
            self.assertIn('tasks', html)
            self.assertIn('renderLearningRoute()', html)


if __name__ == "__main__":
    unittest.main()
