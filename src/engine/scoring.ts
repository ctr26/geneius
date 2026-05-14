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

/** Convert a numeric score into a 0..3 star rating. */
export function starsForScore(score: number): 0 | 1 | 2 | 3 {
  if (score >= 250) return 3
  if (score >= 150) return 2
  if (score >= 50) return 1
  return 0
}
