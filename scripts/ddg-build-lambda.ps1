param([string]$Python)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ddg-python.ps1')
if (!$Python) { $Python = Get-DDGPython }
$root = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$output = Join-Path $root '.ddg-artifacts'
$target = Join-Path $output 'lambda'
$staging = Join-Path $output ('lambda-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $staging | Out-Null
try {
    & $Python -m pip --disable-pip-version-check --cache-dir (Join-Path $output 'pip-cache') install `
        --platform manylinux_2_34_x86_64 --platform manylinux_2_28_x86_64 --platform manylinux2014_x86_64 `
        --implementation cp --python-version 3.13 --abi cp313 --only-binary=:all: --no-compile `
        --target $staging -r (Join-Path $root 'backend/requirements.txt')
    if ($LASTEXITCODE) { throw 'Installing compatible Linux wheels failed.' }
    New-Item -ItemType Directory -Force -Path (Join-Path $staging 'ddg') | Out-Null
    Get-ChildItem -LiteralPath (Join-Path $root 'backend/ddg') -Filter '*.py' -File | Copy-Item -Destination (Join-Path $staging 'ddg')
    if (!(Get-ChildItem -LiteralPath $staging -Recurse -Filter '*.so' -File) -or (Get-ChildItem -LiteralPath $staging -Recurse -Filter '*.pyd' -File)) {
        throw 'Expected Linux shared libraries and no Windows extension modules.'
    }
    $archive = Join-Path $output 'ddg-lambda-linux-x86_64.zip'
    & $Python (Join-Path $PSScriptRoot 'ddg-zip-tree.py') $staging ($archive + '.partial')
    if ($LASTEXITCODE) { throw 'Creating Lambda ZIP failed.' }
    if (Test-Path -LiteralPath $target) {
        $confirmed = (Resolve-Path -LiteralPath $target).Path
        if ($confirmed -ne $target -or (Get-Item -LiteralPath $target).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected Lambda staging path.' }
        Remove-Item -LiteralPath $confirmed -Recurse -Force
    }
    Move-Item -LiteralPath $staging -Destination $target
    Move-Item -LiteralPath ($archive + '.partial') -Destination $archive -Force
    Get-FileHash -LiteralPath $archive -Algorithm SHA256
} finally {
    if (Test-Path -LiteralPath $staging) {
        $confirmed = (Resolve-Path -LiteralPath $staging).Path
        if ($confirmed -eq $staging -and !(Get-Item -LiteralPath $staging).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) {
            Remove-Item -LiteralPath $confirmed -Recurse -Force
        }
    }
}
