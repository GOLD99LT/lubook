import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'packages' / 'tooling' / 'src'))
from paths_util import load_app_registry, validate_registry


class AppRegistryTests(unittest.TestCase):
    def setUp(self):
        self.data = {
            'schemaVersion': 2,
            'apps': [
                {
                    'appId': 'portal',
                    'slug': 'portal',
                    'kind': 'portal',
                    'packageName': '@lubook/portal',
                    'title': '路书',
                    'description': '门户',
                    'docsDir': 'apps/portal/docs',
                    'available': True,
                    'content': False,
                    'skipGrounds': True,
                    'base': 'root',
                    'entryRoute': '/',
                    'commands': {'build': 'build:portal', 'generate': 'gen:public'},
                    'partRegistry': {},
                    'representativeRoutes': [],
                    'offlineOutput': None,
                    'browserChecks': {'homeSelector': '.portal-home', 'representativeSelector': 'h1'},
                    'learningPolicy': {'enabled': False},
                    'examples': [],
                    'releaseStatus': 'local',
                },
                {
                    'appId': 'demo',
                    'slug': 'demo',
                    'kind': 'content',
                    'packageName': '@lubook/demo',
                    'title': 'Demo',
                    'description': '内容',
                    'docsDir': 'apps/demo/docs',
                    'available': True,
                    'content': True,
                    'skipGrounds': True,
                    'base': 'slug',
                    'entryRoute': '/basics/intro',
                    'commands': {'build': 'build:demo', 'generate': 'gen'},
                    'partRegistry': {'1': '第一篇'},
                    'representativeRoutes': [
                        {'path': '/basics/intro', 'label': 'intro'}
                    ],
                    'offlineOutput': 'demo.html',
                    'browserChecks': {'homeSelector': 'h1', 'representativeSelector': 'h1'},
                    'learningPolicy': {'enabled': True, 'storageKey': 'lubook.v1.demo.learning'},
                    'examples': [],
                    'releaseStatus': 'local',
                },
            ],
        }

    def make_repo(self):
        root = Path(tempfile.mkdtemp())
        for entry in self.data['apps']:
            app_dir = root / 'apps' / entry['slug']
            docs_dir = root / entry['docsDir']
            docs_dir.mkdir(parents=True)
            (app_dir / 'package.json').write_text(
                json.dumps({'name': entry['packageName']}), encoding='utf-8'
            )
            if entry['content']:
                (docs_dir / 'SUMMARY.md').write_text('# Demo\n', encoding='utf-8')
        return root


    def test_contract_fields_are_normalized(self):
        root = self.make_repo()
        entries = validate_registry(self.data, repo_root=str(root))
        demo = next(entry for entry in entries if entry['slug'] == 'demo')
        self.assertEqual(demo['commands']['build'], 'build:demo')
        self.assertEqual(demo['representativeRoutes'][0]['path'], '/basics/intro')
        self.assertEqual(demo['offlineOutput'], 'demo.html')

    def test_missing_contract_field_is_rejected(self):
        data = copy.deepcopy(self.data)
        del data['apps'][1]['representativeRoutes']
        with self.assertRaisesRegex(ValueError, 'missing fields.*representativeRoutes'):
            validate_registry(data)

    def test_invalid_route_is_rejected(self):
        data = copy.deepcopy(self.data)
        data['apps'][1]['representativeRoutes'][0]['path'] = '../escape'
        with self.assertRaisesRegex(ValueError, 'route.*must start with /'):
            validate_registry(data)

    def test_content_app_requires_offline_output_and_learning_storage(self):
        data = copy.deepcopy(self.data)
        data['apps'][1]['offlineOutput'] = None
        data['apps'][1]['learningPolicy'] = {'enabled': True}
        with self.assertRaisesRegex(ValueError, 'offlineOutput'):
            validate_registry(data)

    def test_portal_cannot_expose_content_contract(self):
        data = copy.deepcopy(self.data)
        data['apps'][0]['learningPolicy'] = {'enabled': True, 'storageKey': 'bad'}
        with self.assertRaisesRegex(ValueError, 'portal learningPolicy'):
            validate_registry(data)

    def test_repository_registry_is_valid(self):
        entries = load_app_registry()
        self.assertEqual([entry['slug'] for entry in entries],
                         ['portal', 'hardware', 'embedded', 'embedded-linux'])
        self.assertTrue(all(entry['packageName'] == '@lubook/' + entry['slug']
                            for entry in entries))

    def test_valid_registry_checks_filesystem_contract(self):
        root = self.make_repo()
        entries = validate_registry(self.data, repo_root=str(root))
        self.assertEqual(len(entries), 2)

    def test_duplicate_slug_is_rejected(self):
        data = copy.deepcopy(self.data)
        data['apps'][1]['slug'] = 'portal'
        with self.assertRaisesRegex(ValueError, 'duplicate slug'):
            validate_registry(data)

    def test_missing_app_directory_is_rejected(self):
        root = self.make_repo()
        missing = root / 'apps' / 'demo'
        for path in sorted(missing.rglob('*'), reverse=True):
            if path.is_file():
                path.unlink()
            else:
                path.rmdir()
        missing.rmdir()
        with self.assertRaisesRegex(ValueError, 'app directory missing'):
            validate_registry(self.data, repo_root=str(root))

    def test_missing_package_json_is_rejected(self):
        root = self.make_repo()
        (root / 'apps' / 'demo' / 'package.json').unlink()
        with self.assertRaisesRegex(ValueError, 'package.json missing'):
            validate_registry(self.data, repo_root=str(root))

    def test_missing_summary_is_rejected(self):
        root = self.make_repo()
        (root / 'apps' / 'demo' / 'docs' / 'SUMMARY.md').unlink()
        with self.assertRaisesRegex(ValueError, 'missing SUMMARY.md'):
            validate_registry(self.data, repo_root=str(root))


if __name__ == '__main__':
    unittest.main()
