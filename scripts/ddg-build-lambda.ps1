param([string]$Python)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'ddg-python.ps1')
if (!$Python) { $Python = Get-DDGPython }
& $Python (Join-Path $PSScriptRoot 'ddg-package-lambda.py')
if ($LASTEXITCODE) { throw 'DDG Linux layer and function packaging failed.' }
