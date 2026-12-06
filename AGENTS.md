# Repository Guidelines

- `pages/zh/` holds the canonical originals; `en`/`ja` are translations.
- `src/logics/locale-routing.ts` is the single URL policy shared by browser router and Cloudflare edge middleware — change behavior there, never let layers diverge.
- Lint, typecheck, tests, and conventions are enforced by CI, hooks, and tests. Run them; fix what fails.

## Owner's design direction (binding)

"The entire design needs to be redone… the greatest truths are the simplest (大道至简)." "Similar to a Japanese planner/journal, with some animation, yet plain and simple." No orange: white paper, green-black ink, one pine-green accent. Reading comes first; remove before adding.
