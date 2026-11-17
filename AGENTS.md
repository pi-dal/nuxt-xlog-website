<!-- prettier-ignore-start -->
# Repository Guidelines

## Project Structure & Module Organization
The site is built with Vite, Vue 3, and vite-ssg. Routable views live in `pages/zh/`, `pages/en/`, and `pages/ja/`; Chinese originals have a single source under `pages/zh/`. Shared UI belongs in `src/components/`, composables in `src/composables/`, and design tokens in `src/styles/`. `src/content/scan.ts` owns content parsing and publication filtering for manifests, feeds, and discovery. `src/logics/locale-routing.ts` owns the URL policy shared by the browser and Cloudflare middleware. Site metadata lives in `src/site/config.ts`. Build automation lives in `scripts/`; static assets live in `public/`. Keep emitted JavaScript siblings out of TypeScript source directories.

## Build, Test, and Development Commands
Run `pnpm dev` to launch Vite at `http://localhost:3333`; the Vite plugin refreshes content entries on startup and on page/chapter changes. Use `pnpm build` for OG images, the content manifest, vite-ssg prerendering, RSS, sitemap, discovery artifacts, and redirects. `pnpm preview` serves the static production build; Cloudflare middleware requires separate testing. Run `pnpm lint`, `pnpm typecheck`, and `pnpm exec vitest run` for checks. Media helpers include `pnpm compress` and `pnpm photos`.

## Coding Style & Naming Conventions
Stick with TypeScript across `src/` and supporting scripts. Follow Vue SFC conventions with `<script setup lang="ts">` and two-space indentation. Components and composables use PascalCase filenames; utilities in `src/logics/` prefer kebab-case. ESLint is configured through `@antfu/eslint-config`; rely on `pnpm lint -- --fix` or the pre-commit hook (`lint-staged`) to resolve violations. Keep UnoCSS utility classes expressive yet minimal and prefer design tokens instead of raw hex values.

## Testing Guidelines
Vitest tests live in `tests/unit/`, including publishing, routing, import, and middleware regressions. Before opening a PR, confirm `pnpm lint`, `pnpm typecheck`, `pnpm exec vitest run`, `pnpm build`, and a fresh `pnpm preview`. Smoke-test light/dark modes, language switching, old slug redirects, queries/hashes, browser history, and asynchronously loaded article headings. Pending translations must not appear as published content.

## Commit & Pull Request Guidelines
Adopt Conventional Commits (`feat:`, `fix:`, `chore:`) with concise imperatives and optional scopes (see `fix: add horizontal scrolling for long LaTeX formulas`). PRs should cover the problem statement, change summary, screenshots or GIFs for UI work, dark/light theme verification, and links to related issues or xLog threads. Call out any scripts that need rerunning and note follow-up tasks for reviewers.
<!-- prettier-ignore-end -->
