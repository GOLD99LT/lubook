#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="$ROOT/build"
missing=()
for tool in arm-none-eabi-gcc arm-none-eabi-objcopy arm-none-eabi-size cmake; do command -v "$tool" >/dev/null 2>&1 || missing+=("$tool"); done
if ((${#missing[@]} > 0)); then
  printf 'Toolchain unavailable. Static verification only. Missing: %s\n' "${missing[*]}"
  python3 "$ROOT/ci/static_check.py"
  exit 0
fi
cmake -S "$ROOT" -B "$BUILD_DIR" -G Ninja -DCMAKE_BUILD_TYPE=Debug
cmake --build "$BUILD_DIR"
printf 'Build complete. Artifacts are in %s\n' "$BUILD_DIR"
