param(
    [Parameter(Mandatory)][string]$Profile,
    [string]$Region = 'ap-south-1',
    [string]$Stack = 'ddg-stack',
    [string]$Directory
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (!$Directory) { $Directory = Join-Path $root 'frontend/dist' }
if (!(Test-Path -LiteralPath (Join-Path $Directory 'index.html'))) { throw 'Provide a compiled frontend directory.' }
$items = aws cloudformation describe-stacks --stack-name $Stack --profile $Profile --region $Region --query 'Stacks[0].Outputs' --output json --no-cli-pager | ConvertFrom-Json
if ($LASTEXITCODE -or !$items) { throw 'Unable to read deployment outputs.' }
$values = @{}
foreach ($item in $items) { $values[$item.OutputKey] = $item.OutputValue }
$bucket = 's3://' + $values.DDGFrontendBucket
$config = Join-Path $root '.ddg-artifacts/runtime-config.json'
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $config) | Out-Null
$json = @{ api = $values.DDGApiUrl; cognito = $values.DDGCognitoDomain; client = $values.DDGClientId } | ConvertTo-Json -Compress
[IO.File]::WriteAllText($config, $json, [Text.UTF8Encoding]::new($false))
aws s3 sync (Join-Path $Directory 'assets') "$bucket/assets" --profile $Profile --region $Region --cache-control 'public,max-age=31536000,immutable' --only-show-errors
if ($LASTEXITCODE) { throw 'Uploading frontend assets failed.' }
aws s3 cp $config "$bucket/runtime-config.json" --content-type application/json --cache-control 'no-store' --profile $Profile --region $Region --only-show-errors
if ($LASTEXITCODE) { throw 'Uploading runtime settings failed.' }
aws s3 cp (Join-Path $Directory 'index.html') "$bucket/index.html" --content-type text/html --cache-control 'no-cache,max-age=0,must-revalidate' --profile $Profile --region $Region --only-show-errors
if ($LASTEXITCODE) { throw 'Uploading the frontend entry page failed.' }
aws s3 cp (Join-Path $Directory 'ddg-third-party-notices.txt') "$bucket/ddg-third-party-notices.txt" --content-type 'text/plain; charset=utf-8' --cache-control 'no-cache' --profile $Profile --region $Region --only-show-errors
if ($LASTEXITCODE) { throw 'Uploading open-source attribution failed.' }
aws cloudfront create-invalidation --distribution-id $values.DDGDistributionId --paths '/' '/index.html' '/runtime-config.json' --profile $Profile --no-cli-pager
if ($LASTEXITCODE) { throw 'CloudFront invalidation failed.' }
