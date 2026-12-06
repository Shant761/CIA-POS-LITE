# CIA POS — Project Status

**Current snapshot:** 6 December 2026  
**Current development branches:** Frontend `Shant761/CIA-POS-LITE:feature/backoffice-foundation`; Backend `Shant761/CIA-POS-BACKEND:feature/backend-foundation`.  
**Environment rule:** work and verify in Vercel Preview first. Do not change Production or merge to `main` without Shant's explicit approval.

> This top section is the current handoff for AI assistants. Older dated planning notes below are historical context; do not treat their September 2026 deadlines or priorities as current tasks.

## Instructions for AI assistants

- Treat the two GitHub repositories and their active feature branches above as the implementation source of truth.
- Before changing code, fetch the latest files from the active branches; do not rely on old snippets or stale deployment URLs.
- Preserve existing POS, Back Office, authentication, branch/organization isolation, inventory, and fiscal workflows.
- Make changes on Preview branches only. Never deploy Production, merge to `main`, or alter production data unless explicitly authorized.
- After each change, inspect the diff, run the available build/type checks, inspect Vercel Preview deployment status, and report the exact verified Preview URL. Do not call a build READY until Vercel confirms READY.
- Clearly distinguish implemented code from end-to-end tested behavior. Ingredient deduction and other stock-sensitive flows require an actual Preview checkout test before claiming full verification.
- Do not invent endpoints, schema fields, deployment URLs, or test results. Check the current route handlers and Prisma schema first.

## Current product scope — CIA POS LITE

CIA POS LITE is a mobile-first POS for small businesses in Armenia. The current work includes cashier flows, restaurant/shop modes, Back Office, catalog, inventory, ingredient management, recipes/tech cards, and branch-aware stock operations.

### POS catalog: hierarchical categories, subcategories, products

Implemented in the current Preview branch:

- Product categories support a parent/child hierarchy through the category self-relation (`parentId`, `parent`, `children`).
- Back Office can create parent categories and nested subcategories.
- Products are assigned to the relevant category/subcategory.
- The cashier catalog is navigated hierarchically: top-level categories → subcategories → products.
- The cashier can navigate back to the previous category level and search the catalog.
- The intended mobile UX follows the Poster-style flow shown in Shant's reference screenshots: visual category cards, subcategory cards, then product cards with prices.

Do not flatten the category tree into a single category strip. Preserve parent-child relationships and ensure products appear under the correct selected category.

### Ingredients and ingredient stock

Implemented in the current Preview branch:

- Ingredient categories are separate from menu/product categories.
- Ingredient records include name, category, unit, purchase price, minimum stock, and active/inactive status.
- Ingredient units use the existing `ProductUnit` enum: `PIECE`, `KG`, `GRAM`, `LITER`, `MILLILITER`, `PORTION`.
- Ingredient inventory is branch-specific and recorded as movements (`RECEIPT`, `SALE`, `ADJUSTMENT`).
- Back Office has a separate Ingredients area for ingredient categories, ingredients, and branch stock/receipts.
- Ingredient inventory is separate from saleable-product inventory. Do not reuse or merge the two stock ledgers.

Backend data models include `IngredientCategory`, `Ingredient`, and `IngredientMovement`; ingredient category and ingredient APIs are under `/api/v1/ingredients`, and branch stock operations are under `/api/v1/ingredient-inventory`.

### Tech cards / recipes

Implemented in the current Preview branch:

- Tech cards are a separate Back Office section, not embedded inside the Ingredients page.
- A tech card is linked to a menu Product and contains multiple `RecipeItem` rows.
- Each recipe line stores an ingredient and the quantity consumed for one menu portion.
- Users can add multiple ingredients, change quantities, remove lines, save a recipe, and edit an existing recipe.
- Creating a new tech card also creates its menu Product automatically.
- The generated menu Product uses unit `PIECE` (always “шт.”), with price defaulting to zero.
- The tech-card creation flow intentionally does not require standard fiscal/catalog fields such as HDM article/code, SKU, barcode, ATG/ADG classifier, or department. Do not make those fields mandatory in this flow.
- Recipe API: `GET /api/v1/recipes` and `PUT /api/v1/recipes`.

Keep ingredient units and recipe quantities meaningful: e.g. an ingredient may be stored in grams while the menu product itself is sold as one piece. Recipe quantities are per one portion.

### Ingredient deduction on POS sales

Implemented in the current Preview code path:

- POS payment submits sold product IDs and quantities to `POST /api/v1/ingredient-sales`.
- Backend expands each sold product's recipe and creates branch-specific `SALE` ingredient movements.
- Ingredient deduction is calculated as recipe quantity × sold menu-product quantity.
- The request uses an idempotency key to reduce duplicate deductions on repeated payment requests.
- If negative stock is disabled, the endpoint rejects a sale that would take an ingredient below zero.

Important verification boundary: do not claim this workflow is fully production-ready until it is tested end-to-end in Preview with a real branch, ingredient receipt, saved recipe, and POS sale. Confirm payment failure/retry behavior and stock result. If no branch is selected, the current frontend skips the ingredient deduction call; verify branch selection is configured before testing.

### Back Office and mobile UX

- Ingredients and Tech Cards are separate navigation sections.
- Forms should be touch-friendly and responsive on phones; avoid tiny native-looking controls, cramped horizontal layouts, or tables that force the whole page wider than the screen.
- Use consistent field heights, spacing, labels, select styling, and full-width primary actions on narrow screens.
- Keep list/table content horizontally scrollable inside its own container when necessary.

## Repositories and architecture

### Frontend
- Repository: https://github.com/Shant761/CIA-POS-LITE
- Active Preview branch: `feature/backoffice-foundation`
- Stack: React/Vite; Vercel Preview deployment.
- Main POS UI: `src/main.jsx`
- Back Office shell: `src/BackOffice.jsx`
- Ingredients UI: `src/IngredientsBackoffice.jsx`
- Tech Cards UI: `src/TechCardsBackoffice.jsx`

### Backend
- Repository: https://github.com/Shant761/CIA-POS-BACKEND
- Active Preview branch: `feature/backend-foundation`
- Stack: Node.js/TypeScript, Vercel Functions, Prisma, PostgreSQL/Neon.
- API route registration: `api/[...route].ts`
- Prisma schema: `prisma/schema.prisma`
- Product categories route: `src/routes/v1/categories/index.ts`
- Ingredients route: `src/routes/v1/ingredients/index.ts`
- Ingredient inventory route: `src/routes/v1/ingredient-inventory/index.ts`
- Recipes route: `src/routes/v1/recipes/index.ts`
- Ingredient sales deduction route: `src/routes/v1/ingredient-sales/index.ts`

## Current next steps

1. Validate the nested POS catalog on mobile: parent category → subcategory → product → add to cart → back navigation/search.
2. Validate ingredient creation, category assignment, branch receipt, and branch-specific balances.
3. Validate creating a tech card together with its menu Product (unit `PIECE`, no unnecessary fiscal/SKU fields).
4. Validate editing a tech card with several ingredients and quantities.
5. Run a full Preview sale test and verify exact ingredient stock deduction, idempotent retry, and insufficient-stock rejection.
6. Add missing ingredient editing/deactivation/search and category editing if still absent in the current code.
7. Only after Preview checks pass, discuss a Production release with Shant.

---

**Snapshot:** 18 September 2026  
**Current priority:** stable MVP + Plug and Play Armenia Batch 4 application on 20 September 2026.

## Product vision

CIA POS is a mobile-first POS platform for small businesses. The goal is to combine sales, inventory, product identification, fiscal workflows and receipt printing on affordable Android/mobile hardware.

Brand line: **«Больше, чем просто касса» / “More than just a POS”.**

Long-term direction: one Android device can become POS + EAN/Data Matrix scanner + inventory terminal + fiscal/HDM client +, in a future update, bank SoftPOS/NFC terminal.

## Current MVP

Implemented / working in the current product or existing CIA integration stack:

- POS sale screen and cart.
- Product quantity changes and totals.
- Shop and restaurant modes.
- Restaurant tables, guests, open orders, precheck and service fee flow.
- Product catalog, categories and prices.
- Product create/edit flow.
- Lightweight product photos displayed in catalog and receipt/cart.
- Barcode/EAN scanning from smartphone camera.
- Existing EAN adds the product to the sale; repeated scans increase quantity.
- Unknown barcode can be routed to product creation/back office.
- Inventory/warehouse balances.
- Supplies/stock receipts and stock movements.
- POS stock availability display and prevention of overselling when negative stock is disabled.
- Optional setting to allow negative stock.
- Cashier/admin PIN login and POS lock/logout flow.
- Administrator PIN can be changed from Settings.
- Shift workflow.
- Payment UI for cash/card/QR and mixed payment where applicable.
- RU / EN / HY multilingual interface foundation.
- ESC/POS LAN printing foundation and precheck printing.
- CIA HDM Agent exists as the fiscal integration layer and is the basis for connecting CIA POS to Armenian fiscal hardware/workflows.

## Data Matrix — current design decision

Data Matrix is **not tied to EAN**.

EAN identifies/adds a product. Data Matrix identifies a **specific physical marked unit during the sale**.

Required checkout flow for a marked product:

`Product x3 -> DM 1/3 -> DM 2/3 -> DM 3/3 -> payment`

Rules:

- A marked product has a `markingRequired` flag.
- Quantity N requires N unique Data Matrix scans before checkout.
- The same Data Matrix cannot be accepted twice in one receipt.
- A previously sold Data Matrix must not be sold again.
- If required marking is incomplete, payment must remain blocked.
- Data Matrix scanning happens as part of the sale/checkout flow and does not require pre-linking every code to an EAN.

**Current priority:** finish and validate this complete flow in the real POS checkout.

## HDM / fiscalization

CIA already has experience and an existing HDM Agent/integration stack. For CIA POS, the critical production goal is to close the complete transaction chain:

`CIA POS -> payment/checkout -> HDM Agent -> fiscal confirmation -> sale closed -> stock movement`

A sale should not be treated as successfully finalized if the required fiscal operation fails.

## Future update — SoftPOS

SoftPOS/NFC card acceptance is intentionally **not a blocker for the current MVP**.

Future concept:

`CIA POS -> Card -> bank-certified SoftPOS -> customer taps card/phone on Android NFC device -> SUCCESS/transaction ID -> CIA POS -> fiscalization -> receipt`

CIA POS should not handle raw bank-card credentials. Integration should use an official bank-certified SoftPOS SDK, Intent/App-to-App API or ECR integration protocol.

This is especially attractive for small/remote merchants using mobile internet where deploying a separate physical payment terminal is expensive or inconvenient.

Potential strategic value: CIA POS can become a merchant acquisition/distribution channel for a partner bank while the bank avoids deploying a dedicated terminal for every compatible merchant scenario.

## Team and operating model

- **SHANT — Founder / Developer:** vision, product direction, Unity/software development, architecture, integrations, prototyping and implementation.
- **ANDO — Product Manager:** live team member; product/project coordination.
- **NOVA — AI product/development assistant.**
- **MARKO — AI marketing/CMO role.**
- **DOLARUS — AI finance role.**
- **JOY LAB STUDIO:** shared AI/project hub and source-of-truth workflow for projects and decisions.

Public/investor wording should be accurate: this is an **AI-assisted product and development workflow**, not a claim that AI roles are human employees.

Operating pipeline:

`IDEA -> VALIDATION -> PROTOTYPE -> TEST -> DECISION -> PRODUCTION -> RELEASE`

The AI-assisted workflow is an execution advantage, but the CIA POS pitch must remain focused on the POS product and merchant problem.

## Founder / market context

CIA POS is based on practical POS and fiscal-integration experience rather than a theoretical POS idea. Existing CIA work includes Poster POS integration, Armenian HDM/fiscal workflows, ESC/POS printing and merchant operational problems.

Important pitch rule: existing CIA SOFT/Poster customers must **not** be represented as CIA POS customers unless they actually pilot/use CIA POS. They can support founder-market experience, while CIA POS traction must be reported separately and honestly.

## Plug and Play Armenia — 20 September plan

**Internal submission date: 20 September 2026.**

The goal is not merely to seek a grant. The strategic goal is to use the program to validate CIA POS as a scalable business, reach mentors/partners/investors, prepare merchant pilots and potentially open conversations with banks/payment providers.

Before submission we need:

1. Stable mobile MVP demo.
2. Complete critical sale flow, especially Data Matrix and fiscal/HDM path as far as demo-ready.
3. Application text: problem, solution, customer, differentiation, stage, business model, market, team, roadmap and program goals.
4. 8–10 slide pitch deck.
5. Clear initial pricing hypothesis and basic unit economics.
6. Pilot target — initial working goal: first 10 merchant pilots.
7. 1–2 minute product demo video if useful/accepted.

## Pitch positioning

Do **not** position CIA POS merely as a cheaper Poster clone.

Preferred direction:

> CIA POS is a mobile-first point-of-sale platform that helps small businesses manage sales, inventory, product identification and fiscal operations from affordable Android devices.

Core message:

> **One device. One POS. Everything a small merchant needs.**

Roadmap message:

`Android -> CIA POS -> EAN/Data Matrix -> inventory -> HDM/fiscalization -> receipt printing -> future SoftPOS/NFC`

## Immediate priorities

Until the 20 September application, avoid expanding the MVP with large non-critical features.

Priority order:

1. Finish Data Matrix checkout enforcement.
2. Validate the complete sale and stock flow.
3. Validate/finish the HDM production path required for the demo.
4. Run a mobile/desktop stability and UX audit.
5. Prepare application, pitch, economics and demo.
6. Seek at least one real merchant willing to pilot CIA POS if possible.

After submission, continue with returns/marking restoration, employee roles/PINs, cloud/multi-device synchronization, security hardening, analytics and later SoftPOS partnerships.

---

This file is the current project snapshot. Update it when a major product, architecture, business or roadmap decision changes.
