# geneius

A browser-based puzzle game about CRISPR and gene expression. You get a set of genes and their expression levels. Knock genes out, read what changes, and work out the real pathway that connects them.

**Play it: <https://ctr26.github.io/geneius/>**

## How it plays

1. **Pick a level.** Ten textbook pathways, from the MAPK / ERK cascade (★) to p53 and JAK-STAT with their feedback loops (★★★★★). Every link is hidden; you are told only how many there are.
2. **Knock a gene out.** Pick a gene, then **Knock out**. The result is drawn as expression data: a strip of single cells per gene, or a bar of bulk replicates, against control. Under each gene is its exact log₂ change, and a heatmap keeps every experiment side by side.
3. **Reason in the notebook.** The notebook has one square for every "this gene acts on that gene". Mark a square *activates* or *inhibits* to draw the link, or cross it out once the data rules it out. Four rules do all the work: a knockout is −4, each link passes on half, regulators add up, and a gene that does not move is not downstream.
4. **Show me a step** gives the next thing your data proves, with the reason: a link, a row of squares to cross out, or the knockout worth running next.
5. **Check** once you have drawn the right number of links. Knockouts, steps and wrong checks each cost one experiment, and staying within the level's target earns three stars. Reloading the page starts the level afresh.

### The model

- A knockout sets a gene's log₂ change to −4. Each link passes on half of its regulator's change, and an inhibitory link flips the sign. Effects add up, and feedback loops are solved to their steady state.
- The pathways are real; the numbers are not measurements. "Expression" stands in for how active each gene is, because much real signalling changes a protein's activity rather than its expression.
- No level needs a guess. `src/engine/levels.test.ts` checks that exactly one map fits the full set of knockouts, and that a player who uses no biology knowledge can usually earn three stars. The game also shows how many maps still fit the data so far.
- Every level can be reasoned out one step at a time. `src/engine/deduce.test.ts` follows the game's own steps through each level and checks that none is ever wrong.
- The scatter of cells and replicates in the plots is drawn for show from a fixed seed. Each gene's mean is exactly the model's value.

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

**GitHub Pages** is live: every push to `main` redeploys <https://ctr26.github.io/geneius/>. If the repository is renamed, change `VITE_BASE` in `.github/workflows/deploy.yml`.

**Netlify** also works: import the repository at [app.netlify.com/start](https://app.netlify.com/start); `netlify.toml` has the build settings.

## Architecture

- `src/data/` — zod-validated pathway schema and a fetch-based loader. Pathway data lives in `public/data/pathways.json`.
- `src/engine/`: pure TypeScript with no framework. `expression.ts` is the knockout model, `identify.ts` works out which maps fit the data, `deduce.ts` turns that into the next step of reasoning, and `puzzle.ts` holds the player's map, experiments and stars.
- `src/store/`: Zustand slices. `puzzleStore` wraps the engine for the active puzzle; `progressStore` saves cleared pathways and stars to `localStorage`.
- `src/components/`: `ExpressionFigure` (the single-cell and bulk plots), `ExperimentTable` (the heatmap), `DeductionGrid` (the notebook) and `PathwayBoard` (Cytoscape.js).
- `src/pages/` — `LevelSelect` and `Puzzle`, wired through `react-router-dom`.
- `e2e/puzzle-flow.spec.ts` — Playwright spec that plays levels on desktop and phone sizes against `pnpm preview`.
- `scripts/build-data/` — opt-in Reactome importer (`pnpm exec tsx scripts/build-data/index.ts --reactome R-HSA-…`). The 10 canonical puzzles are still hand-curated; this CLI proves out the schema mapping and is exercised against fixture HTTP responses in `fetch-reactome.test.ts`.

## Roadmap

The build is split into steps (see [`docs/plans/`](docs/plans/) for the long-form plan).

1. ✅ **MVP** — bootstrap + 5 hand-curated puzzles + place-the-edge mechanic
2. ✅ Scoring, hints and an opt-in Reactome importer
3. ✅ **CRISPR and expression** — knock genes out, read the change, draw the map
4. ✅ **Logic puzzle** — expression drawn as data, a notebook grid, steps that explain themselves
5. **More assays** — co-IP, ChIP-seq, double knockouts
6. Synthetic lethality + haploinsufficiency puzzle types
7. Point mutations + up/downregulation modifiers
8. Disease-model campaigns (CF, BRCA, KRAS, …)
9. Cell-type backgrounds

## Biology sources

- **Reactome** — pathway topology for the opt-in importer (CC BY 4.0); the shipped pathways do not use it. [reactome.org](https://reactome.org/)
- **STRING** — protein–protein interactions, intended for a build-time fetcher; not used yet. [string-db.org](https://string-db.org/)
- **Inspiration**: Cui et al., _TxPert: using multiple knowledge graphs for prediction of transcriptomic perturbation effects_, Nature Biotech 2026 ([doi:10.1038/s41587-026-03113-4](https://www.nature.com/articles/s41587-026-03113-4)). No model is integrated — the changes come from the simple linear model above.

Legacy print-card-game design is preserved under [`docs/legacy/`](docs/legacy/README.md) and contains real-variant content reusable in later PRs.

## License

To be decided; upstream Reactome / STRING attributions will be retained per their licences.
