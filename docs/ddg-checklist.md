# DDG implementation and verification

| Phase | Verification |
| --- | --- |
| Preflight | All 10 PDF pages and sections 01–21 reviewed. The workspace copy matched the attachment by SHA-256. |
| Renderer | Chrome verified five templates, both paper sizes, searchable text and links, manual section breaks, and multipage two-column output. |
| Cloud foundation | SAM lint passed. Cloud creation has conditional owner approval. Verification is pending because AWS CLI could not find the authorized `ddg` profile. |
| Resume editor | TypeScript and five Vitest tests passed. Five Chrome tests passed, including mobile layout, offline recovery, save conflicts, axe WCAG-tagged scans, and keyboard dialog navigation. |
| Records and imports | Six backend tests passed, covering conflicts, variant and revision isolation, exact file bytes, replay, authorization, backup collision handling, and DOCX and invalid-file review. Chrome verified import of a rendered DDG PDF. |
| Dependencies | npm audit and Python advisory checks reported no known vulnerabilities for the pinned dependency sets. Bundled notice and license inventory generated from the lockfiles and vendored fonts. |
| Project recovery | Git history, source ZIP, Linux x86-64 Lambda ZIP and SHA-256 checksums are preserved locally. The verified Lambda ZIP contains 2,901 files and eight x86-64 ELF extensions. The compiled frontend is pending the owner's separate build. |

## Windows preflight

Verified Node.js 22.14.0, npm 10.9.2, Git 2.40.1, AWS CLI 2.34.48 and SAM CLI 1.165.0. Installed signed Python 3.13.13 with approval and created a project virtual environment. SAM's bundled Python also reports 3.13.13 and lacks `venv`. AWS STS initially returned `NoCredentials` and later reported that the selected `ddg` profile did not exist.

## Acceptance still pending

- Verify the actual Free plan, credits and regional eligibility. Deploy the stack, configure the sole Cognito user, upload the front end after compilation, and run authenticated and unauthorized AWS smoke checks.
- Verify actual Lambda imports under Amazon Linux 2023. Windows packaging checks verify the archive and native binary architecture.
- Finish the full field/control matrix and assess accessibility beyond the automated dashboard/editor and keyboard-dialog checks. Verify live-account persistence, restore and redeployment acceptance.
- Keep a verified copy of the portable archive in a second independent owner-controlled location. A live second-account exercise requires its own approval.
- The pinned Starlette test client emits one deprecation warning about its test-only HTTP client. It does not affect the Lambda dependency set.
