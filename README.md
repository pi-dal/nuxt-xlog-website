# Markdown-First Personal Site

A static personal site built with Vue 3, Vite, and `vite-ssg`. Local Markdown and Vue chapter pages are the content source; the site no longer reads posts from xLog/Crossbell.

## Structure

```text
pages/
├── index.md                 # Bare entry; locale negotiation happens on navigation
├── zh/                      # Chinese originals and collection pages
│   ├── index.md
│   ├── posts/*.{md,vue}
│   └── books/*.md
├── en/                      # English pages and translations
└── ja/                      # Japanese pages and translations
src/
├── components/              # Shared page wrappers, navigation, and TOC
├── composables/             # Locale labels, lists, and delegated link handling
├── content/
│   ├── scan.ts              # Shared parser and canonical content loader
│   ├── publication.ts       # Publication and translation-status policy
│   ├── content-paths.ts     # Generated published/pending paths (router + edge)
│   ├── content-entries.ts   # Generated list manifest (loaded with listings only)
│   ├── legacy-book-slugs.json # Historical book slug mappings
│   └── chunked-posts/       # Markdown sections imported by Vue articles
├── logics/locale-routing.ts # Shared browser/edge URL policy
└── site/config.ts           # Site and author metadata
functions/_middleware.js    # Cloudflare Pages locale negotiation and redirects
scripts/                    # Import, content manifest, OG, RSS, and discovery builds
```

Chinese content is maintained only under `pages/zh/`. The loader understands legacy root collections for import compatibility and prefers canonical locale files when both exist. Do not recreate duplicate `pages/posts/` or `pages/books/` content.

TypeScript source files must not have emitted `.js` siblings. Vite can load those files before the `.ts` originals. `tsconfig.json` disables emit, and a regression test checks for shadowing artifacts.

## Content and translations

```yaml
---
title: Example Title
slug: example-title
type: post
lang: en
date: 2026-03-08
summary: Short description for lists and feeds.
translationStatus: complete
---
```

Supported types are `post`, `book`, `page`, `chat`, and `project`. Non-index Markdown routes use frontmatter `slug`; Vue article routes use their filenames. Each locale variant shares the same slug. The `lang` field must match its locale directory.

- `draft: true` excludes content from public routes, lists, feeds, sitemap, and discovery artifacts.
- `translationStatus: pending` marks incomplete translations, including metadata-only book translations. These are excluded from the same publishing surfaces and from language switching.
- Mark a translation `complete` only after its body is translated. Existing complete content without this field remains published. The known placeholder bodies `Reading notes.` and `読書ノート。` are always treated as pending.
- Requests for an unavailable translation of an existing Chinese article resolve to its Chinese original. Unknown articles still reach the 404 page.
- The metadata translation helper preserves existing article bodies and never promotes a placeholder to a complete translation.

`src/content/scan.ts` supplies the list manifest, feeds, sitemap, and discovery tools. It also reads YAML route metadata and Markdown chapter imports from Vue articles, so those articles appear in feeds with their content.

## URL and language behavior

`src/logics/locale-routing.ts` is shared by Vue Router and Cloudflare Pages middleware:

- An explicit locale in the URL wins.
- Bare entry paths use the current page's locale for in-app navigation; otherwise a locale cookie, then browser/HTTP language preferences, then Chinese.
- `/home`, legacy collection paths, `/blog/*`, and old localized links share one normalization policy.
- Historical book slugs are mapped through `src/content/legacy-book-slugs.json`, including URL-encoded Chinese slugs.
- Redirects retain query parameters. Browser navigation also retains hashes. Language switching retains query parameters and starts at the translated page's top because translated heading IDs differ.
- Router-managed anchors preserve browser history and wait for asynchronously loaded headings.

Keep `_redirects` limited to external destinations. Cloudflare Pages must deploy `functions/` with `dist/` for HTTP locale negotiation and old-URL recovery. Vite dev/preview exercises client redirects; it does not run the Cloudflare middleware. Middleware behavior is covered separately by integration tests.

When changing a public slug, add its previous value to the migration mapping before publishing. Do not rely on changing filenames alone to preserve shared links.

## Development

Use mise-managed Node.js and pnpm:

```bash
pnpm install
pnpm dev
```

The dev server uses port 3333. The Vite configuration generates the content manifest on startup and refreshes it when pages or chapter files are added, changed, or removed. Lists therefore update during development. RSS is generated during production builds.

```bash
pnpm lint
pnpm typecheck
pnpm exec vitest run
pnpm build
pnpm preview
```

The production pipeline generates OG assets and the content manifest, prerenders the site, generates RSS/Atom/JSON feeds plus the sitemap and discovery artifacts, then copies external redirects. `NO_WEBFONT_FETCH=1` prevents remote font fetching in the default build.

For navigation changes, smoke-test direct visits, in-page links, language switching, refresh, back/forward, old slugs, and asynchronous article anchors. Verify both light and dark themes. Do not treat successful static generation as proof that browser or edge redirects work.

## Import and other scripts

`pnpm import:articles` reads the legacy `Articles/` export, writes published posts to `pages/zh/posts/`, writes standalone pages under `pages/zh/`, keeps drafts under `drafts/posts/`, and copies assets into `public/article-assets/`. Review imported content before publishing.

Other helpers include `pnpm compress` for staged image compression and `pnpm photos` for the photo catalogue. After upgrading `@fontsource-variable/source-serif-4`, run `uv run --with fonttools --with brotli scripts/build-fonts.py` to rebuild the trimmed text fonts in `src/assets/fonts/` and `src/styles/fonts.css`. Site-wide title, canonical URL, author information, avatar, and social links live in `src/site/config.ts`.
