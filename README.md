# phylogenius

A browser-based puzzle game where the player reconstructs and perturbs real molecular pathways. Built on Reactome topology and STRING protein–protein interactions, pre-baked as static assets so the game runs anywhere a browser does.

> **Status**: MVP working locally on `feat/mvp-pathway-reconstruction`. Five hand-curated tutorial puzzles, place-the-edge mechanic, deterministic win condition. Deployment to GitHub Pages is wired but not yet pushed.

## How it plays today

1. **Level select** — ten textbook pathways ordered by difficulty, from the MAPK / ERK cascade (★) up to TLR4 → NF-κB (★★★★★). Cleared puzzles display a 0–3 star rating based on your best score.
2. **Puzzle screen** — the pathway graph is shown with most edges intact and a difficulty-scaled subset hidden. Pick a **regulator**, a **target**, and an edge **kind** (activating / inhibitory) from the palette to propose a missing edge. The board updates with your placement as a dashed line. Tap **Hint** (up to three per puzzle) to reveal a missing edge as a dashed gray ghost slot; each hint costs 25 score points.
3. **Check** — the engine compares every placement to ground truth. Correct placements turn green; wrong ones go red. Solve all hidden edges with no wrong placements to win. Your score is `correct × 100 − hints × 25 − floor(seconds / 10)` (capped, floored at 0) and converts to 0–3 stars.

Hidden edges are chosen deterministically from a seeded RNG (Mulberry32 keyed on `pathway-id:difficulty`) so puzzles are reproducible and shareable.

## Local development

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # vitest run (36 unit tests)
pnpm typecheck    # tsc -b --noEmit
pnpm lint         # eslint .
pnpm e2e:install  # one-time: install Chromium for Playwright
pnpm e2e          # playwright end-to-end against `pnpm preview`
pnpm build        # static site → dist/
pnpm check        # lint + typecheck + vitest in one go
```

CI runs everything above on push / PR; the deploy workflow ships `dist/` to GitHub Pages under `/phylogenius/` (path injected via `VITE_BASE`).

## Architecture

- `src/data/` — zod-validated pathway schema and a fetch-based loader. Pathway data lives in `public/data/pathways.json`.
- `src/engine/` — pure-TS, framework-free puzzle engine: `generatePuzzle`, `applyEdgePlacement`, `checkSolution`, plus a `mulberry32` RNG. 17 unit tests cover the contract.
- `src/store/` — Zustand slices. `puzzleStore` wraps the engine for the active puzzle; `progressStore` persists cleared pathways to `localStorage` (with an in-memory fallback for environments without `window`).
- `src/components/` — `PathwayBoard` (Cytoscape.js host), `HUD`, `GenePalette`. Each has Vitest + Testing Library coverage where it makes sense.
- `src/pages/` — `LevelSelect` and `Puzzle`, wired through `react-router-dom`.
- `e2e/puzzle-flow.spec.ts` — Playwright spec that solves the MAPK tutorial end-to-end against `pnpm preview`.
- `scripts/build-data/` — opt-in Reactome importer (`pnpm exec tsx scripts/build-data/index.ts --reactome R-HSA-…`). The 10 canonical puzzles are still hand-curated; this CLI proves out the schema mapping and is exercised against fixture HTTP responses in `fetch-reactome.test.ts`. `pnpm build:data:check` runs the no-op path used by CI.

## Roadmap

The build is split into eight incremental PRs (see `~/.claude/plans/https-github-com-ctr26-phylogenius-using-sprightly-wigderson.md` for the long-form plan).

1. ✅ **MVP** — bootstrap + 5 hand-curated puzzles + place-the-edge mechanic (this branch)
2. Difficulty curve + scoring + a real Reactome / STRING fetch pipeline
3. **Perturbation visualization** — remove an edge → UMAP / force / logFC update
4. **Hard mode + assay tools** — co-IP, RNA-seq, CRISPR screen, ChIP-seq
5. Synthetic lethality + haploinsufficiency puzzle types
6. Point mutations + up/downregulation modifiers
7. Disease-model campaigns (CF, BRCA, KRAS, …)
8. Cell-type backgrounds

## Biology sources

- **Reactome** — pathway topology (CC BY 4.0). [reactome.org](https://reactome.org/)
- **STRING** — protein–protein interactions, intended for PR #2's build-time fetcher. [string-db.org](https://string-db.org/)
- **Inspiration**: Cui et al., _TxPert: using multiple knowledge graphs for prediction of transcriptomic perturbation effects_, Nature Biotech 2026 ([doi:10.1038/s41587-026-03113-4](https://www.nature.com/articles/s41587-026-03113-4)). No model is integrated — perturbation deltas are deterministic rule-based propagation over the topology, so puzzles are always solvable from the graph alone.

Legacy print-card-game design is preserved under [`docs/legacy/`](docs/legacy/README.md) and contains real-variant content reusable in later PRs.

## License

To be decided; upstream Reactome / STRING attributions will be retained per their licences.
