param(
    [Parameter(Mandatory)][string]$Destination,
    [string]$Revision = 'HEAD',
    [switch]$IncludeCompiledFrontend
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$gitRoot = $root.Replace('\', '/')
$commit = git -c "safe.directory=$gitRoot" -C $root rev-parse --verify $Revision
if ($LASTEXITCODE -or !$commit) { throw 'Commit the verified release before archiving it.' }
$short = $commit.Substring(0, 12)
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$path = (Resolve-Path -LiteralPath $Destination).Path
$source = Join-Path $path "ddg-source-$short.zip"
git -c "safe.directory=$gitRoot" -C $root archive --format=zip --prefix=ddg/ --output=$source $commit
if ($LASTEXITCODE) { throw 'Source archive creation failed.' }
$files = @($source)
$package = Join-Path $root '.ddg-artifacts/ddg-lambda-linux-x86_64.zip'
if (Test-Path -LiteralPath $package) {
    $packageCopy = Join-Path $path "ddg-lambda-linux-x86_64-$short.zip"
    Copy-Item -LiteralPath $package -Destination $packageCopy -Force
    $files += $packageCopy
}
if ($IncludeCompiledFrontend) {
    $dist = Join-Path $root 'frontend/dist'
    if (!(Test-Path -LiteralPath (Join-Path $dist 'index.html'))) { throw 'The compiled frontend directory is missing.' }
    if (Test-Path -LiteralPath (Join-Path $dist 'runtime-config.json')) { throw 'Remove deployment-specific runtime configuration before archiving.' }
    $frontend = Join-Path $path "ddg-frontend-$short.zip"
    Compress-Archive -Path (Join-Path $dist '*') -DestinationPath $frontend -Force
    $files += $frontend
}
$lines = @("# DDG commit $commit")
foreach ($file in $files) {
    $hash = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
    $lines += "$hash  $([IO.Path]::GetFileName($file))"
}
$manifest = Join-Path $path "ddg-sha256-$short.txt"
[IO.File]::WriteAllLines($manifest, $lines, [Text.UTF8Encoding]::new($false))
Get-Item -LiteralPath ($files + $manifest) | Select-Object Name, Length
