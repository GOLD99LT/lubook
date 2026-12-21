import json
import sys
import tempfile
import unittest

from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'src'))
from hardware_supplements import insert_fragments, load_hardware_supplements


class HardwareSupplementTest(unittest.TestCase):
    def test_placements_preserve_source_order_and_frontmatter(self):
        source = '---\ntitle: 原文\n---\n\n# 章\n\n正文\n\n## 末节\n'
        actual = insert_fragments(source, [
            ('before', '## 末节', '补充练习'),
            ('after', '# 章', '章首提示'),
        ], 'chapter.md')
        self.assertEqual(actual, source.replace('# 章\n', '# 章\n\n章首提示\n')
                         .replace('## 末节\n', '补充练习\n\n## 末节\n'))

    def test_stale_and_ambiguous_anchors_fail_the_build(self):
        for source, count in [('## 新标题\n', 0), ('## 旧标题\n## 旧标题\n', 2)]:
            with self.subTest(count=count), self.assertRaisesRegex(ValueError, f'chapter\\.md.*{count}'):
                insert_fragments(source, [('after', '## 旧标题', '提示')], 'chapter.md')


class HardwarePilotLoaderTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        self.docs = root / 'docs'
        (self.docs / 'basics').mkdir(parents=True)
        self.supplements = root / 'supplements'
        self.supplements.mkdir()
        for filename in ('capacitor-rc.md', 'diode.md'):
            (self.docs / 'basics' / filename).write_text('# Chapter\n', encoding='utf-8')
        (self.supplements / 'rc-wiring.svg').write_text('<svg/>', encoding='utf-8')
        (self.supplements / 'rc-low-pass.cir').write_text('* Example\n.end\n', encoding='utf-8')

    def write_placement(self, chapter, mounts):
        placement = {'chapter': chapter, 'after': '# Chapter', 'fragment': 'rc-lab.md'}
        (self.supplements / 'placements.json').write_text(json.dumps([placement]), encoding='utf-8')
        marker = '<div class="rc-lab" data-rc-lab></div>'
        fragment = '\n\n'.join(['<!-- RC_WIRING -->', '<!-- RC_NETLIST -->'] + [marker] * mounts)
        (self.supplements / 'rc-lab.md').write_text(fragment, encoding='utf-8')

    def test_rc_chapter_must_have_a_placement(self):
        self.write_placement('basics/diode.md', mounts=1)
        with self.assertRaisesRegex(ValueError, r'basics/capacitor-rc\.md'):
            load_hardware_supplements(self.docs, self.supplements)

    def test_rc_chapter_requires_exactly_one_mount(self):
        for mounts in (0, 2):
            with self.subTest(mounts=mounts), self.assertRaisesRegex(ValueError, r'data-rc-lab'):
                self.write_placement('basics/capacitor-rc.md', mounts=mounts)
                load_hardware_supplements(self.docs, self.supplements)
