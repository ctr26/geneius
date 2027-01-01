import { create } from 'zustand'
import type { PathwayGraph } from '../data/types'
import type { Link } from '../engine/expression'
import {
  addLink,
  correctLinks,
  generatePuzzle,
  giveHint,
  isSolved,
  removeLink,
  runKnockout,
  spent,
  starsFor,
  type Puzzle,
} from '../engine/puzzle'

/** Frozen at the moment of winning, so exploring afterwards costs nothing. */
export interface Win {
  spent: number
  stars: 1 | 2 | 3
}

interface PuzzleState {
  puzzle: Puzzle | null
  /** Correct links at the last failed check; cleared when the map changes. */
  lastWrong: number | null
  win: Win | null
  start: (pathway: PathwayGraph) => void
  leave: () => void
  knockOut: (geneId: string) => void
  link: (link: Link) => void
  unlink: (link: Link) => void
  clearLinks: () => void
  hint: () => void
  check: () => Win | null
}

export const usePuzzleStore = create<PuzzleState>((set, get) => {
  /** Change the map. Once the puzzle is won the map is final. */
  const edit = (change: (puzzle: Puzzle) => Puzzle) => {
    const { puzzle, win } = get()
    if (puzzle && !win) set({ puzzle: change(puzzle), lastWrong: null })
  }
  return {
    puzzle: null,
    lastWrong: null,
    win: null,
    start: (pathway) => set({ puzzle: generatePuzzle(pathway), lastWrong: null, win: null }),
    leave: () => set({ puzzle: null, lastWrong: null, win: null }),
    knockOut: (geneId) => {
      const { puzzle } = get()
      if (puzzle) set({ puzzle: runKnockout(puzzle, geneId) })
    },
    link: (link) => edit((p) => addLink(p, link)),
    unlink: (link) => edit((p) => removeLink(p, link)),
    clearLinks: () => edit((p) => ({ ...p, links: p.hints })),
    hint: () => edit(giveHint),
    check: () => {
      const { puzzle, win } = get()
      if (!puzzle || win) return win
      if (isSolved(puzzle)) {
        const won: Win = { spent: spent(puzzle), stars: starsFor(puzzle) }
        set({ win: won, lastWrong: null })
        return won
      }
      // Checking the same wrong map again tells the player nothing new, so it is free.
      if (get().lastWrong === null) {
        set({
          puzzle: { ...puzzle, wrongChecks: puzzle.wrongChecks + 1 },
          lastWrong: correctLinks(puzzle),
        })
      }
      return null
    },
  }
})
