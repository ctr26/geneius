import { create } from 'zustand'
import type { Edge, PathwayGraph } from '../data/types'
import { revealHint } from '../engine/hints'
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

interface PuzzleState {
  puzzle: Puzzle | null
  lastCheck: CheckResult | null
  /** Wall-clock timestamp (ms) when `start` was last called. */
  startedAt: number | null
  /** Most recent score computed by `check`, or null if no check yet / unsolved. */
  lastScore: number | null
  start: (pathway: PathwayGraph) => void
  place: (candidate: EdgeCandidate) => { ok: true } | { ok: false; error: string }
  unplace: (placementId: string) => void
  reset: () => void
  check: () => CheckResult
  hint: () => { ok: true; edge: Edge } | { ok: false; error: string }
}

export const usePuzzleStore = create<PuzzleState>((set, get) => ({
  puzzle: null,
  lastCheck: null,
  startedAt: null,
  lastScore: null,
  start: (pathway) => {
    const puzzle = generatePuzzle(pathway, { difficulty: pathway.difficulty })
    set({ puzzle, lastCheck: null, startedAt: Date.now(), lastScore: null })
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
    set({ puzzle: resetPlacements(current), lastCheck: null })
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
}))
