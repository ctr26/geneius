import { describe, expect, it } from 'vitest'
import { computeScore, starsForScore } from './scoring'

describe('computeScore', () => {
  it('returns base * 100 per correct edge when no hints and no time penalty', () => {
    expect(computeScore({ correct: 3, hintsUsed: 0, elapsedSeconds: 0 })).toBe(300)
  })

  it('subtracts 25 per hint used', () => {
    expect(computeScore({ correct: 3, hintsUsed: 2, elapsedSeconds: 0 })).toBe(300 - 50)
  })

  it('subtracts floor(elapsedSeconds/10) capped at 100', () => {
    // 35s → -3 penalty
    expect(computeScore({ correct: 3, hintsUsed: 0, elapsedSeconds: 35 })).toBe(300 - 3)
    // 9999s → capped at -100
    expect(computeScore({ correct: 3, hintsUsed: 0, elapsedSeconds: 9999 })).toBe(300 - 100)
  })

  it('never returns a negative score', () => {
    expect(computeScore({ correct: 0, hintsUsed: 4, elapsedSeconds: 9999 })).toBe(0)
  })

  it('floors fractional elapsed seconds', () => {
    expect(computeScore({ correct: 3, hintsUsed: 0, elapsedSeconds: 19.9 })).toBe(300 - 1)
  })
})

describe('starsForScore', () => {
  it('gives three stars for a perfect score on every puzzle size', () => {
    for (const edges of [1, 2, 3, 4, 5]) expect(starsForScore(edges * 100, edges)).toBe(3)
  })

  it('keeps the original thresholds on three-edge puzzles', () => {
    for (const [score, stars] of [[0, 0], [49, 0], [50, 1], [149, 1], [150, 2], [249, 2], [250, 3]] as const)
      expect(starsForScore(score, 3)).toBe(stars)
  })

  it('takes a star off a one-edge puzzle solved with a hint', () => {
    expect(starsForScore(75, 1)).toBe(2)
  })
})
