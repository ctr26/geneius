# Game Completion Implementation Plan

> Superseded in part (January 2027): CRISPR knockouts and gene expression are now the whole game, so the edge-hiding puzzle, time-based score and edge-cutting described below are gone. See the README.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Take phylogenius from MVP (PR #1 – place-the-edge with 5 puzzles) to a fully playable pathway puzzle game spanning content depth, perturbation visualization, hard mode + assays, synthetic lethality, point mutations, disease campaigns and cell-type backgrounds.

**Architecture:** All additions are layered on top of the existing pure-TS engine in `src/engine/` and the Zustand stores in `src/store/`. The engine grows three new modules: `propagation.ts` (rule-based logFC cascade), `modifiers.ts` (node-level GoF/LoF), and `assays.ts` (hint tools). UI grows three new pane types: `PerturbationPanel`, `AssayPanel`, `DiseaseHud`. All puzzle data stays in `public/data/*.json`, generated either by hand or by `scripts/build-data/` (new in PR #2). The deterministic seeded RNG remains the source of truth so every puzzle ships with a unique reproducible answer.

**Tech Stack:** Existing — Vite + React 19 + TS 6 strict + Cytoscape.js + Zustand + Vitest + Playwright. New: Plotly.js (`react-plotly.js`) for logFC bar / UMAP. No backend, no model inference.

---

## Cross-cutting principles

1. **TDD throughout.** Every new engine function gets unit tests in the same step it's introduced. Every new component gets a Testing Library smoke test where the DOM is meaningful.
2. **No model inference.** Perturbation deltas come from rule-based BFS over the directed pathway. The rules:
   - Cut an *activating* edge `R → T`: target T logFC = `-1.5 × weight`.
   - Cut an *inhibitory* edge `R ⊣ T`: target T logFC = `+1.5 × weight`.
   - Propagate from T through the kept-edge DAG: multiply by 0.6 per hop along activating edges (sign preserved) and flip sign through inhibitory edges. Stop when |logFC| < 0.2.
   - Cycles: cap at 5 hops total to keep things deterministic.
3. **Data lives in `public/data/`.** Hand-curated JSON is fine. Real Reactome / STRING fetcher comes in PR #2 but must produce schema-identical JSON.
4. **Commits stay local.** No `git push` or `gh pr create` from the agent — the user pushes when ready (per `~/.claude/CLAUDE.md`).
5. **Each PR is its own branch off `feat/mvp-pathway-reconstruction` (or off `main` once that's merged).** Branch name format: `feat/pr-N-<slug>`.

---

## PR #2 — Scoring, hints, and content depth

**Goal:** make pathway reconstruction feel like a game with progression, not a static puzzle. Add a scoring system, a hint mechanic, and 5 more hand-curated pathways (10 total). Begin the Reactome fetcher as a future-proof, opt-in script.

**Branch:** `feat/pr-2-scoring-hints`

**Acceptance criteria:**
- Player gets a numeric score on win, broken down by edges placed correctly, hints used, time elapsed.
- LevelSelect shows a per-puzzle star count (0–3) based on the player's best score.
- Up to 3 hints per puzzle; each hint reveals one missing edge as a dashed "ghost" slot on the board.
- 10 total pathways, ordered by difficulty.
- A new `scripts/build-data/` fetcher (opt-in via `pnpm build:data --source=reactome`) can pull a Reactome pathway JSON by stable ID and emit the same schema. Five existing hand-curated pathways remain canonical; the fetcher is exercised in tests against fixture HTTP responses.

**New / modified files:**
- `src/engine/scoring.ts` (new) — pure scoring function
- `src/engine/scoring.test.ts` (new)
- `src/engine/hints.ts` (new) — `revealHint(puzzle)` returns one not-yet-revealed hidden edge and marks it on the puzzle
- `src/engine/hints.test.ts` (new)
- `src/engine/puzzle.ts` (modify) — extend `Puzzle` with `revealedHints: Edge[]` and `hintsUsed: number`
- `src/store/puzzleStore.ts` (modify) — `hint()` action; expose `score` derived state
- `src/store/progressStore.ts` (modify) — `bestStars: Record<string, number>`, `recordWin(pathwayId, stars)`
- `src/components/HUD.tsx` (modify) — show score, hint button (disabled at 3/3)
- `src/components/PathwayBoard.tsx` (modify) — render revealed hints as dashed ghost slots
- `src/pages/LevelSelect.tsx` (modify) — show stars
- `public/data/pathways.json` (modify) — add 5 more pathways: Insulin signaling, Hedgehog, Notch, NF-κB classical (different from TLR4), Hypoxia HIF1α
- `scripts/build-data/` (new) — `fetch-reactome.ts`, `emit.ts`, `index.ts`
- `scripts/build-data/fetch-reactome.test.ts` (new)

### Task 2.1 — Scoring function (TDD)

**Files:**
- Create: `src/engine/scoring.ts`
- Test: `src/engine/scoring.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
// src/engine/scoring.test.ts
import { describe, expect, it } from 'vitest'
import { computeScore } from './scoring'

describe('computeScore', () => {
  it('gives 100 base points per correctly placed edge', () => {
    expect(computeScore({ correct: 3, hintsUsed: 0, elapsedSeconds: 0 })).toBe(300)
  })

  it('subtracts 25 per hint used', () => {
    expect(computeScore({ correct: 3, hintsUsed: 2, elapsedSeconds: 0 })).toBe(250)
  })

  it('subtracts 1 point per 10 elapsed seconds, capped at 100', () => {
    expect(computeScore({ correct: 1, hintsUsed: 0, elapsedSeconds: 200 })).toBe(80)
    expect(computeScore({ correct: 1, hintsUsed: 0, elapsedSeconds: 99999 })).toBe(0)
  })

  it('never returns negative', () => {
    expect(computeScore({ correct: 0, hintsUsed: 3, elapsedSeconds: 9999 })).toBe(0)
  })
})

describe('starsForScore', () => {
  it('returns 3 stars for score ≥ 250', () => {
    expect(starsForScore(300)).toBe(3)
    expect(starsForScore(250)).toBe(3)
  })
  it('returns 2 stars for 150 ≤ score < 250', () => {
    expect(starsForScore(200)).toBe(2)
  })
  it('returns 1 star for 50 ≤ score < 150', () => {
    expect(starsForScore(100)).toBe(1)
  })
  it('returns 0 for score < 50', () => {
    expect(starsForScore(40)).toBe(0)
  })
})
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm test src/engine/scoring.test.ts
```

Expected: FAIL with "computeScore is not defined".

- [ ] **Step 3: Implement**

```ts
// src/engine/scoring.ts
export interface ScoreInput {
  correct: number
  hintsUsed: number
  elapsedSeconds: number
}

export function computeScore({ correct, hintsUsed, elapsedSeconds }: ScoreInput): number {
  const base = correct * 100
  const hintPenalty = hintsUsed * 25
  const timePenalty = Math.min(100, Math.floor(elapsedSeconds / 10))
  return Math.max(0, base - hintPenalty - timePenalty)
}

export function starsForScore(score: number): 0 | 1 | 2 | 3 {
  if (score >= 250) return 3
  if (score >= 150) return 2
  if (score >= 50) return 1
  return 0
}
```

- [ ] **Step 4: Run to confirm pass**

```bash
pnpm test src/engine/scoring.test.ts
```

Expected: PASS, 8 tests.

- [ ] **Step 5: Commit**

```bash
git add src/engine/scoring.ts src/engine/scoring.test.ts
git commit -m "feat(engine): scoring function with hint and time penalties"
```

### Task 2.2 — Hint engine (TDD)

**Files:**
- Create: `src/engine/hints.ts`, `src/engine/hints.test.ts`
- Modify: `src/engine/puzzle.ts` (extend `Puzzle` interface, init `revealedHints: []`, `hintsUsed: 0`)

- [ ] **Step 1: Extend Puzzle type** in `src/engine/puzzle.ts`:

```ts
export interface Puzzle {
  // ...existing fields
  revealedHints: Edge[]
  hintsUsed: number
}
```

Update `generatePuzzle` to initialize both fields to `[]` and `0`. Update existing tests if they spread `Puzzle` objects to include the new fields.

- [ ] **Step 2: Write the failing tests**

```ts
// src/engine/hints.test.ts
import { describe, expect, it } from 'vitest'
import { generatePuzzle } from './puzzle'
import { revealHint } from './hints'
import type { PathwayGraph } from '../data/types'

const path: PathwayGraph = {
  /* tiny pathway, 4 edges, difficulty 2 */
}

describe('revealHint', () => {
  it('returns a hidden edge that is not yet revealed', () => {
    const p = generatePuzzle(path, { difficulty: 2, seed: 1 })
    const { puzzle, edge } = revealHint(p)
    expect(p.hiddenEdges.map((e) => e.id)).toContain(edge.id)
    expect(puzzle.revealedHints.map((e) => e.id)).toContain(edge.id)
    expect(puzzle.hintsUsed).toBe(1)
  })

  it('does not double-reveal', () => {
    let p = generatePuzzle(path, { difficulty: 2, seed: 1 })
    p = revealHint(p).puzzle
    p = revealHint(p).puzzle
    expect(p.revealedHints).toHaveLength(2)
    expect(new Set(p.revealedHints.map((e) => e.id)).size).toBe(2)
  })

  it('throws when no hints remain', () => {
    let p = generatePuzzle(path, { difficulty: 2, seed: 1 })
    for (let i = 0; i < p.hiddenEdges.length; i++) p = revealHint(p).puzzle
    expect(() => revealHint(p)).toThrow(/No more hints/)
  })
})
```

- [ ] **Step 3: Implement**

```ts
// src/engine/hints.ts
import type { Edge } from '../data/types'
import type { Puzzle } from './puzzle'

export function revealHint(puzzle: Puzzle): { puzzle: Puzzle; edge: Edge } {
  const revealed = new Set(puzzle.revealedHints.map((e) => e.id))
  const next = puzzle.hiddenEdges.find((e) => !revealed.has(e.id))
  if (!next) throw new Error('No more hints available for this puzzle')
  return {
    puzzle: {
      ...puzzle,
      revealedHints: [...puzzle.revealedHints, next],
      hintsUsed: puzzle.hintsUsed + 1,
    },
    edge: next,
  }
}
```

- [ ] **Step 4: Run all tests**

```bash
pnpm test
```

Expected: PASS, all previous + new tests.

- [ ] **Step 5: Commit**

```bash
git add src/engine/hints.ts src/engine/hints.test.ts src/engine/puzzle.ts src/engine/puzzle.test.ts
git commit -m "feat(engine): hint system reveals one hidden edge at a time"
```

### Task 2.3 — Store wiring for scoring + hints

**Files:**
- Modify: `src/store/puzzleStore.ts`, `src/store/puzzleStore.test.ts`
- Modify: `src/store/progressStore.ts`, `src/store/progressStore.test.ts`

- [ ] **Step 1: Update puzzleStore** to add `hint()` action and a derived score selector. Track `startedAt: number` (Date.now()). On `start`, set startedAt; on `check` if solved, compute score using `computeScore({ correct, hintsUsed, elapsedSeconds: (Date.now()-startedAt)/1000 })`.

- [ ] **Step 2: Update progressStore** to add `bestStars: Record<string, number>` and `recordWin(pathwayId, stars)` that takes the max of current and new stars.

- [ ] **Step 3: Tests for new actions**. Existing tests stay green.

- [ ] **Step 4: Commit**

```bash
git add src/store
git commit -m "feat(store): wire scoring and hint actions into stores"
```

### Task 2.4 — HUD + LevelSelect UI for scoring/hints

**Files:**
- Modify: `src/components/HUD.tsx`, `src/components/HUD.test.tsx`
- Modify: `src/pages/LevelSelect.tsx`
- Modify: `src/pages/Puzzle.tsx`

- [ ] **Step 1: HUD** — render score (only on win) and Hint button (disabled if `hintsUsed >= 3` or `hintsUsed >= hiddenEdges.length`).

- [ ] **Step 2: PathwayBoard** — render revealed hints as dashed gray ghost edges with a small "hint" badge. (Add a `revealedHints` arg, treat them as a fourth edge state.)

- [ ] **Step 3: LevelSelect** — show ★★★ count next to each pathway based on `progressStore.bestStars`. Empty stars rendered as ☆ outlines.

- [ ] **Step 4: Update e2e** — extend `e2e/puzzle-flow.spec.ts` to: solve MAPK, expect score > 200 displayed, return to level select, expect 3-star badge.

- [ ] **Step 5: Commit**

```bash
git add src/components src/pages e2e
git commit -m "feat(ui): scoring readout, hint button and star badges"
```

### Task 2.5 — Five more hand-curated pathways

**Files:**
- Modify: `public/data/pathways.json` (add 5 entries)

Add: **Insulin / PI3K-AKT** (difficulty 2), **Hedgehog** (3), **Notch** (3), **HIF1α hypoxia** (4), **JAK-STAT IL-6** (4). Use the same shape as existing entries.

- [ ] **Step 1: Add pathways**, regenerate `puzzle.json` if a build script exists.
- [ ] **Step 2: Run `pnpm exec tsx scripts/dev/inspect-seeds.mts`** (re-create this script ephemerally if needed) to verify each new puzzle has a deterministic hidden-edge set.
- [ ] **Step 3: Verify lint + tests + build all pass.**
- [ ] **Step 4: Commit**

```bash
git add public/data/pathways.json
git commit -m "feat(data): five more pathways (insulin, hedgehog, notch, HIF1a, JAK-STAT)"
```

### Task 2.6 — Reactome fetcher (opt-in)

**Files:**
- Create: `scripts/build-data/{fetch-reactome.ts,emit.ts,index.ts}`
- Create: `scripts/build-data/fetch-reactome.test.ts`

The Reactome ContentService exposes per-pathway JSON at `https://reactome.org/ContentService/data/pathway/{ID}/containedEvents` and `/participants`. Map participants → genes, events → edges (with kind heuristics from the Reactome `regulationType`). When unknown, default to `activating` with confidence 0.5.

- [ ] **Step 1: Write a tightly mocked test** that calls `fetchReactomePathway(id, fetchImpl)` with a `fetchImpl` returning a small fixture and asserts the resulting `PathwayGraph` shape.

- [ ] **Step 2: Implement `fetch-reactome.ts`** with a single exported function. Throw on missing fields rather than guessing.

- [ ] **Step 3: Implement `emit.ts`** that takes an array of `PathwayGraph` and writes `public/data/pathways.json` with `version`, `generatedAt`, deduplicated by `id`.

- [ ] **Step 4: Implement `index.ts`** with a tiny CLI surface: `tsx scripts/build-data/index.ts --reactome <id1,id2,...> --merge`. Without `--reactome`, exit 0 (no-op). Without `--merge`, write a fresh file (overwriting hand-curated content). Document in README.

- [ ] **Step 5: Add `pnpm build:data:check`** to `package.json` running the no-op happy path; wire it into CI as a guard.

- [ ] **Step 6: Commit**

```bash
git add scripts/build-data package.json
git commit -m "feat(scripts): opt-in Reactome fetcher for future content additions"
```

### Task 2.7 — Final PR #2 verification

- [ ] Run `pnpm check && pnpm e2e`. All green.
- [ ] Run `pnpm dev` and manually clear two new puzzles.
- [ ] Run `pnpm build`. Bundle size noted in README if it grew >10%.
- [ ] Final commit if anything tweaked.

---

## PR #3 — Perturbation visualization

**Goal:** when the player solves a puzzle, let them "cut" any edge and watch the resulting expression cascade. This is the Nature-paper-inspired mechanic.

**Branch:** `feat/pr-3-perturbation`

**Acceptance criteria:**
- On the puzzle page, after solve, a "Perturb" panel becomes available.
- Clicking any edge on the board (kept, placed, or revealed) triggers a cut.
- The cut runs the rule-based propagation engine and produces a logFC vector across all genes in the pathway.
- The panel shows: a bar chart of top-10 |logFC| genes (Plotly horizontal bar), and an annotation list (gene → logFC value, color-coded up/down).
- The board reflows: affected nodes get a colored halo proportional to logFC magnitude (green up, red down).
- Cutting again on a different edge resets and recomputes.
- A "Reset perturbation" button restores the original board.

**New files:**
- `src/engine/propagation.ts` — pure BFS propagation engine
- `src/engine/propagation.test.ts` — unit tests for cascading behavior
- `src/components/PerturbationPanel.tsx` — Plotly bar + reset button
- `src/components/PerturbationPanel.test.tsx`
- `src/store/puzzleStore.ts` (modify) — `perturb(edgeId)` action, `perturbation: { source: Edge, deltas: Map<geneId, logFC> } | null`

### Task 3.1 — Propagation engine

**Files:**
- Create: `src/engine/propagation.ts`, `src/engine/propagation.test.ts`

- [ ] **Step 1: Write the failing tests** that verify:
  - Cutting an activating edge `A → B` in a linear chain `A → B → C → D` gives B logFC = -1.5, C = -0.9 (= -1.5 × 0.6), D = -0.54 (= -0.9 × 0.6), all others 0.
  - Cutting an inhibitory edge `R ⊣ T` gives T logFC = +1.5.
  - Inhibitory edges flip the propagated sign.
  - Below-threshold (|logFC| < 0.2) propagation stops.
  - Cycles cap at 5 hops.
  - Genes not downstream of the cut have logFC = 0.

- [ ] **Step 2: Implement**

```ts
// src/engine/propagation.ts
import type { Edge, PathwayGraph } from '../data/types'

export interface PropagationOptions {
  decayPerHop?: number   // default 0.6
  threshold?: number     // default 0.2
  maxHops?: number       // default 5
}

export function propagate(
  pathway: PathwayGraph,
  cutEdgeId: string,
  opts: PropagationOptions = {},
): Map<string, number> {
  const { decayPerHop = 0.6, threshold = 0.2, maxHops = 5 } = opts
  const cut = pathway.edges.find((e) => e.id === cutEdgeId)
  if (!cut) throw new Error(`Edge ${cutEdgeId} not in pathway`)

  const adj: Map<string, Edge[]> = new Map()
  for (const e of pathway.edges) {
    if (e.id === cutEdgeId) continue
    const list = adj.get(e.regulator) ?? []
    list.push(e)
    adj.set(e.regulator, list)
  }

  const deltas = new Map<string, number>()
  for (const g of pathway.genes) deltas.set(g.id, 0)

  const initialDelta = cut.kind === 'activating' ? -1.5 * cut.weight : 1.5 * cut.weight
  // BFS, queue items: [gene, delta, hopsRemaining]
  const queue: Array<[string, number, number]> = [[cut.target, initialDelta, maxHops]]
  while (queue.length) {
    const [gene, delta, hops] = queue.shift()!
    if (Math.abs(delta) < threshold) continue
    const prev = deltas.get(gene) ?? 0
    deltas.set(gene, prev + delta)
    if (hops <= 0) continue
    const out = adj.get(gene) ?? []
    for (const e of out) {
      const sign = e.kind === 'inhibitory' ? -1 : 1
      const nextDelta = sign * delta * decayPerHop
      queue.push([e.target, nextDelta, hops - 1])
    }
  }
  return deltas
}
```

- [ ] **Step 3: Commit**

```bash
git add src/engine/propagation.ts src/engine/propagation.test.ts
git commit -m "feat(engine): rule-based logFC propagation for edge cuts"
```

### Task 3.2 — Store action + UI panel

**Files:**
- Modify: `src/store/puzzleStore.ts` (+ tests)
- Create: `src/components/PerturbationPanel.tsx` + test
- Modify: `src/components/PathwayBoard.tsx` to colour-halo nodes from `perturbation.deltas`
- Modify: `src/pages/Puzzle.tsx` to render the panel after solve

- [ ] **Step 1: Install `react-plotly.js` and `plotly.js-dist-min`** as dependencies.

```bash
pnpm add react-plotly.js plotly.js-dist-min
pnpm add -D @types/react-plotly.js
```

- [ ] **Step 2: `puzzleStore.perturb(edgeId)`** stores `{ source: Edge, deltas: Map<gene, number> }` in state. `resetPerturbation()` clears it.

- [ ] **Step 3: `PerturbationPanel`** consumes `puzzleStore.perturbation` and renders a Plotly horizontal bar of top-10 |logFC| genes plus a Reset button. Use a green/red diverging colour scale.

- [ ] **Step 4: `PathwayBoard`** — when `puzzle.perturbation` is set, add a `halo` style to nodes based on `deltas`. Make sure board still renders fine when perturbation is null.

- [ ] **Step 5: Wire `Puzzle.tsx`** — show the panel below the HUD only when `puzzleStore.lastCheck?.solved === true`.

- [ ] **Step 6: Extend e2e** — `puzzle-flow.spec.ts` adds an assertion: after solving MAPK, the Perturbation panel is visible.

- [ ] **Step 7: Commit**

```bash
git add .
git commit -m "feat(ui): perturbation panel with logFC bar chart and node halos"
```

### Task 3.3 — Final PR #3 verification

- [ ] `pnpm check && pnpm e2e` green.
- [ ] Manual smoke: solve MAPK, click EGFR → GRB2 edge, see ERK go down in the bar chart.

---

## PR #4 — Hard mode + assay tools

**Goal:** introduce uncertainty into the puzzle and let the player spend a budget of real assays to disambiguate.

**Branch:** `feat/pr-4-hard-mode-assays`

**Acceptance criteria:**
- Toggle "Hard mode" in LevelSelect → puzzle starts with all kept edges drawn dashed and their `kind`/`confidence` hidden in the inspector.
- Assay budget of 5 per puzzle in hard mode.
- Assay tools available:
  1. **Co-IP (cost 1)** — reveal the kind+confidence of one selected edge.
  2. **RNA-seq KO (cost 2)** — pick a gene; reveal the propagation logFC profile after knocking that gene out (uses the PR #3 engine).
  3. **CRISPR essentiality (cost 1)** — reveal whether a node is "essential" (defined as: cutting any of its outgoing activating edges causes |logFC| ≥ 1 on a downstream gene).
  4. **ChIP-seq (cost 2)** — reveal one TF→target edge with full annotation.
- Score multiplier ×2 in hard mode.
- 0-hop edges (direct activator → target with both endpoints already on the board) are revealed for free.

**Modules:**
- `src/engine/assays.ts` — pure functions: `coIP(edge)`, `rnaSeqKO(pathway, geneId, opts)`, `crisprEssentiality(pathway, geneId)`, `chipSeq(pathway, geneId)`.
- `src/components/AssayPanel.tsx` — pick assay + target, spend budget.
- `src/store/puzzleStore.ts` — hard mode flag, assay budget, revealed-knowledge state.

Each is its own TDD task with the same Test → Run → Implement → Verify → Commit cadence. Tests should cover budget exhaustion, unknown-target rejection, and the 0-hop free-reveal rule.

---

## PR #5 — Synthetic lethality + haploinsufficiency

**Goal:** add two new puzzle types built on top of the existing pathway data.

**Branch:** `feat/pr-5-sl-hi`

**Acceptance criteria:**
- New puzzle type "Find the SL partner": board shows a pathway with one node coloured red (the "primary loss"). Player must select another gene whose simultaneous loss kills the cell (defined by the SL pairs in the puzzle data).
- New puzzle type "Find the haploinsufficient node": pathway has dosage-weighted nodes; some fail at 50 % dose. Player must identify which.
- 5 new SL puzzles (BRCA1 + PARP1 textbook example; KRAS + STK33; MLL + DOT1L; PTEN + p110β; VHL + GLS — all real, well-cited examples).
- 3 new HI puzzles.

**Modules:**
- `public/data/sl-puzzles.json`, `public/data/hi-puzzles.json` — new collections with the constraint metadata.
- `src/engine/sl.ts`, `src/engine/hi.ts` — pure validators.
- `src/pages/SyntheticLethality.tsx`, `src/pages/Haploinsufficiency.tsx`.

---

## PR #6 — Point mutations & regulation modifiers

**Goal:** node-level modifiers (GoF, LoF, hypomorph) that propagate through the graph.

**Branch:** `feat/pr-6-modifiers`

**Acceptance criteria:**
- A modifier is a typed annotation on a gene: `{ kind: 'GoF' | 'LoF' | 'hypomorph', strength: 0..1 }`.
- Propagation extends to honour modifiers: LoF behaves as "all outgoing activating edges have weight 0"; GoF as "constitutively on, downstream activates regardless of input"; hypomorph as "downstream activates at strength × normal".
- New puzzle type "Diagnose the variant": player is shown the expression signature after a hidden modifier is applied, and must pick the (gene, modifier) pair that produces it.
- 5 new diagnostic puzzles.

**Modules:**
- `src/engine/modifiers.ts` + tests
- `src/engine/propagation.ts` — extend to respect modifiers
- `public/data/diagnostic-puzzles.json`
- `src/pages/Diagnostic.tsx`

---

## PR #7 — Disease-model campaigns

**Goal:** group puzzles into campaigns themed by disease — cystic fibrosis (CFTR), familial breast cancer (BRCA1/2 + HR), KRAS-driven CRC, mitochondrial diseases. Each campaign chains 4–6 puzzles plus a final boss "treat the patient" perturbation game where the player picks the right edge to cut to restore a healthy expression profile.

**Branch:** `feat/pr-7-disease-campaigns`

**Acceptance criteria:**
- `/campaign/:id` route with progress indicator across stages.
- 3 fully-curated campaigns at launch.
- Reuse PR #3 perturbation engine for boss stages.

---

## PR #8 — Cell-type backgrounds

**Goal:** the same pathway plays differently in different cell types because baseline expression differs. Add a small per-cell-type prior table that modulates which edges are "active" (highly expressed regulators contribute more; lowly expressed less).

**Branch:** `feat/pr-8-cell-types`

**Acceptance criteria:**
- Player can choose a cell-type background (hepatocyte, T cell, neuron, fibroblast) on a per-puzzle basis.
- Cytoscape node fill colour reflects baseline expression intensity.
- Perturbation outcomes (PR #3) differ between cell types.
- Cell-type data hand-curated in `public/data/cell-types.json`.

---

## Final verification (after PR #8)

- All unit + e2e tests pass on every PR's branch.
- README updated with the full feature inventory and screenshots.
- A short demo script in `e2e/` walks the full game: clear one easy puzzle → use a hint → enter hard mode → spend an assay → solve a synthetic-lethality puzzle → diagnose a variant → finish a disease campaign.

Each PR ships as its own logical chunk of commits; the user pushes/PR-opens at their cadence per `~/.claude/CLAUDE.md`.
