import { create } from 'zustand'
import type { PathwayGraph } from '../data/types'
import { nextDeduction, type Deduction } from '../engine/deduce'
import type { Link } from '../engine/expression'
import type { Analysis } from '../engine/identify'
import {
  addLink,
  correctLinks,
  clearPair,
  generatePuzzle,
  giveLink,
  giveRuleOuts,
  isSolved,
  ruleOut,
  runKnockout,
  spent,
  starsFor,
  type Pair,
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
  /** The last step of reasoning the player asked for. */
  deduction: Deduction | null
  link: (link: Link) => void
  cross: (pair: Pair) => void
  erase: (pair: Pair) => void
  clearLinks: () => void
  /** Show the next step the data proves. Advice on what to try next is free. */
  hint: (analysis: Analysis) => void
  check: () => Win | null
}

export const usePuzzleStore = create<PuzzleState>((set, get) => {
  /** Change the map. Once the puzzle is won the map is final. */
  const edit = (change: (puzzle: Puzzle) => Puzzle) => {
    const { puzzle, win } = get()
    if (!puzzle || win) return
    const next = change(puzzle)
    // A change that does nothing leaves the last check and the last step standing.
    if (next !== puzzle) set({ puzzle: next, lastWrong: null, deduction: null })
  }
  return {
    puzzle: null,
    lastWrong: null,
    win: null,
    start: (pathway) =>
      set({ puzzle: generatePuzzle(pathway), lastWrong: null, win: null, deduction: null }),
    leave: () => set({ puzzle: null, lastWrong: null, win: null, deduction: null }),
    knockOut: (geneId) => {
      const { puzzle } = get()
      if (puzzle) set({ puzzle: runKnockout(puzzle, geneId), deduction: null })
    },
    deduction: null,
    link: (link) => edit((p) => addLink(p, link)),
    cross: (pair) => edit((p) => ruleOut(p, pair)),
    erase: (pair) => edit((p) => clearPair(p, pair)),
    clearLinks: () => edit((p) => (p.links.length === p.hints.length ? p : { ...p, links: p.hints })),
    hint: (analysis) => {
      const { puzzle, win } = get()
      if (!puzzle || win) return
      const symbol = (id: string) => puzzle.pathway.genes.find((g) => g.id === id)?.symbol ?? id
      const deduction = nextDeduction(puzzle, analysis, symbol)
      if (deduction.type === 'link') edit((p) => giveLink(p, deduction.link))
      if (deduction.type === 'ruleOut') edit((p) => giveRuleOuts(p, deduction.pairs))
      if (deduction.type === 'wrong') {
        edit((p) => giveRuleOuts(clearPair(p, deduction.link), deduction.crossOut ? [deduction.link] : []))
      }
      set({ deduction })
    },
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
