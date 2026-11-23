import json
import tempfile
import unittest
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'packages' / 'tooling' / 'src'))
from release import build_release_metadata, verify_release_metadata, write_release_metadata


class ReleaseMetadataTests(unittest.TestCase):
    def make_tree(self):
        root = Path(tempfile.mkdtemp())
        (root / '.generated').mkdir()
        (root / 'tests').mkdir()
        (root / 'dist').mkdir()
        (root / '.generated' / 'embedded-content-manifest.json').write_text(
            json.dumps({'appId': 'embedded', 'revision': 'sha256-demo', 'docs': [{'id': 'a.md'}]}),
            encoding='utf-8',
        )
        (root / 'tests' / 'embedded.routes.snapshot.json').write_text('["/"]\n', encoding='utf-8')
        (root / 'dist' / 'embedded.html').write_text('<html>embedded</html>\n', encoding='utf-8')
        bundle = root / '.bundle'
        bundle.mkdir()
        (bundle / '.lubook-bundle').write_text('marker\n', encoding='utf-8')
        (bundle / 'index.html').write_text('<html>bundle</html>\n', encoding='utf-8')
        return root, bundle

    def test_metadata_records_revision_routes_and_artifact_hash(self):
        root, bundle = self.make_tree()
        path = write_release_metadata(
            repo_root=root,
            bundle_dir=bundle,
            apps=['embedded'],
            base='/',
            release_id='test-release',
            built_at='2026-11-24T00:00:00+00:00',
        )
        data = json.loads(path.read_text(encoding='utf-8'))
        self.assertEqual(data['releaseId'], 'test-release')
        self.assertEqual(data['apps']['embedded']['contentRevision'], 'sha256-demo')
        self.assertIn('routesSha256', data['apps']['embedded'])
        self.assertTrue(data['artifactSha256'])
        self.assertEqual(verify_release_metadata(path)['releaseId'], 'test-release')

    def test_tampered_bundle_is_rejected(self):
        root, bundle = self.make_tree()
        path = write_release_metadata(repo_root=root, bundle_dir=bundle, apps=['embedded'], base='/')
        (bundle / 'index.html').write_text('tampered\n', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'artifact hash mismatch'):
            verify_release_metadata(path)

    def test_missing_required_field_is_rejected(self):
        root, bundle = self.make_tree()
        path = bundle / 'release.json'
        path.write_text(json.dumps({'schemaVersion': 1}), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'missing releaseId'):
            verify_release_metadata(path)


if __name__ == '__main__':
    unittest.main()
