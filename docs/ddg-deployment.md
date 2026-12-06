# AWS deployment and independent recovery

## Before creating resources

Use an authorized temporary, non-root deployment identity. AWS CLI v2 supports browser sign-in on eligible accounts. Create a profile such as `ddg`, then query Free plan state using that profile. Read the plan type, status, available credits, and expiration. Verify the feature and region listings before deployment. Free plan lifecycle and current service eligibility are documented by AWS. [Free account plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) · [Supported services](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html) · [AWS CLI login](https://docs.aws.amazon.com/cli/latest/userguide/cli-authentication-login.html)

```powershell
aws login --profile ddg --region ap-south-1
aws freetier get-account-plan-state --profile ddg --region us-east-1 --query '{Type:accountPlanType,Status:accountPlanStatus,Credits:accountPlanRemainingCredits,Expiry:accountPlanExpirationDate}'
```

Use `ap-south-1` unless the target account requires a different eligible region. The application uses regional S3, DynamoDB, Cognito, Lambda, API Gateway and CloudWatch Logs plus global CloudFront. Stay on the Free account plan and avoid AWS Organizations, paid pricing commitments, and features that require a plan upgrade. SAM creates or reuses AWS-managed bootstrap artifact storage when using `--resolve-s3`. Inspect the change set before execution. The stack consistently uses the tag value `Dynamic Document Generation DDG`, which satisfies the AWS resource providers that reject parentheses.

## Package, deploy, and initialize the owner

1. Run `scripts/ddg-build-lambda.ps1` on Windows, or restore the verified x86-64 Linux ZIP into `.ddg-artifacts` under the name `ddg-lambda-linux-x86_64.zip`. The script installs pinned CPython 3.13 Linux wheels. SAM packages this directory rather than installing Windows wheel files. [Lambda Python packaging](https://docs.aws.amazon.com/lambda/latest/dg/python-package.html)
2. With approved cloud creation, run `scripts/ddg-deploy.ps1 -Profile ddg -ApprovedFreeAccount`. Wait for CloudFormation and CloudFront to finish. The first deployment has an empty authorized owner until setup is complete.
3. In the target Cognito console, create the single owner in the pool identified by `DDGUserPoolId`. Use the owner’s email, set up a fresh password through the private Cognito workflow, and obtain that user’s `sub`. Keep passwords and sign-in details out of source and chat. The template configures the CloudFront URL as the exact callback and logout origin. [Cognito Lite](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-sign-in-feature-plans.html) · [API Gateway JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)
4. Apply the same stack parameters with `scripts/ddg-deploy.ps1 -Profile ddg -OwnerSub <owner-sub> -ApprovedFreeAccount`. Maintain the suffix across both deployments.
5. In `frontend`, run `npm.cmd ci` and `npm.cmd run build`. From the project root, run `scripts/ddg-upload-frontend.ps1 -Profile ddg`. It generates runtime config from the new stack outputs, uploads the static production files to private S3, and refreshes the CloudFront entry point and config. Use `DDGFrontendUrl` as the HTTPS website address.
6. Run `scripts/ddg-smoke.ps1 -Profile ddg -ProbeLambda` to check the named API Gateway routes, Cognito authorization, browser preflight, and Lambda startup. In the API Gateway console, open **Routes** for the API identified by `DDGApiUrl` to see each method and path. After uploading the frontend, add `-FrontendUploaded`. Open the private app, sign in and test forms, autosave, imports, all templates, exact PDF history, variants and revisions, backup/restore, and inaccessible private resources. Record the outcomes in the phase checklist.

CloudFormation outputs `DDGResumeTable` and `DDGDataBucket` identify the storage resources. The table holds drafts, immutable revisions, and file metadata. The private bucket holds original files, exported PDFs, and photos. Update the existing stack with its current suffix and owner ID to keep its data and permissions. Use the app’s **Backup and restore** to move records from a local preview or another DDG workspace. Keep personal backup ZIPs separate from the source and Lambda archives.

## Use an existing Cognito pool

The existing app client must be public and support authorization code with PKCE. Register `DDGFrontendUrl` with a trailing slash as both a callback and a sign-out URL. Enable `openid` and the custom `ddg-api/resumes` scope. The custom scope uses resource server identifier `ddg-api` and scope name `resumes`. Preserve the client's current settings when adding DDG to a shared client. [AWS app client update guidance](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pool-updating.html)

Pass `-ExternalCognitoPoolId`, `-ExternalCognitoClientId`, `-ExternalCognitoDomainPrefix`, and `-ExternalCognitoOwnerSub` to `scripts/ddg-deploy.ps1` together. Use the prefix of the existing AWS-managed Cognito domain. Keep the current `DDGOwnerSub` as the workspace storage ID. Use the confirmed new sign-in user's `sub` for `-ExternalCognitoOwnerSub`. `DDGUserPoolId`, `DDGClientId`, and `DDGCognitoDomain` then identify the active sign-in provider. Run the frontend upload script to publish the current runtime configuration and verify sign-in. To return to the stack’s Cognito pool, pass empty strings for all four external parameters and refresh the frontend runtime configuration.

## Credit estimate and monitoring

For a single owner, a reasonable planning scenario is 20,000 API calls a month, average Lambda duration 0.25 seconds at 512 MiB, 50,000 DynamoDB read and write request units combined, 1 GB total S3 storage, 2 GB monthly downloads, and 0.1 GB of logs ingested. That is 2,500 Lambda GB-seconds per month and one Cognito MAU. A conservative estimate is under USD 2 monthly, or USD 12 over six months before free allowances or credit offsets, within this scenario. Reforecast after observing real requests, PDF sizes, and regional charges. Check the AWS Console Free Tier and Bills views before deployment and during use. The live account credit and usage readings are required to confirm the budget. [API Gateway pricing](https://aws.amazon.com/api-gateway/pricing/) · [Lambda pricing](https://aws.amazon.com/lambda/pricing/) · [DynamoDB on-demand pricing](https://aws.amazon.com/dynamodb/pricing/on-demand/) · [S3 pricing](https://aws.amazon.com/s3/pricing/) · [CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/) · [Cognito pricing](https://aws.amazon.com/cognito/pricing/) · [CloudWatch pricing](https://aws.amazon.com/cloudwatch/pricing/)

## Preserve and redeploy

At each verified release, commit all application code, pinned dependencies, static fonts/licenses, test sources, and IaC. Run `scripts/ddg-release.ps1 -Destination <owner-controlled-path>`. Add `-IncludeCompiledFrontend` when the compiled files exist. Keep the resulting source and artifact archives, commit ID, and checksum manifest in two independent owner-controlled locations. The optional Git history bundle can be created with `git bundle create ddg-history.bundle --all`. The release archive includes an account-independent source tree, with deployment packages saved next to it.

To recover, verify archive hashes, extract the source, and supply the saved ZIP or assemble a compatible Lambda package. Authenticate to the target account and follow the same deployment and initialization steps with fresh identifiers and owner credentials. Use newly generated frontend runtime settings and optionally restore a private backup. Existing AWS resources and saved resume data are unnecessary to redeploy the application. A live second-account rehearsal requires separate approval.

## Teardown

Verify a local project release and any personal-data backup first. `scripts/ddg-teardown.ps1` requires the exact DDG stack name before emptying its static bucket and deleting the stack. CloudFormation retains the data bucket, DynamoDB table, and Cognito user pool. Drop retained resources separately only after explicit authorization and backup verification. Use a different suffix if deliberately deploying new resources in the same account while these names are retained.
