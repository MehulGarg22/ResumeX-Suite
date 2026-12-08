param(
    [Parameter(Mandatory)][string]$Profile,
    [string]$Region = 'ap-south-1',
    [string]$Stack = 'ddg-stack',
    [ValidatePattern('^https://[A-Za-z0-9.-]+(:[0-9]+)?$')][string]$FrontendOrigin = 'https://resumexsuite.netlify.app',
    [ValidatePattern('^[a-z0-9]{3,10}$')][string]$Suffix = 'resume',
    [ValidatePattern('^$|^[a-f0-9-]{36}$')][string]$OwnerSub = '',
    [ValidatePattern('^$|^[a-z0-9-]+_[A-Za-z0-9]+$')][string]$ExternalCognitoPoolId,
    [ValidatePattern('^$|^[a-z0-9]+$')][string]$ExternalCognitoClientId,
    [ValidatePattern('^$|^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$')][string]$ExternalCognitoDomainPrefix,
    [ValidatePattern('^$|^[a-f0-9-]{36}$')][string]$ExternalCognitoOwnerSub,
    [Parameter(Mandatory)][switch]$ApprovedFreeAccount,
    [switch]$PrepareChangeSet,
    [string]$TemplateFile
)
$ErrorActionPreference = 'Stop'
if (!$ApprovedFreeAccount) { throw 'Confirm Free account, credit balance, service eligibility and deployment approval first.' }
if ($Stack -notmatch '^ddg-') { throw 'Use a DDG stack name.' }
$root = Split-Path -Parent $PSScriptRoot
$template = Join-Path $root 'infrastructure/template.yaml'
if ($TemplateFile) {
    $template = (Resolve-Path -LiteralPath $TemplateFile).Path
    if (!$template.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Use a deployment template inside the DDG codebase.' }
}
$package = Join-Path $root '.ddg-artifacts/layer/python/ddg_common/http_utils.py'
if (!(Test-Path -LiteralPath $package)) {
    throw 'Run ddg-build-lambda.ps1 or restore and extract the verified common-layer ZIP to .ddg-artifacts/layer.'
}
$env:SAM_CLI_TELEMETRY = '0'
$identity = aws sts get-caller-identity --profile $Profile --region $Region --no-cli-pager --output json | ConvertFrom-Json
if ($LASTEXITCODE -or !$identity -or $identity.Arn -like '*:root') { throw 'An authenticated non-root deployment identity is required.' }
$plan = aws freetier get-account-plan-state --profile $Profile --region us-east-1 --output json --no-cli-pager | ConvertFrom-Json
if ($LASTEXITCODE -or !$plan -or $plan.accountPlanType -ne 'FREE' -or $plan.accountPlanStatus -ne 'ACTIVE') { throw 'An active AWS Free account plan could not be verified.' }
$expiration = $plan.accountPlanExpirationDate
if ($expiration -is [DateTime]) { $expiration = [DateTimeOffset]$expiration }
elseif ($expiration -isnot [DateTimeOffset] -and $expiration) { $expiration = [DateTimeOffset]::Parse([string]$expiration, [Globalization.CultureInfo]::InvariantCulture) }
if ($plan.accountPlanRemainingCredits.amount -le 0 -or !$expiration -or $expiration -le [DateTimeOffset]::UtcNow) {
    throw 'Active credits and an unexpired Free account plan are required.'
}
sam validate --lint --template-file $template --profile $Profile --region $Region
if ($LASTEXITCODE) { throw 'SAM validation failed.' }
$arguments = @('deploy', '--template-file', $template, '--stack-name', $Stack, '--profile', $Profile, '--region', $Region,
    '--capabilities', 'CAPABILITY_IAM', '--resolve-s3', '--no-fail-on-empty-changeset')
if ($PrepareChangeSet) { $arguments += @('--no-execute-changeset', '--no-confirm-changeset') }
else { $arguments += '--confirm-changeset' }
# Preserve the current external Cognito binding and all account-specific parameters.
$existing = aws cloudformation describe-stacks --stack-name $Stack --profile $Profile --region $Region --output json --no-cli-pager | ConvertFrom-Json
$existingFound = $LASTEXITCODE -eq 0 -and $existing.Stacks.Count -gt 0
if (!$existingFound -and !$PSBoundParameters.ContainsKey('OwnerSub')) { throw 'For a new DDG stack, specify -OwnerSub explicitly. Existing stack configuration could not be read.' }
$values = @{}
if ($existingFound) { foreach ($item in $existing.Stacks[0].Parameters) { $values[$item.ParameterKey] = $item.ParameterValue } }
$tags = if ($existingFound) { @($existing.Stacks[0].Tags | ForEach-Object { "$($_.Key)=$($_.Value)" }) } else { @('Project=Dynamic Document Generation DDG') }
if ($tags) { $arguments += @('--tags') + $tags }
foreach ($name in 'FrontendOrigin','Suffix','OwnerSub','ExternalCognitoPoolId','ExternalCognitoClientId','ExternalCognitoDomainPrefix','ExternalCognitoOwnerSub') {
    if ($PSBoundParameters.ContainsKey($name)) {
        $values["DDG$name"] = $PSBoundParameters[$name]
    }
}
$overrides = @($values.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" })
if ($overrides) { $arguments += @('--parameter-overrides') + @($overrides) }
sam @arguments
if ($LASTEXITCODE) { throw 'DDG stack deployment failed.' }
if ($PrepareChangeSet) {
    $summaries = aws cloudformation list-change-sets --stack-name $Stack --profile $Profile --region $Region --output json --no-cli-pager | ConvertFrom-Json
    if ($LASTEXITCODE) { throw 'Unable to inspect prepared change sets.' }
    $latest = $summaries.Summaries | Where-Object { $_.Status -eq 'CREATE_COMPLETE' -and $_.ExecutionStatus -eq 'AVAILABLE' } | Sort-Object CreationTime -Descending | Select-Object -First 1
    if (!$latest) { throw 'No executable reviewed change set was created.' }
    $change = aws cloudformation describe-change-set --change-set-name $latest.ChangeSetId --profile $Profile --region $Region --output json --no-cli-pager | ConvertFrom-Json
    if ($LASTEXITCODE) { throw 'Change-set inspection failed.' }
    foreach ($entry in $change.Changes) {
        $resource = $entry.ResourceChange
        if ($existingFound -and $resource.LogicalResourceId -in 'DDGTable','DDGDataBucket','DDGFrontendBucket' -and ($resource.Action -ne 'Modify' -or $resource.Replacement -ne 'False')) { throw 'Stateful DDG resource replacement/deletion is forbidden.' }
    }
    $change | ConvertTo-Json -Depth 80 | Set-Content -LiteralPath (Join-Path $root '.ddg-artifacts/last-reviewed-changeset.json')
    Write-Output 'Prepared change set only. Inspect last-reviewed-changeset.json before execution.'
}
