# Dynamic Document Generation (DDG)

DDG is a private resume builder. It keeps a master resume, independent variants, named revisions, and downloaded PDF files in a single-owner workspace. The attached verified 10-page PDF is the project specification.

## Windows development

Use Node.js 22.12 or later, Python 3.13, AWS CLI v2, Git, and SAM CLI. If the Windows Store alias masks Python, set `DDG_PYTHON` to the real executable. All normal development traffic stays on the loopback interface. Development uses test doubles for DynamoDB and S3, so drafts disappear when the local backend restarts.

From the repository root, run the backend in one PowerShell:

```powershell
& .\scripts\ddg-local-backend.ps1
```

Use a second PowerShell for the frontend:

```powershell
Set-Location frontend
npm.cmd ci
$env:VITE_DDG_DEVELOPMENT = 'true'
npm.cmd run dev
```

Open [DDG on localhost](http://127.0.0.1:5173/). Development OpenAPI is at [localhost:8000/docs](http://127.0.0.1:8000/docs).

## Verification

```powershell
# From backend
& .\.venv\Scripts\python.exe -m pytest -q

# From frontend
npm.cmd run typecheck
npm.cmd test
# Set DDG_CHROME to an existing Chrome executable or install Playwright Chromium.
npm.cmd run test:e2e

# From the repository root
$env:SAM_CLI_TELEMETRY = '0'
sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1
& .\scripts\ddg-build-lambda.ps1
# From the repository root with the backend virtual environment installed
& .\backend\.venv\Scripts\python.exe .\scripts\ddg-verify-lambda.py
```

See [verification and limitations](docs/ddg-checklist.md), [architecture and data model](docs/ddg-architecture.md), [deployment](docs/ddg-deployment.md), and [user guide](docs/ddg-user-guide.md). Third-party terms are listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
