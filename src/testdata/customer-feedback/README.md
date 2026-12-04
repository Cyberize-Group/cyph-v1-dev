# Test data: customer feedback repair

Used only by tests in `src/__tests__/customer-feedback/`. Nothing in the app imports this folder.

| File | What it is |
|---|---|
| `audit-rehearsal.json` | Audit pages and dispatch-claim answers returned by a local disposable database during `scripts/customer-feedback/rehearsal.mjs`. Synthetic accounts only (`@rehearsal.invalid`). Regenerate with `--fixture src/testdata/customer-feedback/audit-rehearsal.json` |
| `auditDescribe.main-ebb8c6b.ts` | A verbatim copy of `src/components/admin-portal/auditDescribe.ts` as it is on the certified `main` (`ebb8c6b`). It lets a test show how the certified build's wording code reads a database that already has migration 0072 |
