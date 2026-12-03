# CIA POS Lite

Mobile-first POS for small businesses in Armenia.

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

## Current architecture direction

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

The frontend currently uses demo products and local React state. Fiscalization, persistence, authentication and real HDM communication are intentionally not connected yet.


## Preview: Back Office warehouse and POS stock

The following work is on `feature/backoffice-foundation`; it has not been merged into `main`.

- Frontend Preview: https://cia-pos-lite-git-feature-backof-766a29-shants-projects-f24a578b.vercel.app/
- Back Office: https://cia-pos-lite-git-feature-backof-766a29-shants-projects-f24a578b.vercel.app/backoffice
- Latest feature-branch commit: [`25423c0`](https://github.com/Shant761/CIA-POS-LITE/commit/25423c02e140acd2266f1956a96b1d52ebeaa99e).
- Vercel Preview status for that commit: [successful deployment](https://vercel.com/shants-projects-f24a578b/cia-pos-lite/3BFqMWETUsm6YMKEydjtgBAC1csa).

### Ready in Preview

- Back Office has a warehouse page with branch selection, current quantities, low-stock threshold, supply receipts, manual stock corrections, and movement history.
- The warehouse loads branches and inventory from the authenticated API. API changes refresh the displayed inventory.
- The selected branch and its latest inventory snapshot are cached locally in the browser. POS cart checks use the loaded branch inventory instead of the old local movement list.
- POS permits adding quantities up to the available stock. Completing a sale still requires a valid session and a live Backend stock check.
- If the warehouse page has no valid session, it shows a sign-in form and retries branch loading after sign-in. The Bearer token remains in `sessionStorage`; separate tabs have separate sessions.
- The warehouse header has a **Назад к кассе** button that returns to the POS in the same tab.

### Verification and limits

- Vercel reported a successful Preview deployment for the latest commit. A post-deployment browser checkout was not performed.
- Production and Android APK were not changed or deployed as part of this work.
- Preview inventory is real database data. For example, the screenshot on 2026-12-03 showed Americano at 0 units; add a warehouse receipt before selling it.
- When a session is missing or expired, the local snapshot may remain visible, but it cannot authorize stock changes or a sale. Sign in again to load the live branch and inventory.
