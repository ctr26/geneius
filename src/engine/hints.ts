import type { Edge } from '../data/types'
import type { Puzzle } from './puzzle'

/**
 * Reveal the next hidden edge as a hint.
 *
 * The first hidden edge not already in `puzzle.revealedHints` is exposed to the
 * player (the UI renders it as a dashed ghost slot). Returns a new puzzle with
 * `revealedHints` and `hintsUsed` bumped; does not mutate the input.
 *
 * Throws if every hidden edge has already been revealed.
 */
export function revealHint(puzzle: Puzzle): { puzzle: Puzzle; edge: Edge } {
  const revealedIds = new Set(puzzle.revealedHints.map((e) => e.id))
  const next = puzzle.hiddenEdges.find((e) => !revealedIds.has(e.id))
  if (!next) {
    throw new Error('No more hints available for this puzzle')
  }
  return {
    edge: next,
    puzzle: {
      ...puzzle,
      revealedHints: [...puzzle.revealedHints, next],
      hintsUsed: puzzle.hintsUsed + 1,
    },
  }
}
