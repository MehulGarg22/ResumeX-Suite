param(
    [Parameter(Mandatory)][string]$Profile,
    [string]$Region = 'ap-south-1',
    [string]$Stack = 'ddg-stack',
    [switch]$FrontendUploaded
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
if ($FrontendUploaded) {
    $config = Invoke-RestMethod -Uri "$origin/runtime-config.json"
    if ($config.api -ne $api -or $config.client -ne $map.DDGClientId) { throw 'Frontend runtime settings mismatch.' }
    $shell = Invoke-WebRequest -UseBasicParsing -Uri "$origin/"
    if ($shell.Content -notmatch 'Dynamic Document Generation') { throw 'Frontend shell mismatch.' }
}
Write-Output 'DDG public-boundary smoke checks passed. Complete signed-in acceptance checks separately.'
