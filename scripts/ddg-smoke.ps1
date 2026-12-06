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
$preflight = Invoke-WebRequest -UseBasicParsing -Uri "$api/api/resumes" -Method Options -Headers @{
    Origin = $origin
    'Access-Control-Request-Method' = 'GET'
    'Access-Control-Request-Headers' = 'authorization'
}
if ($preflight.Headers['Access-Control-Allow-Origin'] -ne $origin) { throw 'CORS preflight origin mismatch.' }
try {
    Invoke-WebRequest -UseBasicParsing -Uri "$api/api/resumes" -ErrorAction Stop | Out-Null
    throw 'Public request unexpectedly received access to the API.'
} catch {
    if (![int]$_.Exception.Response.StatusCode -or [int]$_.Exception.Response.StatusCode -notin 401,403) { throw }
}
if ($ProbeLambda) {
    $function = aws cloudformation describe-stack-resource --stack-name $Stack --logical-resource-id DDGFunction --profile $Profile --region $Region --query 'StackResourceDetail.PhysicalResourceId' --output text --no-cli-pager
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
if ($FrontendUploaded) {
    $config = Invoke-RestMethod -Uri "$origin/runtime-config.json"
    if ($config.api -ne $api -or $config.client -ne $map.DDGClientId) { throw 'Frontend runtime settings mismatch.' }
    $shell = Invoke-WebRequest -UseBasicParsing -Uri "$origin/"
    if ($shell.Content -notmatch 'Dynamic Document Generation') { throw 'Frontend shell mismatch.' }
}
Write-Output 'DDG public-boundary smoke checks passed. Complete signed-in acceptance checks separately.'
