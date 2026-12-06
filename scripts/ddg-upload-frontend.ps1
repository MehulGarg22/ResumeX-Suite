param(
    [Parameter(Mandatory)][string]$Profile,
    [string]$Region = 'ap-south-1',
    [string]$Stack = 'ddg-stack',
    [string]$Directory,
    [switch]$ConfigureOnly,
    [switch]$ApprovedFreeAccount
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (!$Directory) { $Directory = Join-Path $root 'frontend/build' }
$items = aws cloudformation describe-stacks --stack-name $Stack --profile $Profile --region $Region --query 'Stacks[0].Outputs' --output json --no-cli-pager | ConvertFrom-Json
if ($LASTEXITCODE -or !$items) { throw 'Unable to read deployment outputs.' }
$values = @{}
foreach ($item in $items) { $values[$item.OutputKey] = $item.OutputValue }
$settings = @(
    "REACT_APP_USER_POOL_ID=$($values.DDGUserPoolId)"
    "REACT_APP_CLIENT_ID=$($values.DDGClientId)"
    "REACT_APP_BASE_URL=$($values.DDGApiUrl)"
)
$envPath = Join-Path $root 'frontend/.env.production.local'
if ($ConfigureOnly) {
    [IO.File]::WriteAllLines($envPath, $settings, [Text.UTF8Encoding]::new($false))
    Write-Output 'Saved frontend/.env.production.local. Run npm.cmd run build manually in frontend, then rerun this script with -ApprovedFreeAccount.'
    Write-Output $settings
    return
}
if (!$ApprovedFreeAccount) { throw 'Frontend publication requires deployment approval and -ApprovedFreeAccount.' }
$plan = aws freetier get-account-plan-state --profile $Profile --region us-east-1 --output json --no-cli-pager | ConvertFrom-Json
if ($LASTEXITCODE -or $plan.accountPlanType -ne 'FREE' -or $plan.accountPlanStatus -ne 'ACTIVE' -or
    $plan.accountPlanRemainingCredits.amount -le 0 -or [DateTimeOffset]::Parse($plan.accountPlanExpirationDate) -le [DateTimeOffset]::UtcNow) { throw 'An active Free account with credits is required.' }
$index = Join-Path $Directory 'index.html'
if (!(Test-Path -LiteralPath $index)) { throw 'Run -ConfigureOnly and build the CRA frontend manually first.' }
$javascript = Get-ChildItem -LiteralPath (Join-Path $Directory 'static/js') -Filter '*.js' -File
$compiled = ($javascript | ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw }) -join ''
foreach ($key in 'DDGUserPoolId','DDGClientId','DDGApiUrl') {
    if (!$compiled.Contains($values[$key])) { throw 'Compiled frontend configuration differs from this stack. Configure and build again.' }
}
$bucket = 's3://' + $values.DDGFrontendBucket
aws s3 sync (Join-Path $Directory 'static') "$bucket/static" --cache-control 'public,max-age=31536000,immutable' --profile $Profile --region $Region --only-show-errors
if ($LASTEXITCODE) { throw 'Uploading static assets failed.' }
Get-ChildItem -LiteralPath $Directory -File | Where-Object { $_.Name -ne 'index.html' } | ForEach-Object {
    aws s3 cp $_.FullName "$bucket/$($_.Name)" --cache-control 'no-cache' --profile $Profile --region $Region --only-show-errors
    if ($LASTEXITCODE) { throw 'Uploading frontend file failed.' }
}
aws s3 cp $index "$bucket/index.html" --content-type text/html --cache-control 'no-cache' --profile $Profile --region $Region --only-show-errors
if ($LASTEXITCODE) { throw 'Uploading entry page failed.' }
aws cloudfront create-invalidation --distribution-id $values.DDGDistributionId --paths '/*' --profile $Profile --no-cli-pager
if ($LASTEXITCODE) { throw 'CloudFront invalidation failed.' }
