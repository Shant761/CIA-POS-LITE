# CIA SOFT POS — Integration Contract v1.0 (Draft)

**Status:** Draft for integration; not a declaration that the repositories have been merged or end-to-end tested.  
**Scope:** CIA POS LITE + CIA POS BACKEND.  
**Out of scope:** CIA HDM Adapter. It remains a separate, unchanged project.

## 1. Source of truth

| Component | Repository | Integration source branch |
|---|---|---|
| POS frontend | Shant761/CIA-POS-LITE | `feature/backoffice-foundation` |
| Cloud backend | Shant761/CIA-POS-BACKEND | `feature/backend-foundation` |
| HDM Adapter | Separate repository | Excluded from this baseline |

This document is added on the isolated branch `integration/unified-pos-baseline-v1`. It does not modify `main`, Production, deployment settings, database schema, or the HDM Adapter.

## 2. Runtime architecture

- CIA POS LITE is the cashier frontend (React/Vite/Capacitor).
- CIA POS BACKEND is a stateless HTTP API hosted as Vercel Functions.
- PostgreSQL is accessed by the backend through Prisma.
- Backend API version prefix: `/api/v1`.
- API payloads are JSON; timestamps are UTC.
- Tenant ownership is derived from the authenticated membership. A client-supplied organization ID is never authorization proof.
- The POS retains local printing. Fiscal/HDM communication is not part of this integration baseline.

## 3. Confirmed backend API surface

The backend README on `feature/backend-foundation` documents:

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Application health |
| GET | `/api/health/db` | Database connectivity |
| GET | `/api/health/schema` | Expected tables/migration health |
| GET | `/api/v1` | API version and route index |
| POST | `/api/v1/auth/register` | Organization onboarding |
| POST | `/api/v1/auth/login` | Login and access token |
| GET | `/api/v1/auth/me` | Current user, organization and role |
| GET, POST | `/api/v1/restaurants` | Restaurant collection |
| GET, PATCH, DELETE | `/api/v1/restaurants/:id` | Restaurant resource |
| POST | `/api/v1/branches` | Create branch |
| GET, PATCH, DELETE | `/api/v1/branches/:id` | Branch resource |
| GET, POST | `/api/v1/users` | Users |
| GET, POST | `/api/v1/categories` | Categories |
| GET, POST | `/api/v1/products` | Products |
| PATCH, DELETE | `/api/v1/products/:id` | Product resource |
| PUT | `/api/v1/products/:id/branches` | Product-to-branch assignment |
| GET, POST | `/api/v1/classifiers` | Fiscal classifiers |

All organization data routes require a Bearer access token. Write operations enforce role checks in route handlers.

## 4. POS integration responsibilities

The POS feature branch status document reports that the UI:
- loads product catalog and branch stock through Backend API;
- checks cached branch stock when adding items to the cart;
- requires a fresh stock check before allowing a sale;
- sends a sale for backend confirmation and stock deduction;
- exposes Back Office pages for stock, sales and receipts/supplies.

These are implementation/status claims from the POS project documentation, not independent runtime verification in this integration branch.

## 5. Contract rules for client/backend calls

1. Use one configured backend base URL per environment; do not hardcode Preview URLs in application source.
2. Use `/api/v1` for versioned business endpoints.
3. Send the access token as `Authorization: Bearer <token>` for protected routes.
4. Treat non-2xx responses as errors; verify response content type before JSON parsing so an HTML deployment/login page is not mistaken for JSON.
5. Never treat stale cached stock as authorization to complete a sale.
6. Use idempotency protection for retryable POS operations, as required by the backend architecture.
7. Derive tenant scope on the backend from the authenticated membership.
8. Never place secrets, passwords, tokens, or database connection strings in source control.

## 6. Items that must be verified before declaring a unified release

The following details are intentionally not guessed. Inspect the actual frontend service calls and backend handlers and record exact paths, methods, request/response schemas, and error behavior:

- product/category response shape and pagination;
- branch selection and branch-scoped catalog/stock endpoints;
- stock levels, adjustments, and receipt/supply endpoints;
- sale creation/confirmation endpoint and idempotency-key format;
- whether sales and stock operations share a transaction;
- token expiry/refresh behavior and logout semantics;
- CORS/origin configuration and environment-specific backend URL;
- API health behavior when Preview protection is enabled;
- exact Back Office API coverage.

The Backend README currently documents products/categories and organization resources, while the POS status document also describes stock, sales and supplies. The exact route-level contract for those latter operations must be verified from the corresponding backend handlers before changing either side.

## 7. Preview validation checklist

- [ ] Frontend build succeeds from the integration branch.
- [ ] Backend typecheck/build succeeds from its integration source branch.
- [ ] Browser receives JSON from the configured API base URL (not an HTML SSO page).
- [ ] Login and `/auth/me` work.
- [ ] Restaurant and branch selection are tenant-scoped.
- [ ] Product/category catalog loads.
- [ ] Stock loads for the selected branch.
- [ ] Back Office stock, receipts and sales pages use real backend responses.
- [ ] Sale confirmation and stock deduction are verified together.
- [ ] Unauthorized and cross-tenant requests are rejected.
- [ ] Retry behavior does not create duplicate sales.
- [ ] No Production database, `main`, Vercel settings, or HDM Adapter was changed.

## 8. Safety boundary

This draft does not authorize Production deployment, database migrations, changes to `main`, Vercel settings, or edits to the HDM Adapter. Those require separate explicit approval.
