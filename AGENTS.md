# Dynamic Document Generation (DDG)

Read all ten pages of the verified specification in docs before making changes. Track implementation and verified outcomes in docs/ddg-checklist.md.

- Keep React in frontend, FastAPI in backend, and the entire deployable stack in infrastructure. Keep durable data in DynamoDB and private S3. Render every resume PDF in the browser.
- Maintain one versioned resume schema across Pydantic and Zod. Never infer resume claims. Preserve working drafts, immutable revisions and exact exported PDF bytes as distinct records.
- Keep source and release artifacts independent of AWS and exclude credentials and personal data. Obtain approval before provisioning, destructive changes or additional spending. Verify Free account plan eligibility and current credits before deploying.
- Run focused tests as features land. The owner asked to skip npm run build in this session.
