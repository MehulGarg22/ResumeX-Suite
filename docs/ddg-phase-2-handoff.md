# DDG Phase 2 handoff

## Resume row polish — 9 December 2026

List rows now use compact centered thumbnails, smaller secondary metadata, subtle
hover borders and an explicit Open action. Phones retain an accessible action bar
below the title area. Desktop/375px visual checks and mobile menu opening passed;
typecheck passed. Owner must publish frontend source through GitHub/Netlify.
No production build or cloud changes were made for this presentation update.

## Trash release and responsive actions — 9 December 2026

The current release supersedes the earlier parent-deletion restriction below:
masters can enter recoverable Trash while branches retain links, and permanent
purge detaches surviving branches safely after the UI's extra acknowledgment.
Daily cleanup uses the existing maintenance Lambda and existing table tenant
registry; no TTL-only deletion or new database. Backend AWS UPDATE_COMPLETE.

Menus no longer display “<resume> options”; phone sheets are portalled, survive
height-only browser viewport changes and open their action dialogs correctly.
List content aligns left, actions remain consistent, and deletion controls fit
narrow screens. Sampled 320/375/768/1440 checks passed. The local backend was
refreshed from a verified private checkpoint; original resume version 333 retained.

See [release report](ddg-trash-release.md) for actual checks, AWS receipts, rollback
artifacts, API compatibility and the required owner GitHub/Netlify frontend release.
No npm production build was run.

## Single responsive resume-action surface — 9 December 2026

Dashboard now stores one selected resume/trigger for contextual actions, replacing
per-row independently open details elements. `ActionMenu.tsx` portals desktop
options into document.body, measures placement and flips/clamps to the viewport.
Pointer outside, Escape, filter/data change, resize and desktop page scroll dismiss
it; selection closes before opening a rename/duplicate/branch/delete dialog.
Arrow/Home/End navigation skips disabled buttons and Escape restores trigger focus.
At <=640px it uses the native-dialog bottom sheet with 48px actions, backdrop
dismissal, Escape, focus containment and a close button. No native browser alerts.

Retained irreversible-deletion confirmation and blocking parent deletion while
branches remain, with a visible explanation. Removed duplicate tree action links
and unused dropdown styles. Typecheck and three focused action-menu tests passed;
desktop and 390px phone inspection verified behavior and cancellation without
deleting a resume. No npm production build, cloud mutation or broad test suites.

## Responsive navigation and editor review — 9 December 2026

Header now offers hamburger navigation at <=950px. It reuses the accessible
native dialog component for library/account actions and library backup access.
Wide screens retain visible desktop controls and sidebar. Header home navigation
saves the active editor first, matching sign-out protection. Secondary editor
actions move into Resume options at <=760px while Save and Download stay visible.
At <=420px, a horizontal save indicator sits above five evenly sized controls.
Mobile form text avoids automatic small-text zoom and controls have 44px touch
height. Dialogs, cards and toolbars wrap within their containers; PDF manual zoom
can scroll within the viewer while the page itself reflows.

PDF fullscreen now falls back to an expanded, closable preview dialog when the
browser lacks native fullscreen or rejects the request. This does not change the
generated PDF or page size. The fallback retains the selected page; physical iOS
behavior still needs device testing.

Verified browser viewport widths 320, 390, 768, 1024 and 1440 across library/editor,
with 844x390 landscape PDF/editor and narrow account/design forms. No document
horizontal overflow in the checked states. Exercised mobile navigation, backup
dialog, editor action dialog, preview/editor switching and local exit/reopen.
Typecheck and development compilation passed. No broad automated suite or
production build, no cloud changes, no dependency additions and no resume edits.
Local frontend development server restarted on port 3000; existing backend data
was preserved. Reference: https://www.w3.org/WAI/WCAG22/Understanding/reflow.html

## Compact landing page and deletion safeguards — 9 December 2026

`confirmDeletion()` now marks permanent deletions explicitly. Resume deletion
names the resume and affected attachments/revisions. Saved PDF, original file,
design and abandoned-upload deletion use the same popup: irreversible warning,
Cancel, red Delete permanently and close/Escape cancellation. Ordinary restore
and reversible content-edit confirmations retain their separate neutral wording.

Tightened account-page card/form/tab spacing, capped the story column width and
removed its fixed minimum height. Artwork scales down on shorter windows rather
than forcing the page to scroll. Browser inspection of local sign-in at 1280x720
confirmed document dimensions 1280x720 with all controls and footer visible.
Actual deletion popup was opened and cancelled; the existing resume was preserved.
Typecheck and the four focused notification tests passed. No production build,
broad test suites, AWS mutation or new dependencies in this follow-up.

## Private account workspaces and notification update — 9 December 2026

The existing external Cognito pool `us-east-1_tmVDfmzbw` and public client are
reused. Self-registration is enabled, name/email are required and email is
auto-verified by Cognito. DDG now exposes registration, confirmation/resend and
password recovery through the existing open-source SDK, with no pool/client
changes. Existing accounts can sign in; each gets a private DDG workspace.
Session SDK storage remains sessionStorage. Real email delivery/new account
creation was not exercised; form flows were tested with mocked SDK operations.

`DDG_MULTI_USER=true` enables validated UUID subjects mapped to `tenant-<sub>`.
The existing administrator still maps to the original storage subject, preserving
all records. IAM retains the original partition/prefix and adds only the DDG
tenant namespace, with domain-specific actions and no Scan. These are shared
Lambda execution roles: request-level tenant isolation is enforced by verified
gateway claims, the common authorizer and owner-scoped storage operations.
Local server explicitly disables multi-user mode and retains local development
identity. No changes were made to InvoiceLedger or CloudXSuite.

Startup keeps one HTML loading surface through authentication and data hydration.
The header shows sign-out on dashboard/editor/error surfaces and saves the active
editor before clearing its session/recovery data. Local mode exits to the landing
page and can reopen its local workspace. Browser alert/confirm calls were replaced
throughout the frontend by six-second dismissible Studio notifications and
explicit in-app confirmations for destructive actions. Save errors remain visible
in the editor so the timed notification is not the sole recovery instruction.

Backend and IAM deployed via reviewed CloudFormation change set
`ddg-private-workspaces-20261209`: UPDATE_COMPLETE. Verified ACTIVE FREE plan and
USD 199.730307 credits before deployment, expiring 28 February 2027. No new AWS
services or upgrade. Common layer SHA256:
`88938cb3ef62417ddb2546f3912f31eb1cea25f7ce8786320eaa78fa8adb7a85`.
Candidate/deployed input `.ddg-artifacts/auth-private-workspaces-template.json`,
rollback template/layer under `.ddg-artifacts/private-backups`, all ten portable
ZIPs and manifest `.ddg-artifacts/private-workspaces-sha256.txt` retained.

Validation: typecheck; 23 Jest tests; 48 pytest tests; SAM lint; Linux ZIP/native
verification; 40 live gateway route/CORS/JWT checks; nine Lambda import probes.
One focused Playwright regression passed on separate localhost ports 3016/8016,
covering startup, signup fields, local exit/reopen, no native dialog and both
notification dismissal paths. Existing native-dialog test expectations now use
the in-app confirmation dialog. The existing port-3000 workspace stayed running.
Live synthetic tenant test verified DynamoDB write/read/delete and S3 conditional
upload, checksum completion, exact-byte download and deletion. Cross-account
access denied; existing owner records compared unchanged; synthetic data removed.
Frontend remains local for the owner to push to GitHub/Netlify; no production
build was run and no frontend deployment was performed.

Official references checked for this implementation:
- https://docs.aws.amazon.com/cognito/latest/developerguide/signing-up-users-in-your-app.html
- https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ConfirmSignUp.html
- https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ForgotPassword.html
- https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_ConfirmForgotPassword.html
- https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/specifying-conditions.html
- https://www.carbondesignsystem.com/building-blocks/core/components/notification/guidelines
- https://www.w3.org/WAI/ARIA/apg/patterns/alert/

## Studio redesign, certification geometry and loading states — 9 December 2026

Introduced the local ink/violet Studio stylesheet, split sign-in presentation,
library navigation/metrics and editor section shortcuts. Nyaydesk was inspected
read-only for reference; all changes stayed within DDG. No external fonts, new
packages, paid services or production frontend builds were used.

Certification layout controls are available directly in Content → Certifications
and in Design → Section overrides. Grid supports 1–4 certificates per row with
independent horizontal (0–48 pt) and vertical (0–32 pt) gaps. Rows, Compact and
Bubble layouts retain all certificate fields; Compact supports bullet, pipe,
comma or space-only separators. Zod/Pydantic have matching optional fields.
Grid widths use PDF point geometry in both one- and two-column templates.
Actual PDF.js text-layer positions confirmed four certificates on one row and
three columns wrapping the fourth onto a second row in an isolated synthetic
workspace. Existing records were not used for destructive visual testing.

All previously plain-text startup/resume/PDF/import/backup/history/design/save
loading states now share accessible status components, lightweight skeletons,
reduced-motion support and a delayed connection hint. The HTML boot screen covers
the pre-React interval. Appearance is applied before the first React paint to
avoid light/dark flashes. Actual startup and mobile layouts were inspected;
375px checks reported no document horizontal overflow.

Verification: typecheck exit 0; Jest 5 suites / 18 tests passed (11.746 s);
pytest 46 passed with the existing Starlette/httpx deprecation warning.
Portable Linux artifacts and a rollback layer ZIP are retained locally, along
with current artifact checksums. CloudFormation UPDATE_COMPLETE deployed only a
new shared-layer version and its nine function references. All 40 Netlify API
route/JWT/CORS checks and nine runtime probes passed. A synthetic nonexistent-record
update confirmed cloud acceptance of all new layout fields without changing data.
Free plan remained ACTIVE with USD 199.730307 credits, expiring 28 February 2027.
No infrastructure source edits, account upgrade or new services were introduced.
Frontend publication still requires the owner's GitHub push/Netlify deployment.

The regular localhost backend was refreshed after saving and verifying a private
backup of its resume, design preset and settings. Restored records match exactly;
session/resumes/presets/settings return HTTP 200 through the existing frontend.
Temporary visual-preview servers were stopped. This remains an in-memory local
workspace; export a data backup before stopping it in future.

## Resume library tree — 9 December 2026

Added a client-only Tree view, persisted in localStorage separately from the
unchanged grid/list settings enum. The forest builder keeps orphaned records
reachable and deterministically breaks malformed cycles. Search and archive
filtering retain ancestors as context; track chips, expand/collapse, group colors,
branch/PDF metadata and existing actions are available without new API routes.
Indentation is capped for narrow viewports while explicit depth preserves context.

Dashboard and Editor share the company-branch dialog with suggested names, company,
role, optional job description and a master selector. Creation remains one level
under existing masters; multi-level branch creation is intentionally not enabled.
Existing nested data can still be displayed. The editor family switcher and parent
jump preserve save-before-navigation. Sync from Master refreshes the preselected
parent and uses the existing reviewed/versioned section-copy endpoint.

Verification: typecheck exit 0; Jest 3 suites / 14 tests passed (20.824 s).
No backend Python, schema, AWS infrastructure or service changes in this batch;
no backend deployment is required for these tree-management changes. No build,
dependency installation or E2E sweep was run. Browser accessibility and 375px
visual acceptance remain unverified.

## Authoring and ATS upgrade — 9 December 2026

Added a persisted 30–68% pointer/keyboard splitter, direct single-span bullet
editing, advanced multi-span controls, optional field disclosures, formatting-safe
paste conversion, year-only dates, explicit save/revision/copy/design toasts,
shared local platform pictograms, linked PDF title indicators, education row
containment, certification layout/bullet fixes and per-section item spacing.
Checks now show a heuristic client-side ATS score/category audit, actual PDF.js
text extraction, and potential text overlap/clipping diagnostics. These diagnostics
are not a guarantee of employer ATS parsing or a substitute for visual PDF review.

`entrySpacing` is optional (0–32 pt) in both Zod and Pydantic. Existing snapshots
remain valid. Deploy the updated backend before publishing a frontend that saves
this field; an older backend rejects unknown fields. A running local backend also
needs restarting after exporting any in-memory workspace data to a backup.

Verification: typecheck exit 0; 3 frontend suites / 14 tests passed; backend pytest
46 passed, one pre-existing Starlette/httpx deprecation warning. The authorized
legacy contract-test adjustment checks only the new optional field separately,
including bounds and omitted defaults; every legacy field still matches exactly.
No production build, dependency installation, E2E sweep or AWS change was run.
Browser/mobile acceptance and visual PDF verification remain unperformed.

## Netlify API access — 6 December 2026

Resolved the post-login CORS failure by deploying DDGFrontendOrigin for the exact
Netlify site in API Gateway and S3 while preserving CloudFront. Stack status is
UPDATE_COMPLETE. The smoke script now accepts -Origin and checks all 40 routes.
Netlify preflight/JWT boundary checks and nine Lambda startup probes passed.
No frontend build or personal data mutations were performed. Complete signed-in
browser acceptance with the owner's existing Cognito session.

## AWS release verification

The backend and CloudFormation update completed on 6 December 2026 with UPDATE_COMPLETE. Free-plan checks before and after deployment showed an active Free account with USD 199.74 credits, expiring 28 February 2027. The current owner and external Cognito configuration were preserved. All nine Linux Lambda runtimes passed the deployed checks, including owner-scoped reads and a synthetic multipart DOCX import through the bounded subprocess. All 40 routes passed JWT and CORS checks. Five DynamoDB owner records remained identical and two private PDF objects matched their stored checksums. The frontend production environment file is prepared locally. The owner still needs to run the production build and publication commands. Signed-in acceptance of that new frontend remains pending.

## Current status — Batch 2 complete locally

The production source now contains the shared Python package, nine domain handlers and 40 HTTP API v2 routes. backend/local_server.py dispatches those handlers through a stdlib ThreadingHTTPServer at localhost port 8000 with memory stores and the local file transport. The local PowerShell launcher starts this router. The retired service is under backend/tests/legacy_ddg solely for regression comparisons.

The CloudFormation template declares the common Python 3.13 x86-64 layer, nine functions, individual log groups and roles, explicit routes, exact-origin CORS, retained data resources, and SRP-compatible Cognito/JWT authorization. The sign-in subject maps to the existing workspace storage identifier.

Updated scripts cover Linux packaging, source/CRC/native-architecture verification, frontend configuration before the manual CRA build, static publication from frontend/build, nine-function runtime probes, and ten-artifact release archives. The deploy script requires active Free-account checks and change-set confirmation. A release archive requires committed tested sources.

### Verification results

| Check | Result |
| --- | --- |
| Python 3.13 backend suite | 46 passed, including real HTTP router tests, original-vs-new data workflows, all nine framework-free imports, conflicts, file byte identity and atomic restore |
| Frontend TypeScript | Passed |
| CRA Jest | 14 tests passed |
| Playwright on http://localhost:3000 | 7 tests passed against the stdlib router, including all six templates, searchable PDF links, exact history/original bytes, mobile layout, accessibility, offline recovery and ZIP merge/replace |
| SAM validate --lint in ap-south-1 | Passed |
| CloudFormation route comparison | All 40 bindings match the nine Python route tables. IAM partition conditions and private owner file prefixes were checked. |
| ddg-build-lambda.ps1 | Passed. Built the common Linux layer and nine function ZIPs. |
| ddg-verify-lambda.py | Passed. Checked source bytes, ZIP CRCs, package size, required native extensions and ELF x86-64 headers. |
| PowerShell parser | All scripts parsed successfully. |

The legacy Starlette test client emits one deprecation warning. Docker and WSL are unavailable on this machine, so execution of the Linux native extensions in a Lambda runtime remains pending. Windows handler imports and document-worker subprocess execution passed. AWS deployment and cloud smoke commands were not run. The owner runs npm run build manually.

### Local workspace and next release action

The old local workspace was read into ignored .ddg-artifacts/local-router-state.json before cutover. It contained settings and no saved resume/file records. The regular router was restarted with this snapshot at localhost:8000, and CRA was started at localhost:3000. Local development continues to use in-memory stores. Use the app's backup before stopping a local workspace with edits.

The code, route configuration, scripts and local tests are complete. Before a future cloud release, obtain approval, verify the target Free account and credits, commit the tested source, deploy the reviewed change set, configure the public frontend settings from outputs, and have the owner build the frontend. An existing external Cognito client must allow USER_SRP_AUTH and refresh tokens. Complete signed-in cloud and Linux cold-start acceptance after the authorized deployment.

The sections below retain the implementation checkpoints and earlier batch handoff for history.

## Batch 1 scope

The CRA portal continues to use the existing FastAPI service. Batch 1 builds three Python 3.13 Lambda entry points alongside it. Deployment and the six remaining domains belong to later batches.

## Local portal verification

Updated `frontend/.env.development`, `frontend/scripts/dev-server.cjs`, `frontend/playwright.config.ts`, `frontend/ddg-phase-1.md` and only the development CORS default in `backend/ddg/main.py`. CRA uses the browser origin `http://localhost:3000`. The local Python service binds to IPv4 loopback and the proxy connects over that interface. Windows resolved localhost to both `::1` and `127.0.0.1`. The existing portal returned HTTP 200 at both `/` and `/api/session` with the expected local workspace. TypeScript passed and all 14 Jest tests passed. Temporary CRA and backend verification uses isolated ports to preserve the open portal and its in-memory data.

## Implementation checkpoints

### Shared resume models

Created `backend/ddg_common/__init__.py`, `backend/ddg_common/models.py`, and `backend/tests/test_lambdas_batch1.py`. The model module is a byte-for-byte copy of the portal models. It includes the same `Id` pattern, field limits, six templates, version-1 snapshots, drafts, revisions, exports, originals, assets, presets, settings, backup and pagination models. `serialize(model: Model) -> dict` uses JSON-mode serialization. Pytest compared every concrete Pydantic JSON schema, serialized a representative draft and rejected oversized notes. One test passed. Next task at this checkpoint was shared storage.

### Shared storage

Created `backend/ddg_common/storage.py` as a byte-for-byte copy of the live implementation and extended `backend/tests/test_lambdas_batch1.py`. `Dynamo(table)` and `Memory()` implement `get(owner,key)`, `page(owner,prefix,after=None,size=25)`, `put(owner,key,data,*,create=False,version=None,prior=None)`, `delete(owner,key,prior)` and `restore(owner,records)`. Each restore entry is `(key,data,prior)`. `S3Files(bucket)` and `MemoryFiles()` implement `upload(key,record)`, `verify(key,record)`, `download(key,record,filename=None)`, `delete(key)`. `MemoryFiles.write(key,data,record)` supplies the local upload transport. Two focused tests passed for size, concurrency, atomic rollback, partition isolation, signed headers, create-only uploads and checksum rejection. The localhost browser smoke also passed on fresh CRA and Python processes using ports 3013 and 8013. Next task at this checkpoint was the bounded import worker.

### Bounded import worker

Created `backend/ddg_common/importer.py` and extended `backend/tests/test_lambdas_batch1.py`. The copied import logic retains `mapped(text)`, `pdf_text(data)`, `extract_pdf(data)`, `docx_text(data)`, `file_review(data)` and `worker()`. Only the child module name changed to `ddg_common.importer`. The 2 MiB input cap, PDF/DOCX parsing bounds, timeout and Linux child resource limits match the live implementation. One focused test passed with a real DOCX subprocess, the size ceiling and timeout handling. Next task at this checkpoint was the JWT claims check.

### Authorizer claims

Created `backend/ddg_common/auth.py` and extended the batch tests. `require_owner(event: dict) -> str` reads only `requestContext.authorizer.jwt.claims`, checks integer expiration, access-token type, configured client and the constant-time match to the configured sign-in subject. It returns the stable `DDG_OWNER_SUB` storage identifier. Missing/expired/wrong-client credentials raise `AuthError(401,detail)`; a missing workspace binding or mismatched subject raises `AuthError(403,detail)`. Eight focused cases passed, including an SRP token with only the standard Cognito scope. Next task at this checkpoint was HTTP event parsing and dispatch.

### HTTP API v2 adapter

Created `backend/ddg_common/http_utils.py` and extended the batch tests. `dispatch(event,routes)` accepts HTTP API v2 events. Tables map `"METHOD /template/{id}"` to `(handler,success_status)`. `match_route(event,routes)` uses the gateway route key and validated path parameters or resolves `rawPath` for a default/local route. `Request(owner,path,query,content)` exposes `body(model)` and `flag(name,default=False)`. `body_bytes(event)` handles UTF-8/base64 with the existing 2 MiB + 65536-byte HTTP ceiling. `get_record(repo,owner,key)` and `listing(repo,owner,prefix,cursor=None)` provide owner-scoped reads and prefix pagination. `repository()` and `file_store()` lazily initialize reusable AWS clients. Two focused tests passed for event forms, query decoding, body bounds, CORS and error headers. Next task at this checkpoint was the session Lambda.

### Session Lambda

Created `backend/lambdas/ddg-session/lambda_function.py` and extended the batch tests. `lambda_handler(event,context)` dispatches `GET /api/session` to `session(request)` and returns HTTP 200 with `{"owner":"<workspace identifier>"}`. It constructs no storage clients. One handler test passed for the authorized session and rejection without verified gateway claims. Next task at this checkpoint was the seven resume routes.

### Resume drafts and variants Lambda

Created `backend/lambdas/ddg-resumes/lambda_function.py` and extended the tests. `lambda_handler(event,context)` exposes `list_resumes(request)`, `create_resume(request)`, `get_resume(request)`, `update_resume(request)`, `duplicate(request)`, `copy_sections(request)` and `delete_resume(request)`. Creation uses `ResumeCreate(Draft)` plus required `id: Id`. Duplication accepts `id: Id, name: Short, variant: bool=False`. Copying accepts `version: int, sourceId: Id, sourceVersion: int, sectionIds: list[Id]`. Updates take `Update(version,draft)`. Both POST creation routes return 201, deletion returns an empty 204, and other successes return 200. Four focused tests passed across all seven routes, including conditional writes, master protection, section ordering, cursor isolation, photo checks, owner-scoped PDF/DOCX deletion and retry after a storage failure. The HTTP adapter also maps domain-level validation errors to structured 422 responses. Next task at this checkpoint was presets and settings.

### Design presets and settings Lambda

Created `backend/lambdas/ddg-presets-settings/lambda_function.py` and extended the batch tests. `lambda_handler(event,context)` routes to `list_presets(request)`, `create_preset(request)`, `delete_preset(request)`, `get_settings(request)` and `update_settings(request)`. Creation accepts `PresetRequest(name,template,design,sectionRules=[])` and returns a 201 `Preset` including a generated UUID and timestamp. Deletion uses the prior record and returns an empty 204. Settings default to system theme and grid layout, and successful fetch/update return 200. One focused test passed across all five routes, including validation and owner isolation. Next task at this checkpoint was the combined regression suite and final portal check.

### Batch verification

Python 3.13.13 passed **31 tests** across both suites (7 existing tests and 24 Batch 1 cases). The existing Starlette test client emitted one deprecation warning. The final suite also checked the 13 method/path and success-status pairs against the live FastAPI implementation, DynamoDB request shapes and transaction conditions, development-only CORS, and clean-process imports of all three handlers without FastAPI, Mangum, Starlette, Uvicorn or the legacy `ddg` package. New Lambda tests use memory stores and stubbed AWS clients.

From the repository root in PowerShell, the package search path below matches the backend working directory used by the local service and its import subprocess.

```powershell
$env:PYTHONPATH = (Resolve-Path -LiteralPath backend).Path
backend\.venv\Scripts\python.exe -m pytest -q
```

The live [localhost dashboard](http://localhost:3000/#/dashboard) displayed **Your resumes** in Chrome. Its HTML and proxied session endpoint both returned HTTP 200. The isolated smoke test created a blank Compact Professional resume and rendered its PDF; the temporary listeners on 3013 and 8013 exited. The pre-existing portal and in-memory backend kept their original processes on 3000 and 8000. A frontend process reads the new localhost-only configuration at its next start.

## Lambda event and response contract

Each folder exports `lambda_function.lambda_handler(event, context)`. Payload format is HTTP API 2.0. The named route supplies top-level `routeKey`, `pathParameters` and `requestContext.http.method`. With an absent or `$default` route key, supply `rawPath` and the HTTP method. All resource IDs must match the existing 1–80 character alphanumeric, underscore or hyphen pattern. The adapter prefers `rawQueryString`; `queryStringParameters` is the fallback. A request body is a UTF-8 JSON string or a base64 string with `isBase64Encoded=true`. Payloads with a content body have the same byte ceiling as the existing HTTP service.

API Gateway must validate token signatures, issuer and audience before invoking these functions. Invocation permissions must retain that trusted gateway boundary. The handler then checks the verified access token, expiration, client and single owner. Supply `DDG_CLIENT_ID` and `DDG_AUTH_OWNER_SUB` for authentication and `DDG_OWNER_SUB` for the existing storage partition and S3 prefix. `DDG_ORIGIN` is the exact authorized browser origin, `DDG_TABLE` is the DynamoDB table, and `DDG_BUCKET` is the private data bucket. The session handler needs no database or S3 client. API Gateway handles browser OPTIONS preflight. [AWS payload format](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-integrations-lambda.html) · [AWS JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)

Every result has `statusCode`, `headers`, `isBase64Encoded: false` and a string `body`. JSON results set `Content-Type: application/json`; 204 has an empty body. All results include `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` and `Vary: Origin`. Only the matching configured origin receives `Access-Control-Allow-Origin`.

| Status | Contract |
| --- | --- |
| 400 | Unsupported payload version |
| 401 | Missing or expired verified access token, wrong token type or wrong app client |
| 403 | Unauthorized sign-in subject or missing workspace/owner binding |
| 404 | Unknown method/path or missing record, subject to the existing idempotent resume DELETE behavior |
| 409 | Conditional-write conflict, pending photo, protected master, or confirmation required for cascade deletion |
| 413 | Request body ceiling or 320 KiB storage record limit exceeded |
| 422 | Invalid body, path or query, invalid cursor or invalid stored file. Pydantic validation uses `{"detail":"Invalid request.","fields":[{"path":["body","version"],"message":"greater_than_equal"}]}`. Other domain errors use `{"detail":"…"}`. |
| 500 | Unexpected service failure. Client receives a generic detail and logs contain the exception class. |

| Method and path | Body or query | Success |
| --- | --- | --- |
| GET `/api/session` | None | 200, workspace owner |
| GET `/api/resumes` | Optional `cursor` | 200, `Page[Resume]` |
| POST `/api/resumes` | `ResumeCreate` | 201, `Resume` |
| GET `/api/resumes/{resume_id}` | None | 200, `Resume` |
| PUT `/api/resumes/{resume_id}` | `Update` | 200, updated `Resume` |
| DELETE `/api/resumes/{resume_id}` | Optional boolean `cascade` | 204 |
| POST `/api/resumes/{resume_id}/duplicate` | `Duplicate` | 201, independent `Resume` |
| POST `/api/resumes/{resume_id}/copy-sections` | `CopySections` | 200, updated target `Resume` |
| GET `/api/presets` | Optional `cursor` | 200, `Page[Preset]` |
| POST `/api/presets` | `PresetRequest` | 201, `Preset` |
| DELETE `/api/presets/{preset_id}` | None | 204 |
| GET `/api/settings` | None | 200, `Settings` |
| PUT `/api/settings` | `Settings` | 200, `Settings` |

## Historical Batch 1 handoff

**Start with `backend/lambdas/ddg-revisions/lambda_function.py`.** Port the four revision operations from `backend/ddg/main.py` using the Batch 1 dispatch pattern, `RevisionRequest`, `Revision`, `RESUME#<id>` and `REVISION#<resume>#<id>`. Verify immutable create/replay, conflicting ID reuse, paginated list, detail and conditional draft restoration. The existing frontend branches from a revision through resume creation. Keep the public route contract at 40 operations.

| Remaining area | Work to resume |
| --- | --- |
| Six domains, 27 routes | `ddg-revisions` (4), `ddg-exports` (6), `ddg-originals` (5), `ddg-assets` (5), `ddg-import` (2), `ddg-backup-maintenance` (5). Port and verify exact file bytes, staged completion, bounded import, atomic backup restore and pending-upload cleanup. Reuse the existing storage key conventions and the deletion checkpoint. |
| Local routing | Add `backend/local_server.py` and update `scripts/ddg-local-backend.ps1` once all domains work. Preserve loopback binding, memory stores and local file transfer endpoints. |
| Production packages | Update `backend/requirements.txt`, `scripts/ddg-build-lambda.ps1` and `scripts/ddg-verify-lambda.py`. Package the common layer plus all nine Python 3.13 domains with Linux-compatible wheels. Verify cold imports and the child import worker from the packaged layer. |
| CloudFormation | Update `infrastructure/template.yaml` with the layer, nine functions, 40 route integrations, owner-scoped IAM, and SRP-compatible JWT/Cognito configuration. Keep current pool/client selection, stable workspace owner, retained storage and restricted origins. |
| Publishing and recovery | Update `scripts/ddg-upload-frontend.ps1`, `scripts/ddg-smoke.ps1` and `scripts/ddg-release.ps1` for CRA build output, provider settings and all Lambda artifacts. |
| Documentation and acceptance | Update `AGENTS.md`, `README.md` and the affected `docs/*`, including `docs/ddg-architecture.md`, `docs/ddg-deployment.md`, `docs/ddg-checklist.md`, and the user guide where behavior changes. Re-run both backend suites, frontend tests, SAM validation and package verification before cutover. |

Batch 1 is local and additive. The deployed stack continues using its existing Lambda and authorizer. The owner runs the production frontend build manually. A future AWS change requires explicit approval and Free account plan verification.


### Batch 2 port revisions

Created backend/lambdas/ddg-revisions/lambda_function.py with 4 operations. Ported existing validation and storage operations to the shared HTTP adapter. Verification pending the combined domain test suite.


### Batch 2 port exports

Created backend/lambdas/ddg-exports/lambda_function.py with 6 operations. Ported existing validation and storage operations to the shared HTTP adapter. Verification pending the combined domain test suite.


### Batch 2 port originals

Created backend/lambdas/ddg-originals/lambda_function.py with 5 operations. Ported existing validation and storage operations to the shared HTTP adapter. Verification pending the combined domain test suite.


### Batch 2 port assets

Created backend/lambdas/ddg-assets/lambda_function.py with 5 operations. Ported existing validation and storage operations to the shared HTTP adapter. Verification pending the combined domain test suite.


### Batch 2 port import

Created backend/lambdas/ddg-import/lambda_function.py with 2 operations. Ported existing validation and storage operations to the shared HTTP adapter. Verification pending the combined domain test suite.


### Batch 2 port backup-maintenance

Created backend/lambdas/ddg-backup-maintenance/lambda_function.py with 5 operations. Ported existing validation and storage operations to the shared HTTP adapter. Verification pending the combined domain test suite.


## Batch 2B local router and infrastructure checkpoint

Created backend/local_server.py with 40 routes, local file transport, strict localhost CORS and bounded request reads. Switched the local PowerShell launcher. Moved the retired implementation to backend/tests/legacy_ddg as a regression oracle and removed framework packages from production requirements. CloudFormation now declares the common layer and nine functions with separate roles and log groups. Packaging emits ten portable Linux ZIPs. Frontend publication uses CRA build output and an explicit configuration-before-build step. Combined final verification is in progress.
