# NEXT — phylogenius

> Updated **2026-06-13** after audit. State has advanced since prior notes.

## What this is
Browser **pathway-reconstruction puzzle** (pivoted from a print card game).
Stack: Vite + TypeScript + React + Vitest + Playwright, Zustand stores, seeded
RNG. 5 real Reactome pathways seeded.

## Current state (audit 2026-06-13)
- Branch: **`feat/pr-4-netlify-deploy`** (advanced past `feat/mvp-pathway-reconstruction`).
- Last commit: `673d729` 2026-05-15 *chore: netlify deploy config*.
- **19 unpushed commits** ahead of origin.
- 85 tests passing (11 files, mix of Vitest unit + Playwright e2e).
- `netlify.toml` committed; deploy still **pending `netlify login`**.

## What's blocking shipping
1. `netlify login` — interactive, user action required.
2. Push of the 19 local commits — `gh auth` invalid; HTTPS push needs creds.

Once both auth steps clear, `git push origin feat/pr-4-netlify-deploy &&
netlify deploy --prod` is the whole remaining motion.

## Next actions (ordered)
1. `npm ci && npm test && npm run test:e2e` — confirm 85 green.
2. **User: `netlify login`** (interactive).
3. **User: `gh auth login --scopes "repo,workflow,read:org"`** (interactive).
4. `git push origin feat/pr-4-netlify-deploy` (19 commits).
5. `netlify deploy --prod` (uses committed `netlify.toml`).
6. Smoke-test the deployed URL: 5 Reactome pathways selectable, Zustand state
   persists across reloads, seeded RNG reproducible.
7. **Land/triage PRs #2 (Reactome fetcher) and #3 (perturbation viz)**: review,
   resolve conflicts, merge.
8. Continue reusing `docs/legacy/human_genetics_deck.md` for additional
   pathway puzzles.

## Don't do
- Don't auto-push (per repo CLAUDE.md). User-gated only.
- Don't merge PRs #2/#3 without conflict-checking against the 19 local commits.

## Blockers
- Netlify auth (interactive).
- `gh` auth (invalid token — same blocker as theodin and mordred-rs).
