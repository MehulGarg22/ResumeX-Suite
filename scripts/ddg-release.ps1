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
$dirty = git -c "safe.directory=$gitRoot" -C $root status --porcelain
if ($dirty) { throw 'Commit the tested source and lockfiles before creating a release.' }
$short = $commit.Substring(0, 12)
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$path = (Resolve-Path -LiteralPath $Destination).Path
$source = Join-Path $path "ddg-source-$short.zip"
git -c "safe.directory=$gitRoot" -C $root archive --format=zip --prefix=ddg/ --output=$source $commit
if ($LASTEXITCODE) { throw 'Source archive creation failed.' }
$files = @($source)
$artifacts = Get-ChildItem -LiteralPath (Join-Path $root '.ddg-artifacts') -Filter '*-linux-x86_64.zip' -File |
    Where-Object { $_.Name -eq 'ddg-common-linux-x86_64.zip' -or $_.BaseName -match '^ddg-(session|resumes|revisions|exports|originals|assets|presets-settings|import|backup-maintenance)-linux-x86_64$' }
if ($artifacts.Count -ne 10) { throw 'Build and verify the common layer and nine function ZIPs first.' }
foreach ($artifact in $artifacts) {
    $copy = Join-Path $path ($artifact.BaseName + "-$short.zip")
    Copy-Item -LiteralPath $artifact.FullName -Destination $copy -Force
    $files += $copy
}
if ($IncludeCompiledFrontend) {
    $dist = Join-Path $root 'frontend/build'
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
