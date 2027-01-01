export interface ScoreInput {
  /** Number of hidden edges the player matched correctly. */
  correct: number
  /** Number of hints consumed during the run. */
  hintsUsed: number
  /** Wall-clock seconds between `start` and `check`. */
  elapsedSeconds: number
}

/**
 * Scoring rules:
 *   base        = correct × 100
 *   hintPenalty = hintsUsed × 25
 *   timePenalty = min(100, floor(elapsedSeconds / 10))
 *   score       = max(0, base − hintPenalty − timePenalty)
 */
export function computeScore({ correct, hintsUsed, elapsedSeconds }: ScoreInput): number {
  const base = correct * 100
  const hintPenalty = hintsUsed * 25
  const timePenalty = Math.min(100, Math.floor(elapsedSeconds / 10))
  return Math.max(0, base - hintPenalty - timePenalty)
}

/**
 * Convert a score into a 0..3 star rating, relative to the best score the
 * puzzle allows (100 per hidden edge), so short puzzles can earn three stars.
 */
export function starsForScore(score: number, hiddenEdges: number): 0 | 1 | 2 | 3 {
  const perThreeEdges = (score * 3) / hiddenEdges
  if (perThreeEdges >= 250) return 3
  if (perThreeEdges >= 150) return 2
  if (perThreeEdges >= 50) return 1
  return 0
}
