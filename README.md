# Dynamic Document Generation (DDG)

DDG is a private resume builder with six templates, live browser PDF rendering, independent variants, immutable revisions, archived PDFs, PDF/DOCX originals, import review, design presets and backup restore.

Use Node.js 22.12 or later and Python 3.13. The frontend uses React, TypeScript and Create React App. Nine Python Lambda handlers share Pydantic models and owner-scoped DynamoDB/private S3 storage. The local router uses the same handlers with memory stores.

## Windows development

From the repository root, start the backend in one PowerShell window.

```powershell
& .\scripts\ddg-local-backend.ps1
```

In a second window, enter frontend and run the following.

```powershell
npm.cmd ci
npm.cmd start
```

Open [DDG](http://localhost:3000/#/dashboard). The frontend reads its localhost development settings automatically and proxies API requests to IPv4 loopback port 8000. Local records exist for the lifetime of the Python process. Use the app backup before stopping a local workspace.

## Netlify deployment from GitHub

Push this repository with `netlify.toml` at its root, alongside `frontend/` and
`backend/`. Netlify uses `frontend` as the base directory, runs `npm run build`
there, and publishes `build` relative to that base (`frontend/build`). These
settings are stored in `netlify.toml`; no folder restructuring is needed.

Keep the public frontend configuration variables `REACT_APP_BASE_URL`,
`REACT_APP_USER_POOL_ID`, and `REACT_APP_CLIENT_ID` in the Netlify build environment.
Never add AWS credentials or a Cognito client secret to frontend variables.
Netlify performs the production build after the GitHub push; a local build is
not required for this workflow. AWS API and S3 CORS must separately allow the
Netlify site's exact HTTPS origin for signed-in API calls and file transfers.

## Verification

```powershell
$env:PYTHONPATH = (Resolve-Path backend).Path
backend\.venv\Scripts\python.exe -m pytest -q
sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1
& .\scripts\ddg-build-lambda.ps1
backend\.venv\Scripts\python.exe scripts/ddg-verify-lambda.py
```

In frontend, run typecheck, Jest with watch disabled, and test:e2e. Playwright starts disposable local servers. Stop an existing preview before testing with its default ports.

The owner runs the frontend production build manually after generating the target account settings. See [deployment](docs/ddg-deployment.md), [architecture](docs/ddg-architecture.md), [verification](docs/ddg-checklist.md), and [conversion handoff](docs/ddg-phase-2-handoff.md).
