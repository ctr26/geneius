import { create } from 'zustand'
import type { PathwayGraph } from '../data/types'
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

interface PuzzleState {
  puzzle: Puzzle | null
  lastCheck: CheckResult | null
  start: (pathway: PathwayGraph) => void
  place: (candidate: EdgeCandidate) => { ok: true } | { ok: false; error: string }
  unplace: (placementId: string) => void
  reset: () => void
  check: () => CheckResult
}

export const usePuzzleStore = create<PuzzleState>((set, get) => ({
  puzzle: null,
  lastCheck: null,
  start: (pathway) => {
    const puzzle = generatePuzzle(pathway, { difficulty: pathway.difficulty })
    set({ puzzle, lastCheck: null })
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
    set({ lastCheck: result })
    return result
  },
}))
