param(
    [Parameter(Mandatory)][string]$Profile,
    [string]$Region = 'ap-south-1',
    [string]$Stack = 'ddg-stack',
    [ValidatePattern('^[a-z0-9]{3,10}$')][string]$Suffix = 'resume',
    [ValidatePattern('^$|^[a-f0-9-]{36}$')][string]$OwnerSub = '',
    [ValidatePattern('^$|^[a-z0-9-]+_[A-Za-z0-9]+$')][string]$ExternalCognitoPoolId,
    [ValidatePattern('^$|^[a-z0-9]+$')][string]$ExternalCognitoClientId,
    [ValidatePattern('^$|^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$')][string]$ExternalCognitoDomainPrefix,
    [ValidatePattern('^$|^[a-f0-9-]{36}$')][string]$ExternalCognitoOwnerSub,
    [Parameter(Mandatory)][switch]$ApprovedFreeAccount
)
$ErrorActionPreference = 'Stop'
if (!$ApprovedFreeAccount) { throw 'Confirm Free account, credit balance, service eligibility and deployment approval first.' }
if ($Stack -notmatch '^ddg-') { throw 'Use a DDG stack name.' }
$root = Split-Path -Parent $PSScriptRoot
$template = Join-Path $root 'infrastructure/template.yaml'
$package = Join-Path $root '.ddg-artifacts/lambda'
if (!(Test-Path -LiteralPath (Join-Path $package 'ddg/main.py'))) {
    $saved = Join-Path $root '.ddg-artifacts/ddg-lambda-linux-x86_64.zip'
    if (!(Test-Path -LiteralPath $saved)) { throw 'Run ddg-build-lambda.ps1 or restore the verified Lambda ZIP.' }
    Expand-Archive -LiteralPath $saved -DestinationPath $package
}
$env:SAM_CLI_TELEMETRY = '0'
$identity = aws sts get-caller-identity --profile $Profile --region $Region --no-cli-pager --output json | ConvertFrom-Json
if ($LASTEXITCODE -or !$identity -or $identity.Arn -like '*:root') { throw 'An authenticated non-root deployment identity is required.' }
$plan = aws freetier get-account-plan-state --profile $Profile --region us-east-1 --output json --no-cli-pager | ConvertFrom-Json
if ($LASTEXITCODE -or !$plan -or $plan.accountPlanType -ne 'FREE' -or $plan.accountPlanStatus -ne 'ACTIVE') { throw 'An active AWS Free account plan could not be verified.' }
if ($plan.accountPlanRemainingCredits.amount -le 0 -or !$plan.accountPlanExpirationDate -or [DateTimeOffset]::Parse($plan.accountPlanExpirationDate) -le [DateTimeOffset]::UtcNow) {
    throw 'Active credits and an unexpired Free account plan are required.'
}
sam validate --lint --template-file $template --profile $Profile --region $Region
if ($LASTEXITCODE) { throw 'SAM validation failed.' }
$arguments = @('deploy', '--template-file', $template, '--stack-name', $Stack, '--profile', $Profile, '--region', $Region,
    '--capabilities', 'CAPABILITY_IAM', '--resolve-s3', '--confirm-changeset', '--no-fail-on-empty-changeset',
    '--tags', 'Project=Dynamic Document Generation DDG')
$overrides = foreach ($name in 'Suffix','OwnerSub','ExternalCognitoPoolId','ExternalCognitoClientId','ExternalCognitoDomainPrefix','ExternalCognitoOwnerSub') {
    if ($PSBoundParameters.ContainsKey($name)) {
        "DDG$name=$($PSBoundParameters[$name])"
    }
}
if ($overrides) { $arguments += @('--parameter-overrides') + @($overrides) }
sam @arguments
if ($LASTEXITCODE) { throw 'DDG stack deployment failed.' }
