#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Create release metadata for a Lubook deployment bundle.

The release file is generated inside the ignored bundle directory and records
which source revision, content manifests and build environment produced it.
"""
from __future__ import annotations

import hashlib
import json
import os
import platform
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

RELEASE_FILENAME = "release.json"
MARKER_FILENAME = ".lubook-bundle"


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _sha256_tree(root: Path, excluded: Iterable[str] = ()) -> str:
    excluded_set = set(excluded)
    digest = hashlib.sha256()
    for path in sorted(p for p in root.rglob("*") if p.is_file()):
        relative = path.relative_to(root).as_posix()
        if relative in excluded_set:
            continue
        digest.update(relative.encode("utf-8"))
        digest.update(b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()


def _git_sha(repo_root: Path) -> str:
    explicit = os.environ.get("GITHUB_SHA") or os.environ.get("LUBOOK_GIT_SHA")
    if explicit:
        return explicit
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=repo_root, text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def _tool_version(command: list[str], fallback: str) -> str:
    try:
        output = subprocess.check_output(command, text=True, stderr=subprocess.STDOUT)
        return output.strip().splitlines()[0]
    except (OSError, subprocess.CalledProcessError, IndexError):
        return fallback


def _manifest_info(repo_root: Path, app: str) -> dict:
    candidates = [
        repo_root / ".generated" / f"{app}-content-manifest.json",
        repo_root / ".generated" / f"{app}-content-manifest.ts.json",
    ]
    for path in candidates:
        if path.is_file():
            data = json.loads(path.read_text(encoding="utf-8"))
            return {
                "contentRevision": data.get("revision"),
                "manifestSha256": _sha256_file(path),
                "docCount": data.get("docCount", len(data.get("docs", []))),
            }
    return {}


def _routes_info(repo_root: Path, app: str) -> dict:
    path = repo_root / "tests" / f"{app}.routes.snapshot.json"
    if not path.is_file():
        return {}
    return {"routesSha256": _sha256_file(path), "routesFile": path.name}


def build_release_metadata(
    repo_root: str | Path,
    bundle_dir: str | Path,
    apps: Iterable[str],
    base: str,
    release_id: str | None = None,
    built_at: str | None = None,
) -> dict:
    repo = Path(repo_root).resolve()
    bundle = Path(bundle_dir).resolve()
    git_sha = _git_sha(repo)
    release_id = release_id or os.environ.get("LUBOOK_RELEASE_ID") or git_sha
    built_at = built_at or os.environ.get("LUBOOK_BUILT_AT") or datetime.now(timezone.utc).isoformat()

    app_info = {}
    for app in apps:
        info = {"appId": app}
        info.update(_manifest_info(repo, app))
        info.update(_routes_info(repo, app))
        offline = repo / "dist" / f"{app}.html"
        if offline.is_file():
            info["offlineSha256"] = _sha256_file(offline)
        app_info[app] = info

    metadata = {
        "schemaVersion": 1,
        "releaseId": release_id,
        "gitSha": git_sha,
        "builtAt": built_at,
        "base": base,
        "platform": platform.platform(),
        "python": platform.python_version(),
        "node": _tool_version(["node", "--version"], "unavailable"),
        "pnpm": _tool_version((["pnpm.cmd", "--version"] if os.name == "nt" else ["pnpm", "--version"]), "unavailable"),
        "apps": app_info,
    }
    metadata["artifactSha256"] = _sha256_tree(bundle, excluded=[RELEASE_FILENAME])
    return metadata


def write_release_metadata(**kwargs) -> Path:
    bundle = Path(kwargs["bundle_dir"]).resolve()
    bundle.mkdir(parents=True, exist_ok=True)
    metadata = build_release_metadata(**kwargs)
    path = bundle / RELEASE_FILENAME
    path.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path


def load_release_metadata(path: str | Path) -> dict:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("schemaVersion") != 1:
        raise ValueError("release.json schemaVersion must be 1")
    for key in ("releaseId", "gitSha", "builtAt", "base", "artifactSha256", "apps"):
        if not data.get(key):
            raise ValueError(f"release.json missing {key}")
    if not isinstance(data["apps"], dict) or not data["apps"]:
        raise ValueError("release.json apps must be a non-empty object")
    return data


def verify_release_metadata(path: str | Path) -> dict:
    release_path = Path(path).resolve()
    data = load_release_metadata(release_path)
    actual = _sha256_tree(release_path.parent, excluded=[RELEASE_FILENAME])
    if actual != data["artifactSha256"]:
        raise ValueError(
            f"release artifact hash mismatch: expected {data['artifactSha256']}, got {actual}"
        )
    return data


def main() -> int:
    import argparse
    parser = argparse.ArgumentParser(description="Create or verify Lubook release metadata")
    parser.add_argument("--verify", metavar="RELEASE_JSON", help="verify release.json and its bundle hash")
    args = parser.parse_args()
    if args.verify:
        data = verify_release_metadata(args.verify)
        print(json.dumps(data, ensure_ascii=False, indent=2))
        return 0
    parser.error("pass --verify RELEASE_JSON")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
