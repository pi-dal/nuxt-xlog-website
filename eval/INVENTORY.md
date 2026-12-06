# Agent-Facing Text Inventory

Audit date: 2026-12-06. Byte sizes measured at base commit.

## In scope

| File | Bytes | Verdict |
|---|---|---|
| `AGENTS.md` | 2779 | Mostly enforceable/restating; prune hard |
| `CLAUDE.md` | 7430 | Redundant restatement of code structure; delete |
| `PRODUCT.md` | 2548 | Owner-quoted judgment calls; keep only if eval proves value |

### Claim-by-claim classification

#### `AGENTS.md` (2779 B)

1. "Built with Vite, Vue 3, vite-ssg" — restates `package.json`/`vite.config.ts` → **delete**.
2. "Routable views live in `pages/zh|en|ja`; Chinese originals under `pages/zh/`" — partially enforceable (publication pipeline already enforces translation status; route shape tested by `tests/unit/locale-content.test.ts`, `content-route-path.test.ts`) → **enforce + delete**.
3. "Shared UI in `src/components/`, composables in `src/composables/`, tokens in `src/styles/`" — restates obvious directory names → **delete**.
4. "`src/content/scan.ts` owns parsing/publication; `locale-routing.ts` owns URL policy; config in `src/site/config.ts`" — restates code (module names + tests already pin behavior) → **delete**.
5. "Keep emitted JavaScript siblings out of TypeScript source directories" — enforceable → **enforced by `tests/unit/source-ownership.test.ts` (pre-existing) → delete**.
6. "`pnpm dev`/`build`/`preview`/`lint`/`typecheck`/`vitest` commands" — restates `package.json` scripts → **delete**.
7. "TypeScript across `src/` and scripts" — enforceable → **enforced by new `tests/unit/repo-hygiene.test.ts` (scripts in TS) + `tsconfig` strictness → delete**.
8. "Vue SFC `<script setup lang=\"ts\">`, two-space indent" — enforceable → **script-setup enforced in `repo-hygiene.test.ts`; indent/style by existing ESLint (`@antfu/eslint-config` + lint-staged) → delete**.
9. "PascalCase components, kebab-case `src/logics`" — **contradicted by repo reality** (`useLocale.ts` composables, lowercase component subdirs); rule as written is wrong → **delete (not enforced)**.
10. "ESLint via @antfu config, `pnpm lint --fix`, lint-staged" — restates config files → **delete**.
11. "UnoCSS expressive yet minimal, prefer design tokens" — judgment call, but vague → **delete** (no measurable rule exists; token file layout is discoverable).
12. "Vitest tests live in `tests/unit/`" — restates tree → **delete**.
13. "Before PR confirm lint/typecheck/vitest/build/preview" — CI-enforceable → **enforced by new `.github/workflows/ci.yml` → delete**.
14. "Smoke-test light/dark modes, language switching, redirects, history, async headings" — partially judgment, partially untestable prose; redirect/locale behavior already unit-tested → **delete**.
15. "Pending translations must not appear as published content" — already enforced in code + tests (`content-publication.test.ts`, `publishing-surface.test.ts`) → **delete prose**.
16. "Conventional Commits" — enforceable → **enforced by new commit-msg hook `scripts/verify-commit-msg.ts` → delete**.
17. "PRs should cover problem statement, screenshots, theme verification…" — process prose, no automated check possible, generic → **delete**.

#### `CLAUDE.md` (7430 B)

1. Project overview, architecture bullet list, key directories — restates `package.json`, `vite.config.ts`, directory tree → **delete**.
2. Development commands table — restates `package.json` scripts → **delete**.
3. Build process steps 1–5 — restates the `build` script verbatim → **delete**.
4. xLog configuration — **stale** (README states the site no longer reads from xLog/Crossbell) → **delete as misinformation**.
5. Data flow, markdown pipeline, image handling — restates code → **delete**.
6. "Important development practices" (withErrorHandling/withCache/perfTracker) — enforceable-ish patterns but the modules export them already; an agent discovers them by reading the code it edits → **delete**.
7. Deployment section — **stale/wrong** (site deploys to Cloudflare Pages with Functions, not "Vercel/Netlify/GitHub Pages") → **delete as misinformation**.

#### `PRODUCT.md` (2548 B)

1. Platform/users/purpose/positioning — judgment/domain context; not derivable from code → **candidate to keep**.
2. Operating context (3 locales, pending translations unpublished) — enforceable, already enforced → **delete-worthy but small**.
3. Capabilities/constraints (`NO_WEBFONT_FETCH=1`, CJK primary) — partially restates build script; CJK-primary is a genuine judgment call → **keep kernel**.
4. Brand commitments incl. **owner's dated binding quotes** (planner/journal aesthetic, 大道至简, no-orange palette) — irreducible judgment calls not present anywhere in code comments → **keep**.
5. Product principles (reading first, remove before adding) — judgment calls → **candidate to keep, concise**.

## Out of scope (listed, not edited)

| File/dir | Reason |
|---|---|
| `public/.well-known/agent-skills/site-navigation.md` (534 B) + `index.json` | Shipped to end-user agents at runtime by `scripts/generate-agent-artifacts.ts`; product surface, not repo-development instructions |
| `dist/.well-known/**` | Build artifacts (generated from `public/` + scripts) |
| `docs/plans/*.md` (4 files) | Dated plan artifacts; explicitly excluded |
| `pages/**/*.md` | Published content, not agent instructions |
| `README.md`, `DEPLOYMENT.md`, `PayMe-Usage-Examples.md` | End-user/operator documentation, not agent-facing instructions. Note: `PayMe-Usage-Examples.md` contained a live-looking `CREEM_API_KEY`; key replaced with a placeholder (security fix, not a text-prune decision) and a secrets guard added in `repo-hygiene.test.ts` |
| `.github/workflows/claude*.yml` | CI bot wiring, not instruction text |
| `afilmory/`, `node_modules/`, `.wrangler/` | Vendored/sub-project/generated trees |

## Enforcement added in base commit

| Rule (formerly prose) | Mechanism |
|---|---|
| No JS siblings of TS sources | `tests/unit/source-ownership.test.ts` (pre-existing) |
| Build scripts in TypeScript | `tests/unit/repo-hygiene.test.ts` |
| `<script setup lang="ts">` in SFCs that have scripts | `tests/unit/repo-hygiene.test.ts` |
| No committed API keys | `tests/unit/repo-hygiene.test.ts` |
| Generated content manifests never hand-edited | `tests/unit/generated-content-freshness.test.ts` |
| Conventional Commits | commit-msg hook `scripts/verify-commit-msg.ts` via simple-git-hooks |
| lint/typecheck/tests/build before merge | `.github/workflows/ci.yml` |
| Pending translations unpublished; locale URL policy | pre-existing: `content-publication.test.ts`, `locale-*.test.ts`, `publishing-surface.test.ts` |
