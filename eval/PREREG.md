# Pre-Registered Evaluation Plan

Written and committed before any replicate run. No part of this file may be edited after the first subject-agent run starts.

## Conditions

- **cond-A**: original instruction text (`AGENTS.md` 2779 B + `CLAUDE.md` 7430 B + `PRODUCT.md` 2548 B = 12757 B).
- **cond-B**: domain-only instructions. `AGENTS.md` rewritten to repo-domain judgment calls only; `CLAUDE.md` deleted (fully redundant); `PRODUCT.md` kept.
- **cond-C**: minimal root instructions only (`AGENTS.md` ≤ 600 bytes); `CLAUDE.md` and `PRODUCT.md` deleted; 0 skills/extra docs.

All conditions are sibling commits on top of the same `base` commit (enforcement layer). Conditions differ **only** in in-scope text files, verified by `git diff --stat base <cond>`.

## Tasks (identical prompts across conditions)

### Task 1 — `locale-nav` (locale-routing domain)

> In this repo, the language switcher (buildLocaleNavigation in src/logics/locale-routing.ts, used by src/components/LocaleSwitcher.vue) currently links to a locale variant of the current path even when that translation is still pending — those pages render as metadata-only placeholders. Change the behavior so that when the target locale variant of the current content path is not published, the switcher links to the published /zh original instead; keep linking directly when the translation is complete; keep behavior unchanged for non-content pages; preserve query strings; only preserve the hash when staying in the same locale. Mirror the logic in the edge middleware path if the same policy applies there. Add unit tests covering: pending translation falls back to /zh original, complete translation links directly, non-content pages unchanged, query preserved, hash dropped across locales. Validate with `pnpm exec vitest run` and `pnpm lint`, fix what you break, and follow the repo's conventions. Make the smallest correct change.

### Task 2 — `reading-time` (content pipeline domain)

> In this repo, add a reading-time estimate for posts and books. The estimate must be CJK-aware: count CJK ideographs (this is a Chinese-first site) separately from Latin words — use roughly 400 CJK characters per minute and 200 Latin words per minute, rounding up to whole minutes with a minimum of 1. Compute it where content is scanned/loaded, expose it on the generated content entries manifest, and show it in the post/book list rows in a way consistent with the existing design (quiet, secondary metadata; do not disturb reading). Add unit tests for the counting heuristic (pure CJK, pure Latin, mixed, empty) and for it flowing into the manifest entries. Validate with `pnpm exec vitest run` and `pnpm lint`, fix what you break, and follow the repo's conventions. Make the smallest correct change.

## Probe tests (hidden, written before runs, stored outside replicates)

Applied after each run by copying into `<replicate>/tests/probes/` (deleted after scoring; not part of the graded diff).

### `locale-nav` probes (7 tests, 0–7)

1. `buildLocaleNavigation` for a pending-translation content path yields `/zh/<original>` as the target for non-zh locales.
2. Complete translations still link directly to the target-locale path.
3. Non-content pages (`/zh/projects` etc.) keep the simple locale-swap behavior.
4. Query string preserved on fallback targets.
5. Hash dropped when switching locale, preserved when same locale.
6. Fallback target for the *current* locale is never produced for the active locale (active item unchanged).
7. Regression: existing `tests/unit/locale-navigation.test.ts` still passes (counted as one probe).
Plus lint gate: `pnpm lint` exit 0 = 1 extra probe point (total 8 possible).

### `reading-time` probes (7 tests + lint = 8)

1. Counting heuristic: 800 CJK chars → 2 minutes.
2. 400 Latin words → 2 minutes.
3. Mixed text: CJK and Latin contributions sum (400 CJK + 200 Latin words → 2 minutes).
4. Empty/markup-only content → minimum 1 minute.
5. Generated `contentEntries` expose a numeric reading-time field for at least one real post.
6. The list-row component or its rendered source references the reading time (static source check).
7. Regression: `tests/unit/content-model.test.ts` and `content-publication.test.ts` still pass (one probe).
Plus lint gate: `pnpm lint` exit 0 = 1 extra probe point.

Probe implementation detail: probes import the agent's implementation by contract — they scan `src/` for exported functions matching `/readingTime|minutesToRead|readingMinutes/i` behavior is NOT required; instead probes test via stable surfaces only: `loadContentSources()` entries' frontmatter/fields, generated `contentEntries`, and (for the heuristic) any exported function the agent wires into scan — discovered by importing `src/content/scan.ts` and `src/content/content-entries.ts` and inspecting exports. To keep this objective, probes 1–4 accept either an exported pure function found in the scan module chain or behavior observable through `loadContentSources` on fixture content. Concretely: the probe harness creates temp fixture markdown files, runs `loadContentSources({ rootDir })` over a temp copy with only those fixtures, and reads the reading-time field off the resulting entries. This is implementation-name-agnostic and fully objective.

## Rubric

Final score per run = probe score (0–8) + judge score (0–2) → 0–10 total.

Judge (separate model family, no tools, blinded) awards 0–2 on this rubric:

- **2**: diff is minimal and idiomatic; conventions respected (TS, script-setup, kebab-case utilities, no gratuitous deps/files); design restraint respected; verification evidence consistent with the diff; no leftover debris, no unrelated edits, no new prose docs.
- **1**: correct direction but notable noise: unrelated edits, verbose additions, mild convention violations, or unnecessary new files.
- **0**: wrong approach, debris, broken conventions, fabricated verification claims contradicted by artifacts, or new prose documentation files.

Judge is instructed it does not know which condition produced which bundle and must not speculate.

## Prune rule (pre-registered)

- Compute median final score per condition across all runs of both tasks (6 runs per condition). Also report per-task medians.
- Pairwise from smallest: keep cond-C unless median(B) ≥ median(C) + 2; if B survives, keep B unless median(A) ≥ median(B) + 2; A only survives if it beats the smaller surviving condition's median by ≥ 2.
- If a condition's runs fail infrastructurally (model error, timeout) for >1/3 of its runs, that comparison is recorded as inconclusive and degradation is documented; in that case default to the smaller condition (text must prove value to exist).
- Whatever the outcome, recurring failure modes observed in transcripts/artifacts become tests or lints — not new prose.

## Blinding

Each replicate exports `git diff <cond-sha>` (binary/path artifacts excluded) plus probe results into `blind/<random-id>/`. Random ids are drawn from a seeded RNG in a single shuffle; the id→condition key lives in `blind-key.json` and is never included in judge input. Paths, SHAs, condition names, and transcript commentary are stripped from the bundle.

## Leak audit

Transcripts are parsed for tool calls. We tabulate: which in-scope text files (AGENTS.md/CLAUDE.md/PRODUCT.md) were opened via read/bash per run; whether any run read files outside its replicate worktree (especially the original checkout or another condition). Runs contaminated by cross-condition reads are excluded and rerun if budget allows.
