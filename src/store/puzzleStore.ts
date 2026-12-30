import { create } from 'zustand'
import type { Edge, PathwayGraph } from '../data/types'
import { revealHint } from '../engine/hints'
import { propagate } from '../engine/propagation'
import {
  applyEdgePlacement,
  checkSolution,
  generatePuzzle,
  removeEdgePlacement,
  resetPlacements,
  type CheckResult,
  type EdgeCandidate,
  type Puzzle,
} from '../engine/puzzle'
import { computeScore } from '../engine/scoring'

/**
 * Frozen snapshot of a "what if we cut this edge" cascade. Stored as a plain
 * Record (rather than the Map returned by `propagate`) so the slice remains
 * trivially JSON-serialisable for future persistence or replay.
 */
export interface PerturbationState {
  sourceEdgeId: string
  deltas: Record<string, number>
}

interface PuzzleState {
  puzzle: Puzzle | null
  lastCheck: CheckResult | null
  /** Wall-clock timestamp (ms) when `start` was last called. */
  startedAt: number | null
  /** Most recent score computed by `check`, or null if no check yet / unsolved. */
  lastScore: number | null
  /** Active perturbation, or null if the player has not cut an edge. */
  perturbation: PerturbationState | null
  start: (pathway: PathwayGraph) => void
  place: (candidate: EdgeCandidate) => { ok: true } | { ok: false; error: string }
  unplace: (placementId: string) => void
  reset: () => void
  check: () => CheckResult
  hint: () => { ok: true; edge: Edge } | { ok: false; error: string }
  /**
   * Cut `edgeId`, run the cascade and store the result. Replaces any prior
   * perturbation (we don't stack cuts in v1). No-op when there's no active
   * puzzle or the edge id is unknown.
   */
  perturb: (edgeId: string) => void
  /** Clear the active perturbation. */
  resetPerturbation: () => void
}

export const usePuzzleStore = create<PuzzleState>((set, get) => ({
  puzzle: null,
  lastCheck: null,
  startedAt: null,
  lastScore: null,
  perturbation: null,
  start: (pathway) => {
    const puzzle = generatePuzzle(pathway, { difficulty: pathway.difficulty })
    set({
      puzzle,
      lastCheck: null,
      startedAt: Date.now(),
      lastScore: null,
      perturbation: null,
    })
  },
  place: (candidate) => {
    const current = get().puzzle
    if (!current) return { ok: false, error: 'No active puzzle' }
    try {
      const next = applyEdgePlacement(current, candidate)
      set({ puzzle: next, lastCheck: null })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  },
  unplace: (placementId) => {
    const current = get().puzzle
    if (!current) return
    set({ puzzle: removeEdgePlacement(current, placementId), lastCheck: null })
  },
  reset: () => {
    const current = get().puzzle
    if (!current) return
    set({ puzzle: resetPlacements(current), lastCheck: null, perturbation: null })
  },
  check: () => {
    const current = get().puzzle
    if (!current) {
      const empty: CheckResult = { solved: false, missing: [], wrong: [], correct: [] }
      return empty
    }
    const result = checkSolution(current)
    const startedAt = get().startedAt
    const elapsedSeconds = startedAt ? (Date.now() - startedAt) / 1000 : 0
    const score = computeScore({
      correct: result.correct.length,
      hintsUsed: current.hintsUsed,
      elapsedSeconds,
    })
    set({ lastCheck: result, lastScore: score })
    return result
  },
  hint: () => {
    const current = get().puzzle
    if (!current) return { ok: false, error: 'No active puzzle' }
    try {
      const { puzzle: next, edge } = revealHint(current)
      set({ puzzle: next, lastCheck: null })
      return { ok: true, edge }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  },
  perturb: (edgeId) => {
    const current = get().puzzle
    if (!current) return
    try {
      const map = propagate(current.pathway, edgeId)
      set({ perturbation: { sourceEdgeId: edgeId, deltas: Object.fromEntries(map) } })
    } catch {
      // Unknown edge id — silently ignore. The UI only wires real edge ids,
      // so reaching this branch indicates a programmer error, not a user
      // mistake worth surfacing.
    }
  },
  resetPerturbation: () => set({ perturbation: null }),
}))
