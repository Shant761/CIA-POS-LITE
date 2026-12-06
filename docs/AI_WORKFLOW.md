# AI Engineering Workflow — CIA POS LITE

> This file is the operating guide for AI coding agents. Read it before changing code.
> Keep it synchronized with the backend guide in `CIA-POS-BACKEND/docs/AI_WORKFLOW.md`.

## 1. Project operating rules

- Current pilot priority: **Retail / store mode**. Do not expand restaurant or food-court scope unless explicitly requested.
- Work on the existing branches only:
  - Frontend: `feature/backoffice-foundation`
  - Backend: `feature/backend-foundation`
- Validate in **Vercel Preview** and the Preview database only.
- Never change Production, Production environment variables, or Production database as part of routine debugging.
- Browser-only debugging does not require an APK. Build an APK only when the task explicitly concerns Android packaging or device validation.
- Do not change authentication, passwords, reset data, or unrelated features unless the task explicitly requires it.
- Make the smallest change that addresses a demonstrated cause. Preserve existing working behavior.
- Never report a deployment as verified just because a commit was pushed or a build started.
- Never report an end-to-end fix until the relevant Preview deployment is READY and the user-visible test has passed.

## 2. The no-loop debugging method

Follow this sequence for every defect. Do not jump directly to speculative code changes.

1. **Reproduce and scope** — record the exact screen, action, error text, environment, and affected feature.
2. **Trace the request** — identify the frontend caller, HTTP method/path/query, required headers, expected response, backend route, Prisma query, and database objects involved.
3. **Inspect evidence before editing** — use browser-visible behavior, Back Office diagnostics, API response/status, Vercel deployment/build logs, GitHub Actions logs, Prisma schema and migration history. Separate facts from hypotheses.
4. **Name one root cause** — state what evidence proves it. If not proven, keep it labelled as a hypothesis and gather the next smallest piece of evidence.
5. **Make one narrow fix** — avoid unrelated refactors and avoid changing multiple layers without a reason.
6. **Deploy Preview** — verify the exact commit and branch in Vercel. Wait for state `READY`; inspect build logs if it fails.
7. **Verify in layers**:
   - Database schema and migration state, when relevant.
   - Backend health/connectivity.
   - The exact API endpoint and its required parameters.
   - The Back Office or POS browser flow that originally failed.
   - Android installation and the exact device flow, only when Android is in scope.
8. **Close the loop** — record the verified result, commit/deployment, remaining uncertainty, and next test. If any layer is unverified, say so plainly.

Do not repeat a failed test without changing the condition that caused it. Do not assume an HTTP 200 means success: validate JSON/content type and the expected payload shape.

## 3. CIA SOFT Diagnostics in Back Office

Open the Back Office Preview and sign in as an account with `OWNER` or `ADMIN` role. The diagnostics sections are read-only and are intended to replace guesswork with observable evidence.

### Database Diagnostics

Navigation: **Диагностика БД**

Backend endpoint: `GET /api/v1/system/database-schema`

It reports:
- Actual PostgreSQL public tables and columns.
- Column types, nullability and defaults.
- Primary/foreign-key constraints and indexes.
- Prisma migration history.
- Missing Prisma tables/columns compared with the actual database.

Interpretation:
- A missing model column is a concrete schema mismatch.
- `_prisma_migrations` history and Prisma CLI migration status are related evidence, but still verify the actual column when a runtime error names one.
- The diagnostics endpoint must never apply migrations or mutate business data.

### API Health & Backend Connectivity

Navigation: **API и Backend**

Backend endpoint: `GET /api/v1/system/health`

It reports:
- Backend reachability.
- PostgreSQL connection and server-side latency.
- Whether migration history is available and whether unfinished migrations exist.
- Vercel environment.

The Back Office also makes read-only browser requests to:
- `GET /api/v1/auth/me`
- `GET /api/v1/restaurants`
- `GET /api/v1/categories`
- `GET /api/v1/products`
- `GET /api/v1/inventory?branchId=<branch-id>`

The inventory endpoint **requires** `branchId`. The health screen obtains a branch from the restaurant response and supplies its ID. If there is no branch, the inventory check must be marked SKIP, not failed. A 400 response saying `branchId is required` means the diagnostic request is malformed; it is not proof that the inventory subsystem is broken.

Browser-measured endpoint latency includes network/browser overhead. The database latency from the backend health endpoint is measured server-side.

### Access and safety

- Diagnostics are intended for `OWNER` and `ADMIN`.
- Use authenticated requests with the existing Back Office bearer token.
- Do not expose credentials, connection strings, secrets, or business row contents.
- Do not add destructive or write actions to diagnostics.
- Do not use Production credentials or Production URLs for Preview tests.

## 4. Known incident: Product.barcode schema mismatch

This incident is a reference example of the correct workflow.

**Evidence found**
- Database diagnostics showed 12 tables and 103 columns.
- No tables were missing; one Prisma column was missing: `Product.barcode`.
- The Backend Prisma schema and product code expected the barcode field.
- The migration existed in the current backend branch: `20261205120000_product_barcode`.

**Correction**
- The Preview-only GitHub Actions workflow was rerun from the current `feature/backend-foundation` branch/commit.
- The workflow used the Preview database secret and required the explicit confirmation value `PREVIEW`.
- The run reported that all migrations were successfully applied and Prisma migration status was up to date.

**Verification**
- Database diagnostics then showed 12 tables, 104 columns, zero missing tables, zero missing columns, and zero unfinished migrations.
- The Product model returned to OK.
- API Health subsequently showed PostgreSQL connected, migrations OK, and auth, restaurants, categories, products, and inventory checks all OK.

Do not infer that a future schema mismatch is the same incident. Re-check current evidence every time.

## 5. Preview migration procedure

When a migration is genuinely required:

1. Inspect the exact migration SQL and Prisma schema change.
2. Confirm the target is Preview and the workflow is the Preview-only workflow:
   `.github/workflows/preview-database-migrate.yml` in the backend repository.
3. Select `feature/backend-foundation` and enter the required confirmation `PREVIEW`.
4. Inspect the new GitHub Actions run logs. Confirm the expected migration name is listed as applied and `prisma migrate status` is up to date.
5. Refresh Database Diagnostics and confirm the actual expected table/column exists.
6. Never treat a successful run of an older commit as proof that a migration added in a newer commit was applied.
7. Never run this procedure against Production.

If the agent cannot dispatch the workflow, provide the exact workflow URL and inputs to the user; do not attempt an undocumented database connection workaround.

## 6. Android APK: build mode and verification

### Current APK workflow

- Workflow: `.github/workflows/android-apk.yml`.
- Artifact: `CIA-POS-LITE-debug-apk`, containing `app-debug.apk`.
- The current workflow sets `CIA_POS_WEB_URL` to the known Vercel Preview URL before `pnpm build` and `cap sync android`.
- Therefore this is a **remote-Preview Android shell**, not a self-contained offline APK with the web app bundled locally. The app loads the configured Preview website at runtime.
- A successful Gradle build proves packaging completed; it does not prove installation, Preview access, login, POS transactions, printing, or fiscalization.

### Verified device smoke test (2026-12-07)

The user supplied Android screenshots confirming the installed app launches and renders these screens on their TECNO Android 13 phone:

- HDM connection settings screen renders.
- The app displays the Android device's local network IP (`10.110.18.77` in the screenshot) and the HDM connection fields.
- Restaurant selector and floor/table screen render.
- Main/Terrace/VIP floor tabs and occupied/free table states render.
- Bottom navigation for Tables, Receipt, Products, Shift and Settings renders.

This is a **user-observed UI smoke test**, not an automated device test. The screenshots do not prove:
- HDM device connectivity or fiscal receipt issuance.
- Successful authentication or Back Office workflows.
- End-to-end order creation, stock deduction, payment, or printer operation.
- Offline operation.

### Android troubleshooting

If Android's package installer spins or fails without a clear message:

1. Ask whether the package installer eventually reports an error and request a screenshot.
2. Check whether an older app with the same package ID `am.ciasoft.poslite` is installed. Do not advise uninstalling it before considering local app data.
3. Confirm free storage and that the APK was fully downloaded.
4. Inspect the APK manifest/package metadata, min SDK, signing certificate and ABI if applicable; do not assume a successful ZIP integrity check proves Android compatibility.
5. If available, collect installer/Package Manager errors via Android debugging before changing Gradle settings.
6. Rebuild only after identifying a likely cause; then verify installation and launch on the target device.

Current Android Gradle configuration: `minSdkVersion = 24`, `compileSdkVersion = 36`, `targetSdkVersion = 36`; application ID `am.ciasoft.poslite`. Verify these values from the current branch before relying on them.

### HDM integration boundary

The current UI includes HDM connection configuration and displays the Android device's local IP. Treat this as configuration/UI readiness only. Do not claim live fiscal integration until the exact protocol, physical device connection, operator/department retrieval, login, receipt issuance and fiscal response have been tested against a real HDM. Never issue real fiscal operations during an unverified test.

## 7. Evidence checklist for every task

Record these in the task summary:

- Repository and branch.
- Commit SHA containing the fix.
- Preview deployment URL, commit SHA and final state.
- Exact API path/method/parameters tested.
- Diagnostics results relevant to the change.
- User-visible browser test result.
- Android workflow run/artifact and target-device installation/launch result, when relevant.
- Any remaining unverified item.

## 8. Working agreement for AI agents

Start by reading this guide and the relevant source files. Use the existing diagnostics before proposing a manual SQL query or speculative patch. Ask the user for a screenshot or exact response only when the required evidence cannot be retrieved from repository, deployment, workflow, or diagnostics tools. Do not ask the user to repeat information already present in the diagnostics or project history.

## 9. Barcode scanner troubleshooting (unknown product)

- The camera scanner uses the browser `BarcodeDetector` API and reports the raw detected value to the POS callback.
- Do **not** reject a detector result solely because its GTIN/EAN checksum is invalid or its numeric length is unusual. Real-world labels can be non-standard; the POS must still pass the raw value to product lookup and, if unknown, the Back Office create-product flow.
- Accept the first non-empty detector result so the UI does not silently wait for a second frame. Show the detected raw value/format and surface detector exceptions in the scanner UI; never swallow them silently.
- Expected unknown-code flow: close scanner -> save `cia-pos-pending-barcode` -> navigate to `/backoffice?newProductBarcode=<encoded-code>` -> authenticated Back Office opens create-product modal with barcode prefilled -> after saving, return to POS and add the created product to the order.
- If the user reports that nothing happens, inspect the scanner callback and navigation first. Do not assume an API/database problem when no request is made.
