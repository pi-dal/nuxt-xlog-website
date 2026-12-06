# Repository Guidelines

## What automation cannot tell you

- `pages/zh/` holds the canonical originals; `en`/`ja` are translations. Metadata-only translations are placeholders — never treat them as published content.
- `src/logics/locale-routing.ts` is the single URL policy shared by the browser router **and** the Cloudflare edge middleware (`functions/_middleware.js`). Change redirect/locale behavior in that one module and mirror callers; never let the layers diverge.
- `src/content/content-entries.ts` and `src/content/content-paths.ts` are generated artifacts. `src/site/config.ts` is the single source for site metadata.
- Generated-artifact freshness, lint/typecheck/test/build gates, TypeScript-only sources, `<script setup>` SFCs, secret scanning, and conventional commits are enforced by tests, hooks, and CI — run them, don't re-read rules about them.
- Design intent lives in `PRODUCT.md` and is binding (owner-quoted direction). Read it before visual work.
