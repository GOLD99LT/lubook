"""Strict registry for reproducible engineering examples."""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

SCHEMA_VERSION = 1
LEVELS = {"static", "build", "emulation", "hardware"}
ARTIFACTS = {"elf", "map", "bin", "size", "log", "report"}
_BUILD_SYSTEMS = {"cmake", "make", "cargo", "qemu"}
_ID_RE = re.compile(r"^[a-z0-9][a-z0-9._/-]+$")


def validate_examples_registry(data: Any, repo_root: Path | None = None) -> list[dict[str, Any]]:
    if not isinstance(data, dict) or data.get("schemaVersion") != SCHEMA_VERSION:
        raise ValueError(f"schemaVersion must be {SCHEMA_VERSION}")
    examples = data.get("examples")
    if not isinstance(examples, list) or not examples:
        raise ValueError("examples must be a non-empty array")
    seen: set[str] = set()
    normalized: list[dict[str, Any]] = []
    for index, item in enumerate(examples):
        if not isinstance(item, dict):
            raise ValueError(f"examples[{index}] must be an object")
        example_id = item.get("exampleId")
        if not isinstance(example_id, str) or not _ID_RE.fullmatch(example_id):
            raise ValueError(f"examples[{index}].exampleId is invalid")
        if example_id in seen:
            raise ValueError(f"duplicate exampleId: {example_id}")
        seen.add(example_id)
        app_id = item.get("appId")
        if not isinstance(app_id, str) or not app_id.strip():
            raise ValueError(f"examples[{index}].appId must be non-empty")
        root_dir = item.get("rootDir")
        if not isinstance(root_dir, str) or not root_dir.startswith("examples/") or ".." in root_dir.split("/"):
            raise ValueError(f"examples[{index}].rootDir must stay under examples/")
        build_system = item.get("buildSystem")
        if build_system not in _BUILD_SYSTEMS:
            raise ValueError(f"examples[{index}].buildSystem is invalid")
        levels = item.get("verificationLevels")
        if not isinstance(levels, list) or not levels or any(level not in LEVELS for level in levels):
            raise ValueError(f"examples[{index}].verificationLevels is invalid")
        artifacts = item.get("artifacts")
        if not isinstance(artifacts, list) or not artifacts or any(artifact not in ARTIFACTS for artifact in artifacts):
            raise ValueError(f"examples[{index}].artifacts is invalid")
        entry_files = item.get("entryFiles")
        if not isinstance(entry_files, list) or not entry_files or any(not isinstance(path, str) or not path or path.startswith("/") or ".." in path.split("/") or "\\" in path for path in entry_files):
            raise ValueError(f"examples[{index}].entryFiles must be relative forward-slash paths")
        normalized.append(dict(item))
        if repo_root is not None:
            example_root = repo_root / root_dir
            if not example_root.is_dir():
                raise ValueError(f"example root directory missing: {example_root}")
            for entry in entry_files:
                if not (example_root / entry).is_file():
                    raise ValueError(f"entry file missing: {example_root / entry}")
    return normalized


def load_examples_registry(path: Path | str, repo_root: Path | None = None) -> list[dict[str, Any]]:
    registry_path = Path(path)
    try:
        data = json.loads(registry_path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError(f"cannot read examples registry {registry_path}: {exc}") from exc
    return validate_examples_registry(data, repo_root=repo_root)
