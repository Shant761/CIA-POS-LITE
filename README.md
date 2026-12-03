# CIA POS Lite

Mobile-first POS for small businesses in Armenia.

Current Preview implementation status: [docs/STATUS.md](docs/STATUS.md).

## v0.1 frontend

The first cashier workflow is implemented:

- responsive phone / tablet / desktop layout;
- product catalog with category filters and search;
- shopping cart with quantity controls;
- automatic totals in AMD;
- payment sheet for cash, card and IDRAM / QR;
- HDM online status placeholder;
- mobile bottom navigation;
- receipt, products, reports and settings navigation placeholders.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Initial v0.1 architecture direction

```text
CIA POS Web / PWA
        |
        v
CIA API / local bridge
        |
        v
CIA HDM Agent
        |
        v
HDM / fiscal device
```

This diagram describes the original v0.1 direction, not the current Preview integration. On `feature/backoffice-foundation`, catalog, authentication and inventory use the Backend API; POS table and order state still use browser storage. Fiscalization and real HDM communication are not connected yet.


## Preview: Back Office warehouse and POS stock

The following work is on `feature/backoffice-foundation`; it has not been merged into `main`.

- Frontend Preview: https://cia-pos-lite-git-feature-backof-766a29-shants-projects-f24a578b.vercel.app/
- Back Office: https://cia-pos-lite-git-feature-backof-766a29-shants-projects-f24a578b.vercel.app/backoffice
- Latest UI commit before this documentation update: [`ca6f3a6`](https://github.com/Shant761/CIA-POS-LITE/commit/ca6f3a6d72640f919bdab584e66a24cee312ade7); Vercel reported Preview success: [deployment check](https://vercel.com/shants-projects-f24a578b/cia-pos-lite/ENUNaHaiAvqRyFnyRs66KnyKWD39).

### Ready in Preview

- Back Office now has separate **Склад**, **Продажи**, and **Поставки** pages. **Склад** shows current quantities, stock rules, and corrections. **Продажи** lists only `SALE` movements. **Поставки** provides the receipt form and lists only `RECEIPT` movements.
- Each page loads its selected branch and movement history through the authenticated inventory API. The backend currently returns the latest 100 movements for the branch.
- The selected branch and its latest inventory snapshot are cached locally in the browser. POS cart checks use the loaded branch inventory instead of the old local movement list.
- POS permits adding quantities up to the available stock. Completing a sale still requires a valid session and a live Backend stock check.
- If the warehouse page has no valid session, it shows a sign-in form and retries branch loading after sign-in. The Bearer token remains in `sessionStorage`; separate tabs have separate sessions.
- The warehouse header has a **Назад к кассе** button that returns to the POS in the same tab.

### Verification and limits

- Vercel reported a successful Preview deployment for the latest commit. A post-deployment browser checkout was not performed.
- Production and Android APK were not changed or deployed as part of this work.
- Preview inventory is real database data. For example, the screenshot on 2026-12-03 showed Americano at 0 units; add a warehouse receipt before selling it.
- When a session is missing or expired, the local snapshot may remain visible, but it cannot authorize stock changes or a sale. Sign in again to load the live branch and inventory.
