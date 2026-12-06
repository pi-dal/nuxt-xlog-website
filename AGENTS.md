# Repository Guidelines

- `pages/zh/` holds the canonical originals; `en`/`ja` are translations.
- `src/logics/locale-routing.ts` is the single URL policy shared by browser router and Cloudflare edge middleware — change behavior there, never let layers diverge.
- Lint, typecheck, tests, and conventions are enforced by CI, hooks, and tests. Run them; fix what fails.
