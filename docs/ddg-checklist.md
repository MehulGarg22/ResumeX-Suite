# DDG implementation and verification

## Compact resume rows — 9 December 2026

- Refined list density, thumbnail centering, title/metadata hierarchy and subtle
  whole-row hover border. Removed the large colored clickable-area hover fill.
- Added explicit Open beside secondary actions; phones place Open at the left of
  a separate action bar. Desktop and 375px browser inspection/menu opening passed.
- Typecheck passed. Presentation-only change; no production build or AWS update.

## 20-day Trash and responsive action follow-up — 9 December 2026

- Implemented and deployed recoverable Trash, master caution, typed permanent
  confirmation, safe branch detachment, Empty Trash and scheduled full-cascade purge.
- Updated responsive list alignment, action placement, phone sheet reliability and
  removed visible resume-name option headings. Local state preserved.
- Typecheck, 55 backend tests, six focused frontend tests, SAM lint and ten Linux
  artifacts verified; live lifecycle acceptance and final 44-route/nine-Lambda
  smoke passed. Account remains ACTIVE FREE with remaining credits.
- See [release report](ddg-trash-release.md) for exact commands, compatibility,
  deployment details, verification limits and private artifact locations.
- No frontend production build or public frontend deployment was run.

## Resume action menu overlap fix — 9 December 2026

- Replaced independent row details/dropdowns with one selected action surface in
  the dashboard. Desktop popup renders outside row stacking contexts, stays within
  viewport edges and flips above the trigger when needed; phone uses a bottom sheet.
- Menus close after selection, on outside pointer/Escape, desktop scroll, resize
  and library filter/data changes. Keyboard arrow/Home/End navigation skips disabled
  actions; Escape restores trigger focus. Phone sheet supports backdrop/close/Escape.
- Consistent action icons, separated destructive action and explicit explanation
  when a master cannot be deleted while associated branches remain. Removed
  duplicate branch/duplicate shortcuts within tree actions and retired dropdown CSS.
- Typecheck and three focused action-menu tests passed. Browser verified desktop
  popup, Escape/toggle dismissal, 390px phone sheet and separate deletion confirmation.
  Cancel preserved the existing resume. No production build, AWS changes or broad tests.

## Responsive workspace review — 9 December 2026

- Added phone/tablet hamburger navigation with library, appearance, sign-out and
  library backup access. Dialog supplies focus containment, Escape/close and
  focus restoration; desktop controls/sidebar remain available on wide layouts.
- Added mobile editor options for revisions/history/import/copy/variants; Save
  and Download remain in the toolbar. Narrow layout gives save status its own
  row; inputs/variant selector fit the available width. Navigating home from the
  editor now saves first and stays in place if saving fails.
- Mobile buttons have 44px minimum height, forms use 16px input text, certification
  choices use two columns on narrow phones, and dialogs constrain their own scroll.
  PDF preview retains fit/zoom/page navigation and has an expanded dialog fallback
  when native fullscreen is unavailable or rejected. PDF page geometry unchanged.
- Visually checked library at 320/390/768/1024/1440px widths and editor/PDF at
  320/390/768/1440px plus 844x390 landscape: no page-level horizontal overflow.
  Sign-in checked at 320/390/768/1440px and signup/design at 320px. Opened mobile
  navigation, backup and editor-options dialogs; exited/reopened local session.
- Typecheck passed and local development compilation reported no issues. Used
  focused browser inspection rather than broad test suites; no production build,
  AWS changes, new packages or resume content edits. Physical-device/browser-engine
  coverage remains outside these viewport checks; fullscreen fallback not exercised
  on a physical iOS device.

## Library action cleanup — 9 December 2026

- Kept a single New resume and Import resume action in the library header.
  Removed sidebar duplicates and the extra empty-library creation button.
  Template selection remains in the New resume dialog. Source/diff inspection
  only for this static JSX cleanup; no build, test suite, data or AWS changes.

## Authorized local-to-cloud resume transfer — 9 December 2026

- Verified the requested account's Cognito subject against the deployed storage
  mapping and confirmed the AWS Free plan/credits before transferring data.
- Imported one local resume with the existing merge restore handler. Cloud
  read-back matched the validated source; existing cloud records and local copy
  were unchanged. No local attachment/revision files existed to transfer.
- Saved a portable ZIP in the existing private data bucket with AES256 encryption,
  SHA256 verification and conditional creation. Private snapshot, archive and
  receipt are excluded from Git under `.ddg-artifacts/private-backups/`.
- No application build, infrastructure change or test suite was needed.

## Compact account page and explicit deletion confirmation — 9 December 2026

- Permanent deletion of resumes, saved PDFs, originals, saved designs and
  abandoned uploads requires an explicit in-app confirmation. The popup includes
  an irreversible-action warning, Cancel and a red Delete permanently button.
  Cancel, close and Escape preserve the item; notifications never authorize deletion.
- Removed the 42rem story minimum and excessive account-form/illustration margins.
  Short windows use smaller artwork; forms retain natural scrolling when needed.
- Local sign-in page visually checked at 1280x720: document 1280x720, no vertical
  or horizontal overflow. Opened and cancelled the actual resume deletion popup;
  existing resume remained present. No data was deleted for this visual check.
- Typecheck and only the four notification/confirmation tests passed. No broad
  suites, production build, AWS changes or dependency installation performed.

## Accounts, startup and notifications — 9 December 2026

- One initial HTML loading surface remains mounted through session restoration
  and workspace hydration. No second React startup animation replaces it.
- Existing us-east-1 Cognito pool/client reused without modifying either shared
  resource. Added full-name/email registration, email confirmation/resend,
  password recovery/reset, and retained first-password/MFA challenges.
- Visible sign-out in workspace headers, including mobile. Editor saves before
  signing out; failed saves leave the editor open. Local mode has explicit exit
  and reopen controls and keeps its development workspace.
- New accounts map to validated `tenant-<Cognito sub>` workspace keys. The legacy
  owner mapping is preserved. Workspace identity never comes from request bodies.
- CloudFormation updates existing domain IAM namespace permissions and all nine
  function environments. Shared execution roles can access the DDG tenant
  namespace; each handler enforces the caller's individual workspace boundary.
- Native alert/confirm calls removed from frontend source. Sign-out and success
  notifications use the Studio toast, six-second timeout, close button, polite
  announcements and reduced-motion styling. Destructive choices use the existing
  accessible in-app dialog and require explicit confirmation.
- Typecheck passed; Jest 6 suites / 23 tests passed; pytest 48 passed (one existing
  Starlette deprecation warning). SAM lint and Linux artifact verification passed.
- Focused Playwright regression passed on isolated ports 3016/8016: startup,
  signup fields, local exit/reopen, zero native dialogs, manual toast dismissal
  and automatic dismissal after six seconds. Existing workspace stayed running.
- AWS Free plan ACTIVE, USD 199.730307 remaining before deployment, expiration
  28 February 2027. No account upgrade, new service or dependency installation.
- Reviewed change set `ddg-private-workspaces-20261209` completed UPDATE_COMPLETE.
  API template unchanged (dependency-only change); no table/bucket/Cognito replacement.
- All 40 live route/JWT/CORS checks and nine Lambda cold-import probes passed.
  Direct Lambda tenant acceptance checked DynamoDB CRUD, S3 upload/completion,
  exact-byte download, cross-account denial, cleanup and unchanged owner records.
  These admin-invocation checks supplement gateway authentication checks; no fake
  token was accepted by API Gateway and no real signup emails were sent for tests.
- Ten portable Lambda ZIPs and `private-workspaces-sha256.txt` remain under
  `.ddg-artifacts`; previous layer/template retained in private-backups.
- No npm production build, Git push or frontend publication was performed.

## Studio and loading-state verification — 9 December 2026

- Studio sign-in, library rail and editor section navigation visually inspected.
- Certification Grid/Rows/Compact/Bubble controls are present in Content and Design.
  Three/four-column PDF rendering and wrapping were checked using synthetic data;
  focused tests cover exact widths, control callbacks, spacing bounds and schema.
- Startup, resume, PDF, import, backup, history, designs and operation loaders share
  accessible status text, theme-aware styling and reduced-motion behavior. The
  pre-React boot state is also styled; slow-operation timers are tested/cleaned up.
- 375px startup, library and editor checks showed no horizontal overflow.
- Typecheck passed. Jest: 5 suites / 18 tests passed. Pytest: 46 passed, one existing
  dependency warning. No production build or new frontend dependencies.
- Existing backend layer updated through CloudFormation (UPDATE_COMPLETE); 40
  route/JWT/CORS checks and nine Lambda probes passed. New schema fields were
  accepted in cloud without mutating a record. Free plan remains ACTIVE, with
  USD 199.730307 remaining and expiry on 28 February 2027. No new AWS services.
- Local backend refreshed with exact resume/preset/settings preservation and four
  HTTP 200 workspace endpoint checks. Temporary preview servers stopped. Source,
  Lambda ZIPs, rollback layer and checksums remain independently available locally.
- Owner still needs to push the frontend to GitHub for Netlify publication.

## Resume tree and master management — 9 December 2026

Implemented a local Tree view, safe forest construction, ancestor-preserving
search/archive filters, track colors/chips, collapse controls, branch metadata and
existing action menus. Shared company-branch creation preserves direct-to-master
linkage and adds company/role/job-description fields. Editor navigation includes
family context, parent jumps and reviewed section pulls from a refreshed master.

Typecheck exit 0; Jest 3 suites / 14 tests passed (20.824 s). This batch made no
backend Python/schema or infrastructure changes and added no cloud resources or
paid services. No build or E2E sweep. Browser accessibility and narrow-screen
acceptance remain unverified.

## Authoring upgrade — 9 December 2026

Implemented resizable editor/preview panels, simplified rich bullet authoring,
optional details with filled/hidden counts, paste-to-bullets conversion, year-only
dates, save confirmation toasts, shared platform pictograms, PDF link indicators,
education containment, certification overrides and optional section item spacing.
The ATS audit includes checklist scoring, categories, PDF text extraction and
heuristic overlap/clipping warnings.

Typecheck passed (exit 0); Jest: 3 suites, 14 tests passed; pytest: 46 passed with
one existing dependency deprecation warning. The owner authorized the narrow
backend legacy-contract test update for the optional schema extension. No build,
new dependencies, infrastructure changes or AWS deployment. Browser accessibility,
375px layout and visual PDF acceptance remain unverified. Updated backend schema
must be deployed before using item-spacing overrides on the production frontend.

## Netlify CORS correction — 6 December 2026

CloudFormation reached UPDATE_COMPLETE after adding the exact Netlify origin to
API Gateway and private S3 CORS. The Free plan remained active with USD 199.74
credits. All 40 Netlify route preflights and JWT boundary checks passed; all nine
Lambda runtimes started and rejected unauthenticated probes. An untrusted origin
received no CORS permission. SAM lint and PowerShell parsing passed. No frontend
build was run. Signed-in data-changing acceptance remains a separate check.

## Nine-function AWS deployment

On 6 December 2026, the active Free account held USD 199.74 in remaining credits and expired on 28 February 2027. The authorized backend change set completed with UPDATE_COMPLETE in ap-south-1. The existing workspace and external Cognito parameters were retained. All nine deployed Python 3.13 runtimes passed owner-scoped read or synthetic import checks, including the real Linux DOCX subprocess. Forty explicit HTTP API routes enforced JWT authorization and allowed the configured browser origin. All five owner records matched the pre-deployment snapshot, and both archived/original S3 PDFs matched their recorded SHA-256 checksums. The public Cognito client supports SRP and refresh tokens. Frontend production settings were generated into the ignored local environment file. The owner runs the frontend production build and upload separately.

| Phase | Verification |
| --- | --- |
| Preflight | All 10 PDF pages and sections 01–21 reviewed. The workspace copy matched the attachment by SHA-256. |
| Renderer | Chrome verified six templates, both paper sizes, searchable text and links, manual section breaks, and multipage two-column output. A sample Compact Professional resume rendered cleanly on one A4 page. |
| Cloud foundation | CloudFormation created `ddg-stack` in Mumbai through the verified Free account. Cognito rejected the initial tag format. The failed attempt left no live application resources, and provisioning succeeded with the corrected tag value. |
| AWS boundaries | Verified Cognito Lite and classic hosted login with admin-only users, the public authorization-code client, exact CloudFront callback/logout URLs, on-demand DynamoDB with deletion protection, a deployed CloudFront distribution, and private SSE-S3 buckets. CORS preflight, API rejection without authentication, and Amazon Linux Lambda startup passed. |
| AWS owner | Cognito accepted the single-owner invitation. The stack update bound Lambda to that Cognito subject and restricted its DynamoDB partition and S3 prefix to that owner. The public-boundary checks passed again after the update, and the AWS account remained on its active Free plan. |
| AWS originals and versions | CloudFormation updated the Lambda, API, and role in the existing Free account stack without replacing any resource. AWS read-back verified the migrated draft, revision, archived PDF metadata, and original metadata in DynamoDB. Both S3 PDFs matched their local SHA-256 checksums. The deployed original-file endpoint rejected unauthenticated access. |
| AWS API routes | All 40 production FastAPI method/path pairs match the SAM transform and the live API Gateway routes. CloudFormation updated the API and its Lambda invocation permissions in place. Live JWT enforcement, browser preflight, unregistered-route rejection and Lambda startup passed. Seven backend and six Chrome regression tests passed. |
| AWS website | The production frontend was uploaded to private S3 and published over CloudFront HTTPS. Chrome loaded the static app, runtime configuration, PDF worker, and attribution, then reached the hosted Cognito password form. Direct anonymous access to the S3 origin returned HTTP 403. |
| Existing Cognito sign-in | DDG’s live OAuth redirect opens the supplied `us-east-1` app client's email-first login. API Gateway uses that pool and client, and Lambda maps its verified owner to the existing S3 and DynamoDB workspace. The original app client settings were preserved. Backend regression tests verified that the new identity can read an existing resume and the previous identity is rejected. |
| Resume editor | TypeScript and five Vitest tests passed. Six Chrome tests passed, including blank Compact Professional creation, mobile layout, offline recovery, save conflicts, axe WCAG-tagged scans, and keyboard dialog navigation. |
| Records and imports | Seven backend tests passed, covering conflicts, variant and revision isolation, exact file bytes, replay, authorization, backup collision handling, DOCX review, and byte-for-byte PDF and DOCX original restoration. Chrome verified that importing a rendered DDG PDF retains its exact source in Original files. |
| Dependencies | npm audit and Python advisory checks reported no known vulnerabilities for the pinned dependency sets. Bundled notice and license inventory generated from the lockfiles and vendored fonts. |
| Project recovery | Git history, source ZIP, Linux x86-64 Lambda ZIP, compiled frontend ZIP, and SHA-256 checksums are preserved locally. The verified Lambda ZIP contains 2,901 files and eight x86-64 ELF extensions. Deployment-specific runtime configuration is generated from stack outputs. |

## Windows preflight

Verified Node.js 22.14.0, npm 10.9.2, Git 2.40.1, AWS CLI 2.34.48 and SAM CLI 1.165.0. Installed signed Python 3.13.13 with approval and created a project virtual environment. SAM's bundled Python also reports 3.13.13 and lacks `venv`. The owner authenticated the local `ddg` profile through AWS console sign-in.

## Acceptance still pending

- Sign in with the linked DDG owner account and run signed-in AWS acceptance, including the Lambda document-import worker.
- Finish the full field/control matrix and assess accessibility beyond the automated dashboard/editor and keyboard-dialog checks. Verify live-account persistence, restore and redeployment acceptance.
- Keep a verified copy of the portable archive in a second independent owner-controlled location. A live second-account exercise requires its own approval.
- The pinned Starlette test client emits one deprecation warning about its test-only HTTP client. It does not affect the Lambda dependency set.


## Backend conversion

The production source now uses nine Python domain functions, a common layer and 40 routes. The local launcher uses the stdlib router. SAM lint passed and ten Linux packages passed source, CRC, size and ELF architecture checks. Final router and browser results are recorded in the phase handoff. Production build, AWS deployment and Linux cold-start acceptance remain owner-controlled release steps.

Final conversion checks passed with 46 backend tests, 14 frontend unit tests and seven Chrome workflows on localhost:3000. All 40 template bindings match the Python routes. SAM lint and ten-artifact verification passed. PowerShell scripts parsed successfully. The production frontend build and AWS/Linux cold-start acceptance remain pending by owner instruction and local runtime availability.
