import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'packages' / 'tooling' / 'src'))
from examples_registry import load_examples_registry, validate_examples_registry


class ExamplesRegistryTests(unittest.TestCase):
    def setUp(self):
        self.data = {
            'schemaVersion': 1,
            'examples': [{
                'exampleId': 'embedded/stm32f4-blinky',
                'appId': 'embedded',
                'title': 'STM32F4 bare-metal GPIO blinky',
                'rootDir': 'examples/embedded/stm32f4-blinky',
                'buildSystem': 'cmake',
                'toolchain': 'arm-none-eabi',
                'verificationLevels': ['static', 'build', 'emulation', 'hardware'],
                'artifacts': ['elf', 'map', 'bin', 'size'],
                'entryFiles': ['CMakeLists.txt', 'src/main.c', 'src/startup_stm32f407xx.s', 'linker/stm32f407.ld'],
            }]
        }

    def test_valid_registry(self):
        records = validate_examples_registry(self.data)
        self.assertEqual(records[0]['exampleId'], 'embedded/stm32f4-blinky')

    def test_duplicate_example_id_rejected(self):
        data = json.loads(json.dumps(self.data))
        data['examples'].append(data['examples'][0])
        with self.assertRaisesRegex(ValueError, 'duplicate exampleId'):
            validate_examples_registry(data)

    def test_unknown_verification_level_rejected(self):
        data = json.loads(json.dumps(self.data))
        data['examples'][0]['verificationLevels'] = ['static', 'magic']
        with self.assertRaisesRegex(ValueError, 'verificationLevels'):
            validate_examples_registry(data)

    def test_missing_entry_file_rejected_when_repo_is_checked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'examples/embedded/stm32f4-blinky').mkdir(parents=True)
            with self.assertRaisesRegex(ValueError, 'entry file'):
                validate_examples_registry(self.data, repo_root=root)

    def test_repository_registry_is_valid(self):
        registry_path = ROOT / 'examples/registry.json'
        records = load_examples_registry(registry_path, repo_root=ROOT)
        self.assertTrue(any(item['exampleId'] == 'embedded/stm32f4-blinky' for item in records))


if __name__ == '__main__':
    unittest.main()
