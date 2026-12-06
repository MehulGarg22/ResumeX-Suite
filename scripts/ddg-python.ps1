function Get-DDGPython {
    if ($env:DDG_PYTHON) { return $env:DDG_PYTHON }
    $installed = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python313\python.exe'
    if (Test-Path -LiteralPath $installed) { return $installed }
    $command = Get-Command python.exe -ErrorAction SilentlyContinue
    if ($command -and $command.Source -notlike '*\Microsoft\WindowsApps\*') { return $command.Source }
    throw 'Set DDG_PYTHON to the installed Python 3.13 interpreter.'
}
