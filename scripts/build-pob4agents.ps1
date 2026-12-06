# 从 vendored pob4agents-main/poe1/cli 构建 pob.exe -> resources/pob（不修改 pob4agents-main；不提交引擎二进制/未授权数据；需联网/uv/pyinstaller）。
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$cli = Join-Path $root 'pob4agents-main\poe1\cli'
$out = Join-Path $root 'resources\pob'
if (-not (Test-Path $cli)) { throw "pob4agents-main not found: $cli" }
New-Item -ItemType Directory -Force -Path $out | Out-Null
uv sync --project $cli --extra dev
uv run --project $cli pyinstaller --noconfirm --clean (Join-Path $cli 'packaging\pob.spec')
$dist = Join-Path $root 'dist\pob'
if (Test-Path $dist) { Copy-Item -Recurse -Force (Join-Path $dist '*') $out }
Copy-Item -Force (Join-Path $cli 'LICENSE') (Join-Path $out 'LICENSE') -ErrorAction SilentlyContinue
Copy-Item -Force (Join-Path $cli 'NOTICES.md') (Join-Path $out 'NOTICES.md') -ErrorAction SilentlyContinue
Write-Host "done -> resources\pob (pob.exe 不提交仓库; electron-builder extraResources)"
