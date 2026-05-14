import { describe, expect, it } from 'vitest'
import type { PathwayGraph } from '../data/types'
import { generatePuzzle } from './puzzle'
import { revealHint } from './hints'

const pathway: PathwayGraph = {
  id: 'tiny',
  name: 'Tiny',
  description: 'd',
  source: 'hand-curated',
  difficulty: 2,
  genes: [
    { id: 'A', symbol: 'A', label: 'A' },
    { id: 'B', symbol: 'B', label: 'B' },
    { id: 'C', symbol: 'C', label: 'C' },
    { id: 'D', symbol: 'D', label: 'D' },
  ],
  edges: [
    { id: 'e1', regulator: 'A', target: 'B', kind: 'activating', confidence: 0.9, evidence: [], weight: 1 },
    { id: 'e2', regulator: 'B', target: 'C', kind: 'activating', confidence: 0.9, evidence: [], weight: 1 },
    { id: 'e3', regulator: 'C', target: 'D', kind: 'inhibitory', confidence: 0.9, evidence: [], weight: 1 },
    { id: 'e4', regulator: 'A', target: 'D', kind: 'activating', confidence: 0.9, evidence: [], weight: 1 },
  ],
}

describe('revealHint', () => {
  it('returns the first hidden edge that is not yet revealed', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 2, seed: 1 })
    const { puzzle: next, edge } = revealHint(puzzle)
    expect(edge).toBe(puzzle.hiddenEdges[0])
    expect(next.revealedHints).toHaveLength(1)
    expect(next.revealedHints[0]).toBe(puzzle.hiddenEdges[0])
    expect(next.hintsUsed).toBe(1)
  })

  it('reveals each hidden edge in order on successive calls', () => {
    let p = generatePuzzle(pathway, { difficulty: 2, seed: 1 })
    const originalHidden = p.hiddenEdges
    const first = revealHint(p)
    p = first.puzzle
    const second = revealHint(p)
    p = second.puzzle
    expect(first.edge).toBe(originalHidden[0])
    expect(second.edge).toBe(originalHidden[1])
    expect(p.revealedHints).toEqual(originalHidden)
    expect(p.hintsUsed).toBe(2)
  })

  it('throws once every hidden edge has been revealed', () => {
    let p = generatePuzzle(pathway, { difficulty: 2, seed: 1 })
    for (let i = 0; i < p.hiddenEdges.length; i++) {
      p = revealHint(p).puzzle
    }
    expect(() => revealHint(p)).toThrow(/No more hints available/)
  })

  it('does not mutate the input puzzle', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 2, seed: 1 })
    const before = puzzle.revealedHints
    revealHint(puzzle)
    expect(puzzle.revealedHints).toBe(before)
    expect(puzzle.hintsUsed).toBe(0)
  })
})
