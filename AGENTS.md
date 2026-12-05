# Instructions for AI coding agents

Before changing this repository, read `docs/AI_WORKFLOW.md`.

- Frontend branch for current work: `feature/backoffice-foundation`.
- Backend companion repository: `Shant761/CIA-POS-BACKEND`, branch `feature/backend-foundation`.
- Current validation target is Vercel Preview + Preview DB only. Do not touch Production.
- Diagnose from evidence first; use Back Office **Диагностика БД** and **API и Backend** before speculative fixes.
- Keep changes narrow, preserve working features, and do not build APKs for browser-only debugging.
- A deployment/build is not an end-to-end verification. Verify the exact Preview commit, API response, and original browser flow.
