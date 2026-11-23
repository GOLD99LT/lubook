# -*- coding: utf-8 -*-
"""
paths_util.py — packages/tooling 共享路径和 app registry。

所有 app 的 slug、包名、内容类型和文档目录都来自 apps/registry.json。
这个模块只使用 Python 标准库，供质检、离线构建、bundle 和 CI 共用。
"""
import argparse
import json
import os
import re
import shutil

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLING_DIR = os.path.dirname(HERE)


def find_repo_root(start=None):
    """向上查找含 ARCHITECTURE.md 的目录作为仓库根。"""
    d = os.path.abspath(start or HERE)
    while True:
        if os.path.exists(os.path.join(d, 'ARCHITECTURE.md')):
            return d
        parent = os.path.dirname(d)
        if parent == d:
            return d
        d = parent


REPO_ROOT = find_repo_root()
REGISTRY_PATH = os.path.join(REPO_ROOT, 'apps', 'registry.json')
DEFAULT_SRC = os.path.join(REPO_ROOT, 'apps', 'hardware', 'docs')
DEFAULT_VENDOR = os.path.join(TOOLING_DIR, 'vendor')
DEFAULT_OUT_DIST = os.path.join(REPO_ROOT, 'dist')
_SLUG_RE = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')
_REGISTRY_KEYS = {
    'appId', 'slug', 'kind', 'packageName', 'title', 'description',
    'docsDir', 'available', 'content', 'skipGrounds', 'base', 'entryRoute',
    'commands', 'partRegistry', 'representativeRoutes', 'offlineOutput',
    'browserChecks', 'learningPolicy', 'examples', 'releaseStatus'
}
_ROUTE_RE = re.compile(r'^/(?!/)[^?#]*$')
_RELEASE_STATUSES = {'local', 'candidate', 'published'}


def pnpm_cmd():
    """返回调用 pnpm 的命令前缀列表。"""
    for name in ('pnpm', 'pnpm.cmd', 'pnpm.CMD', 'pnpm.exe'):
        p = shutil.which(name)
        if p:
            return [p]
    for name in ('corepack', 'corepack.cmd', 'corepack.exe'):
        p = shutil.which(name)
        if p:
            return [p, 'pnpm']
    return ['pnpm']


def _require_string(entry, key):
    value = entry.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError('registry entry %r field %r must be a non-empty string' % (entry, key))
    return value


def validate_registry(data, repo_root=None):
    """验证 registry 结构，并在给出 repo_root 时验证 app 文件契约。"""
    if not isinstance(data, dict) or data.get('schemaVersion') != 2:
        raise ValueError('apps/registry.json must have schemaVersion=2')
    entries = data.get('apps')
    if not isinstance(entries, list) or not entries:
        raise ValueError('apps/registry.json must contain a non-empty apps array')

    seen_app_ids = set()
    seen_slugs = set()
    seen_packages = set()
    normalized = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise ValueError('each registry entry must be an object')
        unknown = set(entry) - _REGISTRY_KEYS
        missing = _REGISTRY_KEYS - set(entry)
        if unknown:
            raise ValueError('registry entry has unknown fields: %s' % ', '.join(sorted(unknown)))
        if missing:
            raise ValueError('registry entry is missing fields: %s' % ', '.join(sorted(missing)))

        app_id = _require_string(entry, 'appId')
        slug = _require_string(entry, 'slug')
        kind = _require_string(entry, 'kind')
        package_name = _require_string(entry, 'packageName')
        docs_dir = _require_string(entry, 'docsDir')
        _require_string(entry, 'title')
        _require_string(entry, 'description')

        if app_id in seen_app_ids:
            raise ValueError('duplicate appId: %s' % app_id)
        if slug in seen_slugs:
            raise ValueError('duplicate slug: %s' % slug)
        if package_name in seen_packages:
            raise ValueError('duplicate packageName: %s' % package_name)

        if app_id != slug:
            raise ValueError('appId and slug must match: %s != %s' % (app_id, slug))
        if not _SLUG_RE.fullmatch(slug):
            raise ValueError('invalid app slug: %s' % slug)
        if kind not in ('portal', 'content'):
            raise ValueError('invalid app kind for %s: %s' % (slug, kind))
        if entry.get('base') not in ('root', 'slug'):
            raise ValueError('registry entry %s base must be root or slug' % slug)
        entry_route = _require_string(entry, 'entryRoute')
        if not _ROUTE_RE.fullmatch(entry_route) or '..' in entry_route:
            raise ValueError('registry entry %s entryRoute must be a safe absolute route' % slug)
        commands = entry.get('commands')
        if not isinstance(commands, dict) or not isinstance(commands.get('build'), str) or not commands['build'].strip():
            raise ValueError('registry entry %s commands.build must be a non-empty string' % slug)
        if not isinstance(commands.get('generate'), str) or not commands['generate'].strip():
            raise ValueError('registry entry %s commands.generate must be a non-empty string' % slug)
        parts = entry.get('partRegistry')
        if not isinstance(parts, dict) or any(not str(k).isdigit() or not isinstance(v, str) or not v.strip() for k, v in parts.items()):
            raise ValueError('registry entry %s partRegistry must map numeric keys to strings' % slug)
        routes = entry.get('representativeRoutes')
        if not isinstance(routes, list):
            raise ValueError('registry entry %s representativeRoutes must be an array' % slug)
        for route in routes:
            if not isinstance(route, dict) or not isinstance(route.get('path'), str) or not _ROUTE_RE.fullmatch(route['path']) or '..' in route['path']:
                raise ValueError('registry entry %s route path must start with / and be safe' % slug)
            if not isinstance(route.get('label'), str) or not route['label'].strip():
                raise ValueError('registry entry %s route label must be a non-empty string' % slug)
        if kind == 'content' and not routes:
            raise ValueError('content app %s must define representativeRoutes' % slug)
        offline = entry.get('offlineOutput')
        if kind == 'content' and (not isinstance(offline, str) or not offline.endswith('.html') or '/' in offline or '\\' in offline):
            raise ValueError('content app %s offlineOutput must be a file name ending in .html' % slug)
        if kind == 'portal' and offline is not None:
            raise ValueError('portal offlineOutput must be null')
        checks = entry.get('browserChecks')
        if not isinstance(checks, dict) or not isinstance(checks.get('homeSelector'), str) or not checks['homeSelector'].strip() or not isinstance(checks.get('representativeSelector'), str) or not checks['representativeSelector'].strip():
            raise ValueError('registry entry %s browserChecks must define homeSelector and representativeSelector' % slug)
        learning = entry.get('learningPolicy')
        if not isinstance(learning, dict) or not isinstance(learning.get('enabled'), bool):
            raise ValueError('registry entry %s learningPolicy.enabled must be boolean' % slug)
        if kind == 'content' and learning['enabled']:
            expected_key = 'lubook.v1.%s.learning' % slug
            if learning.get('storageKey') != expected_key:
                raise ValueError('content app %s learningPolicy.storageKey must be %s' % (slug, expected_key))
        if kind == 'portal' and learning['enabled']:
            raise ValueError('portal learningPolicy.enabled must be false')
        examples = entry.get('examples')
        if not isinstance(examples, list) or any(not isinstance(item, str) or not item.strip() or item.startswith(('/', '\\')) or '..' in item for item in examples):
            raise ValueError('registry entry %s examples must be safe relative paths' % slug)
        if entry.get('releaseStatus') not in _RELEASE_STATUSES:
            raise ValueError('registry entry %s releaseStatus is invalid' % slug)
        if package_name != '@lubook/' + slug:
            raise ValueError('packageName must match @lubook/<slug> for %s' % slug)
        expected_docs_dir = os.path.join('apps', slug, 'docs').replace(os.sep, '/')
        if docs_dir != expected_docs_dir:
            raise ValueError('docsDir must be %s for %s' % (expected_docs_dir, slug))
        for key in ('available', 'content', 'skipGrounds'):
            if not isinstance(entry[key], bool):
                raise ValueError('registry entry %s field %s must be boolean' % (slug, key))
        if (kind == 'content') != entry['content']:
            raise ValueError('kind/content mismatch for %s' % slug)
        if kind == 'portal' and slug != 'portal':
            raise ValueError('the portal entry must use slug portal')
        if kind == 'content' and slug == 'portal':
            raise ValueError('portal cannot be a content app')

        seen_app_ids.add(app_id)
        seen_slugs.add(slug)
        seen_packages.add(package_name)
        normalized.append(dict(entry))

    if not any(entry['slug'] == 'portal' for entry in normalized):
        raise ValueError('registry must contain a portal entry')

    if repo_root is not None:
        for entry in normalized:
            app_dir = os.path.join(repo_root, 'apps', entry['slug'])
            if not os.path.isdir(app_dir):
                raise ValueError('registry app directory missing: %s' % app_dir)
            package_path = os.path.join(app_dir, 'package.json')
            if not os.path.isfile(package_path):
                raise ValueError('registry package.json missing: %s' % package_path)
            try:
                with open(package_path, encoding='utf-8') as f:
                    package = json.load(f)
            except (OSError, json.JSONDecodeError) as exc:
                raise ValueError('cannot read %s: %s' % (package_path, exc)) from exc
            if package.get('name') != entry['packageName']:
                raise ValueError(
                    'package name mismatch for %s: expected %s, got %s' %
                    (entry['slug'], entry['packageName'], package.get('name'))
                )
            docs_path = os.path.join(repo_root, entry['docsDir'].replace('/', os.sep))
            if not os.path.isdir(docs_path):
                raise ValueError('registry docs directory missing: %s' % docs_path)
            if entry['content'] and not os.path.isfile(os.path.join(docs_path, 'SUMMARY.md')):
                raise ValueError('content app %s is missing SUMMARY.md' % entry['slug'])

    return normalized


def load_app_registry(path=REGISTRY_PATH, repo_root=REPO_ROOT):
    """读取并严格验证 app registry。"""
    try:
        with open(path, encoding='utf-8-sig') as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError('cannot read app registry %s: %s' % (path, exc)) from exc
    return validate_registry(data, repo_root=repo_root)


def app_build_script(record):
    return record['commands']['build']


def app_generate_script(record):
    return record['commands']['generate']


def app_base(record, vp_base='/'):
    base = vp_base or '/'
    if not base.startswith('/'):
        base = '/' + base
    if not base.endswith('/'):
        base += '/'
    return base if record['base'] == 'root' else base + record['slug'] + '/'


def list_app_records():
    """返回按 registry 顺序排列的 app 记录。"""
    return load_app_registry()


def app_record(app):
    """返回一个 app 记录，未知 slug 直接失败。"""
    for entry in list_app_records():
        if entry['slug'] == app:
            return entry
    raise ValueError('unknown app slug: %s' % app)


def list_apps():
    """返回 registry 中的 app slug 列表。"""
    return [entry['slug'] for entry in list_app_records()]


def app_src(app):
    """分册内容源目录：apps/<app>/docs。"""
    return os.path.join(REPO_ROOT, 'apps', app, 'docs')


def app_dist(app):
    """分册 VitePress 构建产物目录：apps/<app>/docs/.vitepress/dist。"""
    return os.path.join(REPO_ROOT, 'apps', app, 'docs', '.vitepress', 'dist')


def add_common_args(parser=None, out_default=None):
    """给 ArgumentParser 追加 --app/--src/--out/--vendor 四个通用参数。"""
    p = parser or argparse.ArgumentParser()
    p.add_argument('--app', default='hardware', help='应用 slug（默认 hardware）')
    p.add_argument('--src', default=None,
                   help='内容源目录（默认 apps/<app>/docs）')
    p.add_argument('--out', default=out_default,
                   help='输出目录/文件（默认见各脚本）')
    p.add_argument('--vendor', default=DEFAULT_VENDOR,
                   help='vendor 资源目录（默认 packages/tooling/vendor）')
    return p


def resolve_src(args):
    """统一口径：--src 显式优先，否则 apps/<app>/docs。"""
    if getattr(args, 'src', None):
        return os.path.abspath(args.src)
    return app_src(getattr(args, 'app', 'hardware'))
