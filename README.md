# phylogenius

A browser-based puzzle game where the player reconstructs and perturbs real molecular pathways. Built on Reactome topology and STRING protein–protein interactions, pre-baked as static assets so the game runs anywhere a browser does.

> Status: pre-MVP. The first playable puzzle lands in `feat/mvp-pathway-reconstruction`.

## What's here today

- TypeScript + React 19 + Vite scaffold
- Vitest + Testing Library for unit tests
- Playwright for end-to-end
- ESLint + strict tsconfig
- Legacy print-card-game design preserved under [`docs/legacy/`](docs/legacy/README.md)

## Local development

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # vitest run
pnpm typecheck    # tsc -b --noEmit
pnpm lint         # eslint .
pnpm e2e          # playwright (requires `pnpm e2e:install` once)
pnpm build        # static site → dist/
```

## Roadmap

The build is split into eight incremental PRs (see the design notes in `docs/`):

1. **MVP** — bootstrap + 5 hand-curated Reactome puzzles + place-the-edge mechanic
2. Difficulty curve + scoring + level select
3. Perturbation visualization (remove an edge → UMAP/force/logFC update)
4. Hard mode + assay tools (co-IP, RNA-seq, CRISPR screen, ChIP-seq)
5. Synthetic lethality + haploinsufficiency puzzle types
6. Point mutations + up/downregulation modifiers
7. Disease-model campaigns (CF, BRCA, KRAS, etc.)
8. Cell-type backgrounds

## Biology sources

- **Reactome** — pathway topology (CC BY 4.0). [reactome.org](https://reactome.org/)
- **STRING** — protein–protein interactions, prefetched at build time. [string-db.org](https://string-db.org/)
- **Inspiration**: Cui et al., _TxPert: using multiple knowledge graphs for prediction of transcriptomic perturbation effects_, Nature Biotech 2026 ([doi:10.1038/s41587-026-03113-4](https://www.nature.com/articles/s41587-026-03113-4)). No model is integrated — perturbation deltas are deterministic rule-based propagation over the topology, so puzzles are always solvable from the graph alone.

## License

To be decided; pathway data attributions retained per upstream licences.
