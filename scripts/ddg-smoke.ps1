param(
    [Parameter(Mandatory)][string]$Profile,
    [string]$Region = 'ap-south-1',
    [string]$Stack = 'ddg-stack',
    [switch]$FrontendUploaded,
    [switch]$ProbeLambda
)
$ErrorActionPreference = 'Stop'
$items = aws cloudformation describe-stacks --stack-name $Stack --profile $Profile --region $Region --query 'Stacks[0].Outputs' --output json --no-cli-pager | ConvertFrom-Json
if ($LASTEXITCODE -or !$items) { throw 'Unable to read DDG stack outputs.' }
$map = @{}
foreach ($item in $items) { $map[$item.OutputKey] = $item.OutputValue }
$origin = $map.DDGFrontendUrl
$api = $map.DDGApiUrl
$apiId = ([uri]$api).Host.Split('.')[0]
$routeResponse = aws apigatewayv2 get-routes --api-id $apiId --profile $Profile --region $Region --output json --no-cli-pager | ConvertFrom-Json
if ($LASTEXITCODE -or !$routeResponse.Items) { throw 'Unable to read the deployed DDG routes.' }
if ($routeResponse.Items.Count -ne 40) { throw 'Expected 40 DDG routes.' }
foreach ($route in $routeResponse.Items) {
    if ($route.RouteKey -notmatch '^(GET|POST|PUT|PATCH|DELETE) /api/' -or $route.RouteKey -match '\+\}' -or
        $route.AuthorizationType -ne 'JWT' -or !$route.AuthorizerId -or
        $route.AuthorizationScopes.Count -gt 0 -or !$route.Target) {
        throw "Unexpected route or authorization for $($route.RouteKey)."
    }
}
$probes = @(
    @{ Path = '/api/resumes'; Method = 'GET' }
    @{ Path = '/api/import/file'; Method = 'POST' }
    @{ Path = '/api/resumes/ddg-smoke/exports/ddg-smoke'; Method = 'PATCH' }
    @{ Path = '/api/resumes/ddg-smoke/originals/ddg-smoke/complete'; Method = 'POST' }
)
foreach ($probe in $probes) {
    $uri = "$api$($probe.Path)"
    $preflight = Invoke-WebRequest -UseBasicParsing -Uri $uri -Method Options -Headers @{
        Origin = $origin
        'Access-Control-Request-Method' = $probe.Method
        'Access-Control-Request-Headers' = 'authorization,content-type'
    }
    if ($preflight.Headers['Access-Control-Allow-Origin'] -ne $origin) { throw "CORS preflight origin mismatch on $($probe.Path)." }
    try {
        Invoke-WebRequest -UseBasicParsing -Uri $uri -Method $probe.Method -ErrorAction Stop | Out-Null
        throw "Public request unexpectedly received access to $($probe.Path)."
    } catch {
        if ([int]$_.Exception.Response.StatusCode -notin 401,403) { throw }
    }
}
try {
    Invoke-WebRequest -UseBasicParsing -Uri "$api/api/ddg-unregistered-smoke-route" -ErrorAction Stop | Out-Null
    throw 'An unregistered route unexpectedly responded.'
} catch {
    if ([int]$_.Exception.Response.StatusCode -ne 404) { throw }
}
Write-Output "Verified $($routeResponse.Items.Count) explicit routes with JWT authorization. CORS preflight and the unregistered-route check passed."
if ($ProbeLambda) {
    foreach ($logicalId in @('DDGSessionFunction','DDGResumesFunction','DDGRevisionsFunction','DDGExportsFunction','DDGOriginalsFunction','DDGAssetsFunction','DDGPresetsSettingsFunction','DDGImportFunction','DDGBackupMaintenanceFunction')) {
    $function = aws cloudformation describe-stack-resource --stack-name $Stack --logical-resource-id $logicalId --profile $Profile --region $Region --query 'StackResourceDetail.PhysicalResourceId' --output text --no-cli-pager
    if ($LASTEXITCODE -or !$function) { throw 'Unable to locate the DDG Lambda for the runtime probe.' }
    $requestPath = [IO.Path]::GetTempFileName()
    $responsePath = [IO.Path]::GetTempFileName()
    try {
        $event = @{
            version = '2.0'
            rawPath = '/api/session'
            rawQueryString = ''
            isBase64Encoded = $false
            headers = @{host = 'ddg.invalid'}
            requestContext = @{
                stage = '$default'
                http = @{method = 'GET'; path = '/api/session'; sourceIp = '127.0.0.1'}
            }
        } | ConvertTo-Json -Depth 6 -Compress
        [IO.File]::WriteAllText($requestPath, $event, [Text.UTF8Encoding]::new($false))
        $result = aws lambda invoke --function-name $function --payload "fileb://$requestPath" --profile $Profile --region $Region --no-cli-pager --output json $responsePath | ConvertFrom-Json
        if ($LASTEXITCODE -or $result.FunctionError) { throw 'The AWS Lambda runtime probe failed.' }
        $response = Get-Content -LiteralPath $responsePath -Raw | ConvertFrom-Json
        if ($response.statusCode -ne 401) { throw 'The DDG Lambda did not reject the event without authentication.' }
        Write-Output 'The Lambda started successfully and rejected the event without authentication.'
    } finally {
        Remove-Item -LiteralPath $requestPath, $responsePath -Force
    }
}
}
if ($FrontendUploaded) {
    $shell = Invoke-WebRequest -UseBasicParsing -Uri "$origin/"
    if ($shell.Content -notmatch 'Dynamic Document Generation') { throw 'Frontend shell mismatch.' }
}
Write-Output 'DDG public-boundary smoke checks passed. Complete signed-in acceptance checks separately.'
