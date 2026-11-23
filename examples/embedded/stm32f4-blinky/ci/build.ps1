$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$buildDir = Join-Path $root 'build'
$required = @('arm-none-eabi-gcc', 'arm-none-eabi-objcopy', 'arm-none-eabi-size', 'cmake')
$missing = @($required | Where-Object { -not (Get-Command $_ -ErrorAction SilentlyContinue) })
if ($missing.Count -gt 0) {
    Write-Output "Toolchain unavailable. Static verification only. Missing: $($missing -join ', ')"
    python (Join-Path $root 'ci/static_check.py')
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    exit 0
}
cmake -S $root -B $buildDir -G Ninja -DCMAKE_BUILD_TYPE=Debug
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
cmake --build $buildDir
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Output "Build complete. Artifacts are in $buildDir"
