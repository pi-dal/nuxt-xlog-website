# [pi-dal.com](https://pi-dal.com)

[中文](https://pi-dal.com/zh) · [English](https://pi-dal.com/en) · [日本語](https://pi-dal.com/ja) · [RSS](https://pi-dal.com/feed.xml)

I'm pi-dal, a student from Guangdong. This is my public notebook for code, mathematics, physics, books, and everyday life. I write in Chinese and publish selected pieces in English and Japanese.

A few places to start are [The Knowledge Flow](https://pi-dal.com/en/posts/knowledge-flow), [Four-Vectors in Special Relativity](https://pi-dal.com/en/posts/STR-Four-Vector-Basic-Transformation), and [Two Small Poems](https://pi-dal.com/en/posts/Two-Small-Poems). My [reading notes](https://pi-dal.com/zh/books) are in Chinese.

## Inside the notebook

The layout borrows from a Japanese paper planner. Dates sit in the margin, faint rules follow each line of text, and a green marker picks out phrases. Turning a page reverses direction when you go back. The first page opens without animation, and the site respects reduced-motion preferences.

I write in local Markdown. [Vue 3](https://vuejs.org/), [Vite](https://vite.dev/), and [vite-ssg](https://github.com/antfu-collective/vite-ssg) turn the pages into static HTML. [UnoCSS](https://unocss.dev/) supplies the utilities and page transitions. The repository name dates back to an earlier version of the site. You can build it without Nuxt, an xLog account, or an API key.

For a look at how a long article works, open the [four-vectors page](pages/zh/posts/STR-Four-Vector-Basic-Transformation.vue) alongside its [Markdown chapters](src/content/chunked-posts/STR-Four-Vector-Basic-Transformation/). A direct visit serves the complete article and reuses the rendered chapters. In-app navigation loads the chapter modules. The article wrapper handles the table of contents and plays videos as they approach the viewport.

## Run locally

CI uses Node.js 20. The project pins pnpm 10.6.2 in [package.json](package.json).

```sh
git clone https://github.com/pi-dal/nuxt-xlog-website.git
cd nuxt-xlog-website
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3333/zh](http://localhost:3333/zh). Vite refreshes the content lists when you add, edit, or remove a page or chapter.

## Write a post

Create `pages/zh/posts/window-light.md` with frontmatter and a body.

```markdown
---
title: 窗边的光
slug: window-light
type: post
lang: zh
date: 2026-03-08
summary: 记录同一扇窗前的四季光影。
draft: true
---

三月的第一束晨光，刚好落在书页的折角上。
```

Remove `draft: true` to publish at `/zh/posts/window-light`. For a reading note, use `pages/zh/books/` and `type: book`.

- **URLs.** The `slug` sets the last segment of a Markdown article's URL. Vue articles use their filename. Keep the same URL segment across languages.
- **Translations.** Put translations in `pages/en/` or `pages/ja/` and match `lang` to the directory. Set `translationStatus: pending` until the full body is ready, then change it to `complete`.
- **Publication.** Drafts and pending translations stay out of public routes, lists, feeds, and the sitemap. The placeholder bodies `Reading notes.` and `読書ノート。` also count as pending.

An explicit language in the URL takes priority. On a first visit to `/`, the site checks the language cookie, then the browser's preferred languages, and defaults to Chinese. A link to an unavailable translation opens the Chinese original when one exists. Unknown articles go to the 404 page.

## Where to make changes

| Task                                          | Start here                                                                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Change the site URL, author, or social links  | [Site configuration](src/site/config.ts)                                                                           |
| Adjust paper, ink, typography, or motion      | [Design tokens](src/styles/main.css) and [UnoCSS configuration](unocss.config.ts)                                  |
| Change article layout, headings, or media     | [Article wrapper](src/components/WrapperPost.vue) and [Markdown pipeline](src/logics/markdown-pipeline.ts)         |
| Change how content is read or published       | [Content scanner](src/content/scan.ts) and [publication rules](src/content/publication.ts)                         |
| Change language selection or recover old URLs | [Shared routing policy](src/logics/locale-routing.ts) and [book slug mappings](src/content/legacy-book-slugs.json) |

The [manifest generator](scripts/generate-content-entries.ts) splits lists by collection and language so each page only loads its own entries. Edit the source pages instead of the generated `src/content/content-*.ts` files.

## Check and deploy

```sh
pnpm lint
pnpm exec vitest run
pnpm build
pnpm typecheck
pnpm preview
```

On a fresh checkout, run the build before type checking so Vite can generate `auto-imports.d.ts` and `components.d.ts`.

The build writes `dist/`, including prerendered pages, social preview images, RSS, Atom and JSON feeds, the sitemap, and `llms.txt`. To subscribe to just one collection, use the [posts feed](https://pi-dal.com/zh/blog-feed.xml) or [reading notes feed](https://pi-dal.com/zh/books-feed.xml).

On Cloudflare Pages, use `pnpm build` as the build command and `dist` as the output directory. Deploy the repository's [Pages Functions](functions/) alongside the static files. `pnpm preview` serves the static build locally. The [middleware tests](tests/unit/locale-middleware.test.ts) cover HTTP language negotiation and redirects at the edge.

<details>
<summary>Maintenance scripts</summary>

- `pnpm import:articles` imports the legacy export from `Articles/`. Review the generated pages and assets before publishing. Drafts go to `drafts/posts/`.
- `pnpm compress` processes staged images. `pnpm photos` manages the photo catalogue.
- After upgrading Source Serif 4, follow the [font build script](scripts/build-fonts.py) to regenerate the local subsets and CSS.

</details>

## Licenses

The site code is licensed under [MIT](LICENSE). My original writing is licensed under [CC BY-NC-SA 4.0](CC-BY-NC-SA-4.0).
