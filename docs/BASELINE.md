# CIA SOFT POS — Unified Baseline v1.0

**State:** Integration preparation in progress.  
**Do not treat this as a production release or a completed code merge.**

## Scope

- Include CIA POS LITE and CIA POS BACKEND.
- Keep CIA HDM Adapter separate and unchanged.
- Validate in Preview/browser before considering APK or Production.

## Git references

| Project | Source branch | Notes |
|---|---|---|
| CIA POS LITE | `feature/backoffice-foundation` | Current documented POS + Back Office implementation |
| CIA POS BACKEND | `feature/backend-foundation` | Current documented API foundation and Preview database work |
| CIA POS LITE integration docs | `integration/unified-pos-baseline-v1` | This isolated documentation branch |

The source feature branches are not merged into one repository. Their histories are independent and previously diverged from their respective `main` branches. Do not merge to `main` as a shortcut.

## What is established by project documentation

### POS LITE
- React 19 / Vite 8 / Capacitor 8.
- POS status reports catalog and branch-stock loading through Backend API.
- POS status reports Back Office pages for stock, sales and supplies.
- POS status says a sale requires fresh stock validation before backend confirmation.

### POS BACKEND
- Node.js 22+, TypeScript, Vercel Functions, PostgreSQL/Neon, Prisma and Zod.
- Versioned API prefix: `/api/v1`.
- Auth, restaurants, branches, users, categories, products and classifiers are documented.
- Preview database migration `20261202003000_initial_core` was reported applied with schema health successful.
- Auth and tenant-isolation checks were reported successful in Preview.
- Some restaurant/branch CRUD handlers were explicitly documented as implemented but not yet runtime-tested.

## Current integration checkpoint

- Isolated branch created: `integration/unified-pos-baseline-v1`.
- Added `docs/INTEGRATION_CONTRACT.md` as a draft contract.
- No application source files were changed.
- No backend repository files were changed.
- No Production, `main`, Vercel configuration, database schema, or HDM Adapter changes were made.
- No build or end-to-end test was run from this environment.

## Required next work

1. Inspect exact POS API service calls and Backend route handlers locally.
2. Reconcile all endpoint paths and payload schemas.
3. Configure one environment-specific API base URL without hardcoded Preview URLs.
4. Run Frontend build and Backend typecheck.
5. Run browser Preview checks for login, catalog, stock, Back Office and sale confirmation.
6. Verify transaction/idempotency behavior for sales and stock.
7. Only after successful checks, tag a verified baseline and consider a reviewed PR.

## Known limitation

The current project status documents are not enough to prove that every Back Office page and every inventory/sales endpoint works end-to-end. The baseline remains **integration preparation**, not **release-ready**.
