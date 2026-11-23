"""Environment contract checks for reproducible local and CI verification."""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

_VERSION_RE = re.compile(r"^(\d+)\.(\d+)\.(\d+)")


def _parse(value: str, label: str) -> tuple[int, int, int]:
    match = _VERSION_RE.match(value.strip().lstrip('v'))
    if not match:
        raise ValueError(f"{label} version is not semver: {value}")
    return tuple(int(part) for part in match.groups())


def validate_environment(*, node_version: str, pnpm_version: str, python_version: str,
                         expected_node: str, expected_pnpm: str,
                         minimum_python: tuple[int, int] = (3, 11)) -> list[str]:
    errors: list[str] = []
    try:
        node = _parse(node_version, 'Node')
        expected = _parse(expected_node, 'expected Node')
        if node[:2] != expected[:2]:
            errors.append(f"Node {node_version} 不符合固定版本系列 {expected_node}")
    except ValueError as exc:
        errors.append(str(exc))
    try:
        pnpm = _parse(pnpm_version, 'pnpm')
        expected = _parse(expected_pnpm, 'expected pnpm')
        if pnpm != expected:
            errors.append(f"pnpm {pnpm_version} 不符合固定版本 {expected_pnpm}")
    except ValueError as exc:
        errors.append(str(exc))
    try:
        python = _parse(python_version, 'Python')
        if python[:2] < minimum_python:
            errors.append(f"Python {python_version} 低于最低版本 {minimum_python[0]}.{minimum_python[1]}")
    except ValueError as exc:
        errors.append(str(exc))
    return errors


def _command_version(command: list[str]) -> str:
    completed = subprocess.run(command, capture_output=True, text=True, check=False)
    output = (completed.stdout or completed.stderr).strip().splitlines()
    if completed.returncode != 0 or not output:
        raise RuntimeError(f"无法读取版本：{' '.join(command)}")
    return output[0].removeprefix('Python ').strip()


def load_expected(root: Path) -> tuple[str, str]:
    node = (root / '.node-version').read_text(encoding='utf-8').strip()
    package = json.loads((root / 'package.json').read_text(encoding='utf-8'))
    manager = package.get('packageManager', '')
    if not manager.startswith('pnpm@'):
        raise ValueError('package.json 缺少固定的 pnpm packageManager')
    return node, manager.split('@', 1)[1]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', default='.')
    parser.add_argument('--strict', action='store_true')
    args = parser.parse_args(argv)
    root = Path(args.root).resolve()
    expected_node, expected_pnpm = load_expected(root)
    actual = {
        'node': _command_version(['node', '--version']),
        'pnpm': _command_version((['corepack.cmd', 'pnpm', '--version'] if os.name == 'nt' else ['corepack', 'pnpm', '--version'])),
        'python': _command_version([sys.executable, '--version']),
    }
    errors = validate_environment(
        node_version=actual['node'], pnpm_version=actual['pnpm'], python_version=actual['python'],
        expected_node=expected_node, expected_pnpm=expected_pnpm,
    )
    print(f"environment node={actual['node']} pnpm={actual['pnpm']} python={actual['python']}")
    if errors:
        for error in errors:
            print(f"environment warning: {error}")
        return 1 if args.strict else 0
    print('environment contract passed')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
