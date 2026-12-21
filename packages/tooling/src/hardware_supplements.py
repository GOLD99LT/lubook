"""Render-only chapter additions for the hardware pilot (ADR-0022)."""
from base64 import b64encode
import json
from pathlib import Path
import re

RC_CHAPTER = 'basics/capacitor-rc.md'
RC_ANCHOR = 'rc-lab'
RC_LAB_MOUNT = '<div class="rc-lab" data-rc-lab></div>'
ASSET_MARKERS = {
    '<!-- RC_WIRING -->': 'rc-wiring.svg',
    '<!-- RC_NETLIST -->': 'rc-low-pass.cir',
}


def insert_fragments(source, placements, chapter):
    lines = source.split('\n')
    insertions = {}
    for position, anchor, fragment in placements:
        matches = [index for index, line in enumerate(lines) if line == anchor]
        if len(matches) != 1:
            raise ValueError(f'{chapter}: {position} {anchor!r} matched {len(matches)} lines, expected 1')
        index = matches[0] + (position == 'after')
        if index in insertions:
            raise ValueError(f'{chapter}: conflicting placements at line {index + 1}')
        insertions[index] = fragment.strip()
    for index, fragment in sorted(insertions.items(), reverse=True):
        leading = [''] if index and lines[index - 1].strip() else []
        trailing = [''] if index < len(lines) and lines[index].strip() else []
        lines[index:index] = [*leading, fragment, *trailing]
    return '\n'.join(lines)


def data_uri(path, mime):
    return f'data:{mime};base64,{b64encode(path.read_bytes()).decode("ascii")}'


def load_hardware_supplements(docs, directory):
    """Validate all placement targets, then expand the trusted Markdown fragments."""
    rows = json.loads((directory / 'placements.json').read_text(encoding='utf-8'))
    if not isinstance(rows, list) or not rows:
        raise ValueError('hardware placements must be a non-empty list')
    grouped = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError('hardware placement must be an object')
        position = 'before' if 'before' in row else 'after'
        chapter, anchor, name = (row.get(key) for key in ('chapter', position, 'fragment'))
        if (set(row) != {'chapter', position, 'fragment'}
                or not isinstance(chapter, str) or not re.fullmatch(r'(?:[a-z0-9-]+/)+[a-z0-9-]+\.md', chapter)
                or not isinstance(name, str) or not re.fullmatch(r'[a-z0-9-]+\.md', name)
                or not isinstance(anchor, str) or not anchor.strip() or '\n' in anchor or '\r' in anchor):
            raise ValueError(f'invalid hardware placement: {row!r}')
        fragment = (directory / name).read_text(encoding='utf-8').strip()
        if not fragment:
            raise ValueError(f'empty hardware supplement: {name}')
        grouped.setdefault(chapter, []).append((position, anchor, fragment))

    if RC_CHAPTER not in grouped:
        raise ValueError(f'hardware placements must include {RC_CHAPTER}')

    wiring = data_uri(directory / ASSET_MARKERS['<!-- RC_WIRING -->'], 'image/svg+xml')
    netlist = data_uri(directory / ASSET_MARKERS['<!-- RC_NETLIST -->'], 'text/plain')
    html_by_marker = {
        '<!-- RC_WIRING -->': (
            '<figure class="rc-wiring"><img width="720" height="400" '
            'alt="方波经串联电阻到输出节点，电容与可选负载接到公共地，CH1 测输入，CH2 测输出" '
            f'src="{wiring}"></figure>'
        ),
        '<!-- RC_NETLIST -->': (
            f'<p><a class="rc-download" download="rc-low-pass.cir" href="{netlist}">'
            '下载 SPICE 网表（.cir）</a></p>'
        ),
    }

    merged = {}
    for chapter, placements in grouped.items():
        original = (docs / chapter).read_text(encoding='utf-8')
        source = insert_fragments(original, placements, chapter)
        if chapter == RC_CHAPTER:
            if source.count(RC_LAB_MOUNT) != 1:
                raise ValueError(f'{chapter}: expected exactly one {RC_LAB_MOUNT}')
            for marker, markup in html_by_marker.items():
                if source.count(marker) != 1:
                    raise ValueError(f'{chapter}: expected exactly one {marker}')
                source = source.replace(marker, markup)
        merged[chapter] = source
    return merged
