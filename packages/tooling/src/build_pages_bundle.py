#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_pages_bundle.py — 多 app 合并部署目录（ADR-0006 / NAMING）。

按 VP_BASE 构建门户 + 各内容分册，并把它们组装成一个整体可部署目录：
  门户 portal 的 dist → bundle 根（base = VP_BASE）
  内容分册 <slug> 的 dist → bundle/<slug>/（base = VP_BASE + '<slug>/'）
部署取值：
  GitHub Pages  VP_BASE=/lubook/  → 门户 /lubook/、分册 /lubook/<slug>/
  Cloudflare    VP_BASE=/         → 门户 /、分册 /<slug>/

用法：
  python packages/tooling/src/build_pages_bundle.py --vp-base /lubook/
  python packages/tooling/src/build_pages_bundle.py --vp-base / --include-offline
  python packages/tooling/src/build_pages_bundle.py --skip-build --out site
零第三方依赖（Python 标准库）。
"""
import os, sys, shutil, subprocess, argparse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from paths_util import REPO_ROOT, list_app_records, app_dist, pnpm_cmd, app_build_script
from release import write_release_metadata


def normalize_base(vp):
    b = (vp or '/').strip()
    if not b.startswith('/'):
        b = '/' + b
    if not b.endswith('/'):
        b = b + '/'
    return b


# ---- 输出目录安全边界（F15）----------------------------------------------
# bundle 组装前会递归删除 --out，历史上没有任何校验：`--out apps` 会先删掉
# 140 章正文与 411 张 SVG，再报“缺少 dist”。这里在动手之前拒绝一切危险目标。
BUNDLE_MARKER = '.lubook-bundle'
PROTECTED_TOP = {
    'apps', 'packages', 'templates', 'docs', 'tests', 'reviews',
    '.github', '.git', 'node_modules', 'sources', 'dist',
}


def guard_out(out, force=False):
    """校验 --out，危险目标直接退出（不删任何东西）。返回规整后的绝对路径。

    相对路径一律按仓库根解析（不按当前工作目录），避免在别的目录执行时
    把 bundle 写到意想不到的位置。
    """
    root = os.path.abspath(REPO_ROOT)
    if not os.path.isabs(out):
        out = os.path.join(root, out)
    out = os.path.abspath(out)
    rel = os.path.relpath(out, root)

    if rel == '.':
        sys.exit('[bundle] 拒绝：--out 不能是仓库根（会删掉整个项目）')

    if rel == '..' or rel.startswith('..' + os.sep):
        if not force:
            sys.exit('[bundle] 拒绝：--out 落在仓库外（%s）；确需如此请加 --force-out' % out)
        if os.path.exists(out):
            sys.exit('[bundle] 拒绝：--out 是仓库外已存在的目录，不会删除：%s' % out)
        return out

    top = rel.split(os.sep)[0]
    if top in PROTECTED_TOP:
        sys.exit('[bundle] 拒绝：--out 指向受保护目录 %r（源码/内容/依赖），不会删除' % top)

    if os.path.exists(out):
        if not os.path.isdir(out):
            sys.exit('[bundle] 拒绝：--out 已存在且不是目录：%s' % out)
        has_marker = os.path.exists(os.path.join(out, BUNDLE_MARKER))
        if os.listdir(out) and not has_marker and not force:
            sys.exit(
                '[bundle] 拒绝：%s 非空且不是之前生成的 bundle（缺少 %s）。\n'
                '         确认要覆盖请加 --force-out' % (out, BUNDLE_MARKER)
            )
    return out


def find_pnpm():
    """返回调用 pnpm 的命令前缀列表（兼容只有 corepack 的机器）。"""
    return pnpm_cmd()


def run_build(pnpm, record, env):
    app = record['slug']
    print('--- 构建 app=%s（VP_BASE=%s）---' % (app, env['VP_BASE']))
    p = subprocess.run(pnpm + ['--filter', record['packageName'], 'docs:build'], cwd=REPO_ROOT, env=env)
    return p.returncode


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--vp-base', default=None,
                    help='部署根 base（默认读 VP_BASE 环境变量，再默认 /）')
    ap.add_argument('--out', default=os.path.join(REPO_ROOT, '.bundle'),
                    help='整体部署目录输出路径（默认 .bundle）')
    ap.add_argument('--apps', default=None,
                    help='逗号分隔的 app 列表（默认遍历 apps/*，portal 优先）')
    ap.add_argument('--skip-build', action='store_true',
                    help='跳过构建，仅从现有 dist 组装')
    ap.add_argument('--force-out', action='store_true',
                    help='允许覆盖非空、非 bundle 标记的输出目录（危险，默认拒绝）')
    ap.add_argument('--include-offline', action='store_true',
                    help='同时把 dist/<app>.html 离线单文件拷进 bundle')
    args = ap.parse_args()

    vp_raw = args.vp_base if args.vp_base is not None else os.environ.get('VP_BASE', '/')
    vp = normalize_base(vp_raw)
    out = guard_out(args.out or os.path.join(REPO_ROOT, '.bundle'), args.force_out)

    if args.apps:
        requested = [a.strip() for a in args.apps.split(',') if a.strip()]
        records_by_slug = {record['slug']: record for record in list_app_records()}
        unknown = [app for app in requested if app not in records_by_slug]
        if unknown:
            sys.exit('[bundle] 未知 app：%s' % ', '.join(unknown))
        records = [records_by_slug[app] for app in requested]
    else:
        records = list_app_records()
    if any(record['slug'] == 'portal' for record in records):
        portal = [record for record in records if record['slug'] == 'portal']
        others = [record for record in records if record['slug'] != 'portal']
        records = portal + others
    apps = [record['slug'] for record in records]

    env = dict(os.environ)
    env['VP_BASE'] = vp
    env['PYTHONUTF8'] = '1'

    pnpm = find_pnpm()

    # 1) 构建（base 在构建期烘焙）
    if not args.skip_build:
        for record in records:
            app = record['slug']
            rc = run_build(pnpm, record, env)
            if rc != 0:
                print('app=%s 构建失败（exit %d）' % (app, rc))
                sys.exit(rc)

    # 2) 组装：先校验全部 dist 齐备，再删除旧目录（避免“删完才发现缺 dist”）
    missing = [app for app in apps if not os.path.isdir(app_dist(app))]
    if missing:
        for app in missing:
            print('缺少 dist: %s（先构建，或去掉 --skip-build）' % app_dist(app))
        sys.exit(1)

    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, BUNDLE_MARKER), 'w', encoding='utf-8') as f:
        f.write('generated by build_pages_bundle.py; safe to replace\n')

    placed = []
    for app in apps:
        src = app_dist(app)
        dst = out if app == 'portal' else os.path.join(out, app)
        os.makedirs(dst, exist_ok=True)
        shutil.copytree(src, dst, dirs_exist_ok=True)
        placed.append((app, '/' if app == 'portal' else '/' + app + '/'))

    # 3) 离线单文件（可选）
    if args.include_offline:
        for record in records:
            output = record['offlineOutput']
            if not output:
                continue
            offline = os.path.join(REPO_ROOT, 'dist', output)
            if os.path.isfile(offline):
                shutil.copy2(offline, os.path.join(out, output))

    release_path = write_release_metadata(
        repo_root=REPO_ROOT,
        bundle_dir=out,
        apps=apps,
        base=vp,
    )

    # 4) 报告
    print('\n=== bundle 已组装：%s（VP_BASE=%s）===' % (out, vp))
    for app, path in placed:
        print('  %-10s -> %s' % (app, path))
    if args.include_offline:
        print('  （已含离线单文件 dist/<app>.html）')
    print('  release   -> %s' % release_path)


if __name__ == '__main__':
    main()
