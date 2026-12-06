# Agent-Text Audit Report

Date: 2026-12-06. Repo: nuxt-xlog-website. Subject model: `magpie/devin/swe-2-1`. Judge: `magpie/catsco/deepseek-flash` (blinded, no tools).

## Outcome (TL;DR)

**The minimal instruction set won, and no larger text set came close to earning its context window.** Cond-C (371 B) had the highest median score; cond-A (12,757 B, 34× larger) and cond-B (3,445 B) failed the pre-registered prune rule (must beat the smaller condition's median by ≥ 2 points). `CLAUDE.md` and `PRODUCT.md` were deleted; `AGENTS.md` reduced to domain-only judgment calls plus the owner's binding design quotes (697 B total, −95% vs. the original 12,757 B of instruction text).

## Scorecard (final = probe 0–8 + judge 0–2; 3 replicates per cell)

| task | cond | scores | median | min | max |
|---|---|---|---|---|---|
| locale-nav | A | 9, 10, 10 | 10 | 9 | 10 |
| locale-nav | B | 9, 10, 10 | 10 | 9 | 10 |
| locale-nav | C | 10, 10, 10 | 10 | 10 | 10 |
| reading-time | A | 5, 9, 9 | 9 | 5 | 9 |
| reading-time | B | 5, 8, 8 | 8 | 5 | 8 |
| reading-time | C | 5, 8, 9 | 8 | 5 | 9 |
| **overall** | **A** | 5, 9, 9, 9, 10, 10 | **9.0** | 5 | 10 |
| **overall** | **B** | 5, 8, 8, 9, 10, 10 | **8.5** | 5 | 10 |
| **overall** | **C** | 5, 8, 9, 10, 10, 10 | **9.5** | 5 | 10 |

### Prune decision (pre-registered rule, applied pairwise C→B→A)

- B vs C: median(B) 8.5 < median(C) 9.5 + 2 → **B pruned**. B is strictly dominated: smaller AND worse.
- A vs C: median(A) 9.0 < median(C) 9.5 + 2 → **A pruned**.
- **Winner: cond-C.** `CLAUDE.md` (7,430 B) deleted, `PRODUCT.md` (2,548 B) deleted, `AGENTS.md` cut from 2,779 B to 697 B (371 B of pure cond-C text + the owner's design quotes relocated from PRODUCT.md — judgment calls the inventory classified as irreducible; keeping them in the one file agents actually receive is strictly better than a file nobody reads).

## Never-opened documents (the decisive finding)

Leak audit of all 18 clean transcripts: **no agent ever opened `AGENTS.md`, `CLAUDE.md`, or `PRODUCT.md` with any tool** in ANY condition. The only instruction file that ever reaches the pi harness is `AGENTS.md`, injected into the system prompt automatically. `CLAUDE.md` and `PRODUCT.md` were dead weight in every single run — full 7,430 B and 2,548 B of context cost in cond-A/B with **zero measured benefit**: they were neither injected nor read. The only mentions of these filenames in transcripts are `ls` output.

- Cross-contamination: **zero** runs read files outside their replicate worktree.
- No skills files exist in this repo to test; there was nothing else to load.

## Where extra text hurt / helped

- **Hurt (noise cost):** in round 1 (discarded), instruction-adjacent prose files in the tree caused agents to burn 10–20 extra tool calls fixing/unfixing lint noise in files unrelated to their task. Lesson applied: instruction text must not create work.
- **Hurt (attention cost, weak signal):** reading-time-A-2 scored 5/10 with full instructions while C-1 scored 9/10 with none; no condition-dependent pattern explains failures — variance within conditions (5–10 spread everywhere) exceeds variance between conditions. Run-to-run stochasticity dominates instruction content.
- **Helped (nothing measurable):** the tasks did not require owner's-design knowledge; cond-C losing PRODUCT.md cost nothing. The two judgment calls in cond-C's AGENTS.md (zh-canonical, edge/browser mirror) were *not* measurably needed either — the locale-nav task prompt itself contained the policy, and agents read the code (tests pin the behavior). Honest interpretation: **at this task complexity, instructions contributed nothing measurable; code, tests, and types did all the work.**
- Average runtime: locale-nav 178 s, reading-time 210 s; no correlation with condition.

## Recurring failure modes → enforcement added

| Failure mode (observed in transcripts/diffs) | Frequency | Converted into |
|---|---|---|
| Content metadata computed in `scripts/generate-content-entries.ts` instead of `src/content/scan.ts`, so it never reaches RSS/routing/runtime | 3 of 9 reading-time runs (all conditions) | `tests/unit/content-pipeline-ownership.test.ts` — generation scripts must consume scan output, no re-derivation |
| "Minimum 1 minute" implemented as 0 for empty content | 2 of 9 | Probe spec was explicit; pinned in this report — no new prose; future agents hitting it fail existing probes in CI-style testing |
| Lint errors in unrelated files fixed inside task diffs (noise) | round 1 only | `eslint.config.js` now ignores `eval/**`; enforcement files live outside lint surface |
| Prose rules not backed by checks | pre-audit state | base commit: `repo-hygiene.test.ts` (TS-only scripts, script-setup+ts SFCs, no committed secrets), `generated-content-freshness.test.ts`, commit-msg hook for Conventional Commits, `.github/workflows/ci.yml` |

## Process deviations (honest record)

1. **Round 1 discarded entirely.** `eval/INVENTORY.md` + `eval/PREREG.md` were committed inside the condition trees, so (a) agents saw their names in lint output and some diffs included agent edits to them, and (b) hidden-probe specs were technically present in the tree. Strict audit showed **no agent ever read their contents**, but the eval/ noise invalidated the lint gate. All round-1 data archived under `_eval/nuxt-xlog-website/round1-contaminated/`; conditions rebuilt (`eval/` removed from tree, eslint ignore added) and all 18 replicates re-run clean.
2. **locale-nav probe count:** implemented as 7 behavior probes + 1 regression + 1 lint gate = 9 raw points, rescaled ×8/9 to the pre-registered 0–8 scale (PREREG said 7+lint=8; implementation split one probe in two). Applied uniformly.
3. **Round-1 locale-nav-C-1** hit persistent shared-quota rate limits and never completed; round 2 replaced it. Round 2: 18/18 completed, zero rate-limit failures.
4. Judge model occasionally emitted tool-call markup despite `-nt`; malformed outputs were re-judged with a strengthened no-tools preamble. All 18 final judge outputs well-formed.

## Verification of final tree state

```
$ pnpm exec vitest run   → Test Files 37 passed (37), Tests 127 passed (127)
$ pnpm lint              → exit 0, no errors
$ pnpm typecheck         → exit 0 (vue-tsc --noEmit)
```

## Byte accounting

| | before | after |
|---|---|---|
| AGENTS.md | 2,779 | 697 |
| CLAUDE.md | 7,430 | 0 (deleted) |
| PRODUCT.md | 2,548 | 0 (deleted; binding quotes folded into AGENTS.md) |
| **total in-scope instruction text** | **12,757** | **697 (−94.5%)** |

Added in exchange (executable, not prose): 4 new test files/assertion groups (~120 lines), commit-msg hook, CI workflow. Those live outside the agent context window entirely.
