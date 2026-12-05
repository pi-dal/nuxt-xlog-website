# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Readers who come for pi-dal's writing: people curious about code, mathematics, physics, tools, books, and the author's life. They arrive from feeds, search, or links, mostly to read one article from start to finish, often on a phone. (Inferred from site content; not interviewed.)

## Product Purpose

pi-dal's personal site and public notebook: blog posts, book notes, projects, a contact page, and a link out to a separate photography site. Success means reading feels effortless on any device, and the site feels like a calm place to stay.

## Positioning

A single person's honest notebook, written in Chinese and translated into English and Japanese. "It does not seek completeness, only honesty." (from pages/zh/index.md)

## Operating Context

- Three locales: `/zh` (original), `/en`, `/ja`; pending translations must not appear as published.
- Content: long-form posts with code (Shiki/twoslash), KaTeX math, images, footnotes, alerts, and a TOC; book notes; projects list.
- RSS feeds per locale; Cloudflare Pages static deploy via vite-ssg.

## Capabilities and Constraints

- Vite + Vue 3 + vite-ssg + UnoCSS; Markdown pages under `pages/<locale>/`.
- Light and dark themes with a user toggle.
- Production build disables remote webfont fetching (`NO_WEBFONT_FETCH=1`); fonts must be bundled locally or be system fonts.
- CJK text is primary; any type choice must handle Simplified Chinese and Japanese.

## Brand Commitments

- Name: pi-dal. Avatar at `public/avatar.webp`.
- Owner's binding brief (2026-12-05): "The entire design needs to be redone… consider the overall reading experience and design sensibility; it should embody the idea that the greatest truths are the simplest (大道至简)."
- Owner's direction (2026-12-05, follow-up): "It could be similar to a Japanese planner/journal, but it should also have some animation, and yet remain plain and simple."
- Owner's color direction (2026-12-05): no orange; prefers understated combinations such as green and white. Palette: white paper, green-black ink, one pine-green accent, a pale green marker.
- License line: CC BY-NC-SA 4.0, 2020–present.

## Evidence on Hand

Real posts, book notes, and projects in `pages/`. No testimonials, metrics, or press. Do not invent any.

## Product Principles

1. Reading comes first; everything else stays out of the way.
2. Remove before adding. Every element must earn its place.
3. One voice across three languages.
4. Fast and calm on every device.
