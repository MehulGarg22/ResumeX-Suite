param(
    [Parameter(Mandatory)][string]$Profile,
    [string]$Region = 'ap-south-1',
    [string]$Stack = 'ddg-stack'
)
$ErrorActionPreference = 'Stop'
if ($Stack -notmatch '^ddg-') { throw 'This script requires a DDG stack name.' }
$item = aws cloudformation describe-stacks --stack-name $Stack --profile $Profile --region $Region --query "Stacks[0].Outputs[?OutputKey=='DDGFrontendBucket'].OutputValue | [0]" --output text --no-cli-pager
if ($LASTEXITCODE -or $item -notmatch '^ddg-frontend-[0-9]{12}-[a-z0-9-]+$') { throw 'Unexpected deployment or frontend bucket.' }
$typed = Read-Host "Type $Stack to remove the application stack and frontend files. Keep a verified backup first"
if ($typed -cne $Stack) { throw 'Teardown cancelled.' }
aws s3 rm "s3://$item" --recursive --profile $Profile --region $Region --only-show-errors
if ($LASTEXITCODE) { throw 'Frontend removal failed.' }
aws cloudformation delete-stack --stack-name $Stack --profile $Profile --region $Region --no-cli-pager
if ($LASTEXITCODE) { throw 'Stack deletion failed to start.' }
aws cloudformation wait stack-delete-complete --stack-name $Stack --profile $Profile --region $Region --no-cli-pager
if ($LASTEXITCODE) { throw 'Stack deletion is incomplete. Inspect its events.' }
Write-Output 'The DDG data bucket, table, and Cognito pool are retained by CloudFormation.'
