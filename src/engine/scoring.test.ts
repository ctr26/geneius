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
  it('maps score to 0..3 stars at documented thresholds', () => {
    expect(starsForScore(0)).toBe(0)
    expect(starsForScore(49)).toBe(0)
    expect(starsForScore(50)).toBe(1)
    expect(starsForScore(149)).toBe(1)
    expect(starsForScore(150)).toBe(2)
    expect(starsForScore(249)).toBe(2)
    expect(starsForScore(250)).toBe(3)
    expect(starsForScore(1000)).toBe(3)
  })
})
