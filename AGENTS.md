# Dynamic Document Generation (DDG)

- React and TypeScript live in frontend. The backend uses Python 3.13 domain Lambda handlers, shared ddg_common models and storage, and a loopback stdlib local server. infrastructure/template.yaml declares all cloud resources.
- Maintain Pydantic/Zod schema parity, conditional versions, immutable revisions and exact file bytes. Ownership comes from verified gateway claims and the stable workspace subject.
- Retired FastAPI code in backend/tests/legacy_ddg is a regression oracle. Production artifacts include ddg_common and the nine handler folders.
- Keep credentials and personal data outside committed code. Verify the AWS Free account, credits, service eligibility and explicit deployment approval before changing cloud resources.
- Run backend pytest, frontend typecheck/Jest/Playwright, SAM lint and Linux artifact verification for backend releases. Preserve source, ten Lambda ZIPs and checksums independently of AWS.
- The owner runs npm run build manually. Record phase completion and actual verification in docs/ddg-checklist.md and docs/ddg-phase-2-handoff.md.
