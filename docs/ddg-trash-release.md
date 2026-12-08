# Trash lifecycle and responsive actions — 9 December 2026

## Delivered behavior

- Move to Trash preserves the resume, revisions, original files, PDF exports and
  master links for 20 days. Restore retains the prior archive state.
- Master removal shows its name and linked branches in a caution dialog. Permanent
  removal requires typing the exact name and acknowledging branch detachment.
- Trash has its own count, deletion date, remaining-day warning, Restore and
  permanent-delete controls. Empty Trash requires a separate acknowledgment.
- Trashed editor URLs show recovery controls instead of an editable draft.
- Active/list/grid/tree menus share one selected action surface. The visible
  “<resume> options” headings were removed. Desktop menus are portalled and
  clamped to viewport edges; phones use a closable native-dialog sheet portalled
  into the document body. Height-only mobile viewport changes keep the sheet open.
- List thumbnails/titles align left, desktop actions stay at the right, and narrow
  rows place actions below the content. Trash dialog buttons wrap at narrow widths.
- A branch whose master is purged can keep its unsaved edits during conflict
  resolution while accepting the server's detached parent association.

## APIs and cleanup

| Operation | Route |
| --- | --- |
| Recoverable removal | `POST /api/resumes/{resume_id}/trash` with `{version}` |
| Restore | `POST /api/resumes/{resume_id}/restore-trash` with `{version}` |
| Permanent removal | `DELETE /api/resumes/{resume_id}?cascade=true&permanent=true&detachBranches=true&version=...` |
| Empty Trash | `DELETE /api/resumes/trash?confirmed=true` |
| Owner-scoped cleanup | `POST /api/maintenance/trash` |

Legacy direct DELETE retains its existing permanent-delete semantics and cascade
safeguards for API compatibility. The current UI always uses POST `/trash` for
recoverable removal. Surviving branches become standalone on permanent master purge.

Optional `deletedAt`/`purgeAt` belong only to Resume and must be paired exactly
20 days apart. Normal records omit them; Draft cannot set them. Existing backup
ZIPs remain compatible, and new backups preserve trash state/deadlines. Separately
created backup ZIPs retain their independent contents after a resume is purged.

Expired records are cleaned on resume listing and by the existing maintenance
Lambda daily at 03:15 UTC / 08:45 IST. Expiration is eligibility at the exact
deadline; physical cleanup occurs on the next listing or scheduled pass. No
DynamoDB TTL assumption. A conditional purge lock and parent transactions prevent
new branches/files/revisions racing a purge. Retry journals retain S3 keys in
chunks of at most 128, including a second cleanup after pending upload URL expiry.
Failures remain retryable instead of losing cleanup intent.

Tenant registry rows use the existing table's `DDG#TENANTS` partition. API ownership
comes from authenticated claims, never client-supplied owner IDs. Scheduled cleanup
accepts only the expected EventBridge event/rule ARN. Invocation permission is
restricted to that rule and account. No new table, bucket or Cognito pool was added.

## AWS release

Verified ACTIVE FREE, USD 199.730307 remaining credits, expiration 28 February 2027
(the shorter account period previously accepted by the owner). The account was
not upgraded. Services stay within the existing serverless architecture plus one
daily EventBridge Rule; credits/usage must still be monitored, not assumed unlimited.

First feature change set: `samcli-deploy1796764040` — UPDATE_COMPLETE.
Final bounded-journal layer change set: `samcli-deploy1796765167` — UPDATE_COMPLETE.
Review found no changes to the data table, data/frontend buckets or Cognito pool.
The final update changed the shared layer and dependent Lambda references only;
API/rule/permission changes were dependency propagation.

Private deployment templates, change-set receipts, ten standalone Linux ZIPs,
SHA-256 manifests and previous Lambda rollback ZIPs are under `.ddg-artifacts/`
(gitignored, independently of AWS). Final shared-layer ZIP SHA-256:
`a0c995fb402c37373e9df9e2009c8f78324ee6cad5810ff86d5ae97bb819efb7`.

## Verification actually run

```powershell
# frontend directory — no production build
npm.cmd run typecheck
$env:CI='true'
npm.cmd test -- --watchAll=false --runInBand --runTestsByPath src/components/resumes/ActionMenu.test.tsx src/components/resumes/TrashDialog.test.tsx src/components/resumes/useDraft.test.tsx
# backend directory
.\.venv\Scripts\python.exe -m pytest -q
# repository root
sam validate --lint --template-file infrastructure/template.yaml
./scripts/ddg-build-lambda.ps1
./backend/.venv/Scripts/python.exe scripts/ddg-verify-lambda.py
./scripts/ddg-deploy.ps1 -Profile ddg -Region ap-south-1 -ApprovedFreeAccount -PrepareChangeSet -TemplateFile .ddg-artifacts/trash-final-template.json
# Reviewed the prepared change set before executing its exact ARN using AWS CLI.
./scripts/ddg-smoke.ps1 -Profile ddg -Origin https://resumexsuite.netlify.app -ProbeLambda
```

- TypeScript: exit 0. ActionMenu: 3 passed; TrashDialog: 2 passed; useDraft: 1
  passed on focused rerun after correcting its fixture to match API schema order.
  Existing five model tests also passed during the initial Trash implementation.
- Backend: `55 passed, 1 warning` (existing Starlette/httpx deprecation).
- SAM source and scoped deployment templates: valid.
- Packaging: `Verified nine function ZIPs, shared Linux x86-64 layer and 44 routes.`
- Live acceptance in a disposable tenant: trash/restore, exact PDF bytes, edit
  rejection, scheduled expiry cascade, surviving branch detachment, on-demand
  purge and Empty Trash passed. Existing owner's cloud records compared unchanged;
  disposable tenant/test objects removed. One immediate postdeployment request
  returned 500; replay and the subsequent full lifecycle passed without code or
  configuration change. Its cause was not conclusively established.
- Final deployment boundary smoke: 44 JWT routes/CORS/unregistered route plus
  nine successful Lambda authentication-rejection probes.
- Browser checks: 320/375/768/1440 widths, sheet/menu visibility and Rename opening,
  no page-width overflow at narrow widths, deletion confirmation/cancellation.
  Earlier 375px synthetic trash/restore check passed. These are sampled responsive
  checks, not a claim of testing every physical device.
- Local state checkpointed privately before backend refresh. The original
  `full stack` resume remains unchanged at version 333.

## Changed source areas

Backend `ddg_common/{models,storage,http_utils,trash}.py`, resumes and maintenance
handlers, local router, lifecycle/legacy contract tests; frontend Resume schema,
Dashboard, EditorRoute, editor design/variant selectors, TrashDialog, ActionMenu,
Dialog, useDraft and studio styles/focused tests; infrastructure template;
deployment/smoke/artifact-verification scripts; checklist and handoff documentation.

The frontend source is ready for the owner's GitHub/Netlify release. No frontend
production build, push or Netlify deployment was performed. Netlify must publish
the new source before the public site shows these UI fixes.

Official references consulted for the scheduled cleanup:
[CloudFormation EventBridge Rule](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-events-rule.html),
[Lambda resource permissions](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-use-resource-based.html),
[EventBridge pricing](https://aws.amazon.com/eventbridge/pricing/).
