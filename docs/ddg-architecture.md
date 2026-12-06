# Architecture and API

The React/Vite frontend is distributed through CloudFront using a private S3 REST origin and origin access control. Hash routes keep all page navigation in the application shell. Hashed JS, CSS, and font assets use long cache lifetimes. Runtime configuration and entry HTML have their own cache policies. The PDF is produced by React PDF, and PDF.js displays that Blob.

The account-independent Python application runs in one x86-64 Python 3.13 Lambda behind API Gateway HTTP API. JWT claims come from the API Gateway authorizer. The API checks the designated owner sub, token type, expiration, and access-token scope. Deployment uses Cognito Lite classic hosted UI with code and PKCE. DynamoDB is the persistent record store. Private S3 stores exact exported PDFs, original PDF or DOCX files, and uploaded photos. Logs retain request ID, status, and latency for seven days.

## Records and consistency

| Partition key | Sort key | Record |
| --- | --- | --- |
| `USER#<cognito-sub>` | `RESUME#<id>` | Editable draft including master reference and concurrency version |
| Same | `REVISION#<resume>#<id>` | Immutable schema, template, renderer, content, and design snapshot |
| Same | `EXPORT#<resume>#<id>` | Filename, label, PDF size, page count, SHA-256, revision ID, upload status |
| Same | `ORIGINAL#<resume>#<id>` | Original filename, media type, size, SHA-256 and upload status |
| Same | `ASSET#<id>` | Immutable photo ID, hash, media type, size, status |
| Same | `PRESET#<id>` | Named design and template |
| Same | `SETTINGS` | Appearance and library layout |
| Same | `RESTORE#<file-record-key>` | Temporary restore upload registration |

Records are limited to 320 KiB of UTF-8 JSON plus DynamoDB keys and numeric version. Queries use sort-key prefixes and opaque-to-the-UI continuation values. Save operations use conditional version checks. Save conflicts are visible, with the option to keep locally recovered content or reload the cloud draft. The browser keeps unsaved edits in owner-scoped storage and clears those recovery keys on sign-out.

Presigned upload URLs expire after three minutes and use a unique key, signed size/type/SHA-256, and an enforced create-only write. Completion checks current size, checksum and file signature. Failed uploads can be retried with the same ID and bytes. Stored object paths derive from owner, record ID, and media type. Photos referenced by drafts and revisions are retained. Completed archived PDFs preserve their original bytes and have independently editable labels.

Imports are capped at 2 MiB and use a subprocess with a bounded duration, PDF page/stream limits, and DOCX central directory checks. Lambda additionally limits subprocess memory and CPU. Import retains unclassified source text and requires review before applying results. PDF image-only content can be entered manually or pasted from another source.

Backup restoration checks archive paths, record references, limits, IDs, and checksums. Files are staged in S3 first. The API validates every staged object before applying the metadata atomically in DynamoDB. The bundled restore path accepts up to 85 records, a 1.75 MB manifest, a 64 MiB ZIP, and 96 MiB of expanded data. Merge preserves current matching records. Replace applies incoming drafts and settings to matching IDs. Revisions and exported object bytes remain immutable. The backup never assigns ownership from archive data.

## API routes

| Operation | API |
| --- | --- |
| Session and settings | `GET /api/session`, `GET/PUT /api/settings` |
| Drafts | `GET/POST /api/resumes`, `GET/PUT/DELETE /api/resumes/{id}`, `POST …/duplicate`, `POST …/copy-sections` |
| Revisions | `GET/POST …/revisions`, `GET …/revisions/{id}`, `POST …/revisions/{id}/restore` |
| Exact PDFs | `GET/POST …/exports`, `PATCH/DELETE …/exports/{id}`, `POST …/complete`, `GET …/download` |
| Originals | `GET/POST /api/resumes/{id}/originals`, `DELETE …/originals/{id}`, `POST …/complete`, `GET …/download` |
| Photos | `GET/POST /api/assets`, `POST …/{id}/complete`, `GET …/{id}/download`, `DELETE …/{id}` for pending uploads |
| Presets | `GET/POST /api/presets`, `DELETE /api/presets/{id}` |
| Import | `POST /api/import/text`, `POST /api/import/file` |
| Backup | `GET /api/backup/manifest`, `GET /api/backup/{collection}`, `POST /api/backup/stage`, `POST /api/backup/restore` |
| Upload cleanup | `POST /api/maintenance/abandoned-uploads` |

List responses contain `items` and `cursor`. Errors include a brief message and may include validation paths. Production OpenAPI and development file routes are inactive.
