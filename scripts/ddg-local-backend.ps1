param([int]$Port = 8000)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ddg-python.ps1')
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
Push-Location -LiteralPath $backend
try {
    $python = Join-Path $backend '.venv\Scripts\python.exe'
    if (!(Test-Path -LiteralPath $python)) {
        & (Get-DDGPython) -m venv .venv
        if ($LASTEXITCODE) { throw 'Creating the virtual environment failed.' }
        & $python -m pip install -r requirements-dev.txt
        if ($LASTEXITCODE) { throw 'Installing Python dependencies failed.' }
    }
    & $python local_server.py --port $Port
    if ($LASTEXITCODE) { throw 'Local backend exited with an error.' }
} finally { Pop-Location }
