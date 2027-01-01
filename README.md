# geneius

A browser-based puzzle game where the player reconstructs and perturbs real molecular pathways. The ten pathways are hand-curated and shipped as static files, so the game runs anywhere a browser does.

> **Status**: ten hand-curated pathways, playable on desktop and phone. Not online yet; see [Putting it online](#putting-it-online).

## How it plays today

1. **Level select** — ten textbook pathways ordered by difficulty, from the MAPK / ERK cascade (★) up to TLR4 → NF-κB (★★★★★). Cleared puzzles display a 0–3 star rating based on your best score.
2. **Puzzle screen** — the pathway graph is shown with most edges intact and a difficulty-scaled subset hidden. Pick a **regulator**, a **target**, and an edge **kind** (activating / inhibitory) from the palette to propose a missing edge. The board updates with your placement as a dashed line. Tap **Hint** (up to three per puzzle) to reveal a missing edge as a dashed gray ghost slot; each hint costs 25 score points.
3. **Check** — the engine compares every placement to ground truth. Correct placements turn green; wrong ones go red. Solve all hidden edges with no wrong placements to win. Your score is `correct × 100 − hints × 25 − floor(seconds / 10)` (capped, floored at 0) and converts to 0–3 stars relative to the best score for that puzzle.

Hidden edges are chosen deterministically from a seeded RNG (Mulberry32 keyed on `pathway-id:difficulty`) so puzzles are reproducible and shareable.

## Local development

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # vitest run (unit tests)
pnpm typecheck    # tsc -b --noEmit
pnpm lint         # eslint .
pnpm e2e:install  # one-time: install Chromium for Playwright
pnpm e2e          # playwright end-to-end against `pnpm preview`
pnpm build        # static site → dist/
pnpm check        # lint + typecheck + vitest in one go
```

CI runs lint, typecheck, unit tests, build and the end-to-end tests on push / PR.

## Putting it online

Either host works; nothing goes live until you switch one on.

**GitHub Pages** (needs a public repository, or a paid GitHub plan)

1. Settings → Pages → Source: **GitHub Actions**.
2. Actions → **deploy** → Run workflow. Later pushes to `main` deploy themselves.
3. The game is served at `https://<owner>.github.io/geneius/`.

If the repository is renamed, change `VITE_BASE` in `.github/workflows/deploy.yml`.

**Netlify** (works while the repository is private)

Import the repository at [app.netlify.com/start](https://app.netlify.com/start); `netlify.toml` has the build settings.

## Architecture

- `src/data/` — zod-validated pathway schema and a fetch-based loader. Pathway data lives in `public/data/pathways.json`.
- `src/engine/` — pure-TS, framework-free puzzle engine: `generatePuzzle`, `applyEdgePlacement`, `checkSolution`, plus a `mulberry32` RNG. 17 unit tests cover the contract.
- `src/store/` — Zustand slices. `puzzleStore` wraps the engine for the active puzzle; `progressStore` persists cleared pathways to `localStorage` (with an in-memory fallback for environments without `window`).
- `src/components/` — `PathwayBoard` (Cytoscape.js host), `HUD`, `GenePalette`. Each has Vitest + Testing Library coverage where it makes sense.
- `src/pages/` — `LevelSelect` and `Puzzle`, wired through `react-router-dom`.
- `e2e/puzzle-flow.spec.ts` — Playwright spec that solves the MAPK tutorial end-to-end against `pnpm preview`.
- `scripts/build-data/` — opt-in Reactome importer (`pnpm exec tsx scripts/build-data/index.ts --reactome R-HSA-…`). The 10 canonical puzzles are still hand-curated; this CLI proves out the schema mapping and is exercised against fixture HTTP responses in `fetch-reactome.test.ts`.

## Roadmap

The build is split into eight steps (see [`docs/plans/`](docs/plans/) for the long-form plan).

1. ✅ **MVP** — bootstrap + 5 hand-curated puzzles + place-the-edge mechanic
2. ✅ Scoring, hints and an opt-in Reactome importer
3. ✅ **Perturbation visualization** — cut an edge → logFC cascade
4. **Hard mode + assay tools** — co-IP, RNA-seq, CRISPR screen, ChIP-seq
5. Synthetic lethality + haploinsufficiency puzzle types
6. Point mutations + up/downregulation modifiers
7. Disease-model campaigns (CF, BRCA, KRAS, …)
8. Cell-type backgrounds

## Biology sources

- **Reactome** — pathway topology for the opt-in importer (CC BY 4.0); the shipped pathways do not use it. [reactome.org](https://reactome.org/)
- **STRING** — protein–protein interactions, intended for a build-time fetcher; not used yet. [string-db.org](https://string-db.org/)
- **Inspiration**: Cui et al., _TxPert: using multiple knowledge graphs for prediction of transcriptomic perturbation effects_, Nature Biotech 2026 ([doi:10.1038/s41587-026-03113-4](https://www.nature.com/articles/s41587-026-03113-4)). No model is integrated — perturbation deltas are deterministic rule-based propagation over the topology, so puzzles are always solvable from the graph alone.

Legacy print-card-game design is preserved under [`docs/legacy/`](docs/legacy/README.md) and contains real-variant content reusable in later PRs.

## License

To be decided; upstream Reactome / STRING attributions will be retained per their licences.
