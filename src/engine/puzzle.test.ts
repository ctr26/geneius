import { describe, expect, it } from 'vitest'
import type { PathwayGraph } from '../data/types'
import {
  applyEdgePlacement,
  checkSolution,
  generatePuzzle,
  hashSeed,
  removeEdgePlacement,
  resetPlacements,
} from './puzzle'

const tinyPathway: PathwayGraph = {
  id: 'tiny',
  name: 'Tiny',
  description: 'A toy pathway used in unit tests.',
  source: 'hand-curated',
  difficulty: 1,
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

describe('hashSeed', () => {
  it('is deterministic for the same input', () => {
    expect(hashSeed('mapk-cascade:1')).toBe(hashSeed('mapk-cascade:1'))
  })

  it('differs across inputs', () => {
    expect(hashSeed('a')).not.toBe(hashSeed('b'))
  })
})

describe('generatePuzzle', () => {
  it('hides exactly N edges for difficulty N (up to half the pathway)', () => {
    const p = generatePuzzle(tinyPathway, { difficulty: 2, seed: 1 })
    expect(p.hiddenEdges).toHaveLength(2)
    expect(p.keptEdges).toHaveLength(2)
    expect(p.placements).toHaveLength(0)
  })

  it('is deterministic for the same seed', () => {
    const a = generatePuzzle(tinyPathway, { difficulty: 2, seed: 42 })
    const b = generatePuzzle(tinyPathway, { difficulty: 2, seed: 42 })
    expect(a.hiddenEdges.map((e) => e.id)).toEqual(b.hiddenEdges.map((e) => e.id))
  })

  it('caps hidden edges at half the pathway even at max difficulty', () => {
    const p = generatePuzzle(tinyPathway, { difficulty: 5, seed: 1 })
    expect(p.hiddenEdges.length).toBeLessThanOrEqual(2)
  })

  it('keeps and hides edges partition the pathway exactly', () => {
    const p = generatePuzzle(tinyPathway, { difficulty: 2, seed: 1 })
    const all = new Set(tinyPathway.edges.map((e) => e.id))
    for (const e of [...p.keptEdges, ...p.hiddenEdges]) all.delete(e.id)
    expect(all.size).toBe(0)
    expect(p.keptEdges.length + p.hiddenEdges.length).toBe(tinyPathway.edges.length)
  })

  it('throws on a pathway with no edges', () => {
    expect(() => generatePuzzle({ ...tinyPathway, edges: [] }, { difficulty: 1, seed: 1 })).toThrow(
      /no edges/,
    )
  })
})

describe('applyEdgePlacement', () => {
  const puzzle = generatePuzzle(tinyPathway, { difficulty: 2, seed: 7 })
  const hidden = puzzle.hiddenEdges[0]!

  it('appends a placement', () => {
    const next = applyEdgePlacement(puzzle, {
      regulator: hidden.regulator,
      target: hidden.target,
      kind: hidden.kind,
    })
    expect(next.placements).toHaveLength(1)
    expect(next.placements[0]?.placementId).toMatch(/^p1-/)
  })

  it('rejects duplicates of kept scaffolding', () => {
    const kept = puzzle.keptEdges[0]!
    expect(() =>
      applyEdgePlacement(puzzle, { regulator: kept.regulator, target: kept.target, kind: kept.kind }),
    ).toThrow(/already on the board/)
  })

  it('rejects double placements', () => {
    const cand = { regulator: hidden.regulator, target: hidden.target, kind: hidden.kind }
    const once = applyEdgePlacement(puzzle, cand)
    expect(() => applyEdgePlacement(once, cand)).toThrow(/already placed/)
  })

  it('rejects unknown genes', () => {
    expect(() =>
      applyEdgePlacement(puzzle, { regulator: 'ZZZ', target: 'A', kind: 'activating' }),
    ).toThrow(/unknown gene/)
  })

  it('rejects self-loops', () => {
    expect(() =>
      applyEdgePlacement(puzzle, { regulator: 'A', target: 'A', kind: 'activating' }),
    ).toThrow(/Self-loops/)
  })
})

describe('removeEdgePlacement / resetPlacements', () => {
  it('removes a specific placement by id', () => {
    const p = generatePuzzle(tinyPathway, { difficulty: 2, seed: 11 })
    const hidden = p.hiddenEdges[0]!
    const placed = applyEdgePlacement(p, {
      regulator: hidden.regulator,
      target: hidden.target,
      kind: hidden.kind,
    })
    const pid = placed.placements[0]!.placementId
    expect(removeEdgePlacement(placed, pid).placements).toHaveLength(0)
  })

  it('clears all placements', () => {
    const p = generatePuzzle(tinyPathway, { difficulty: 2, seed: 11 })
    const h0 = p.hiddenEdges[0]!
    const h1 = p.hiddenEdges[1]!
    const placed = applyEdgePlacement(
      applyEdgePlacement(p, { regulator: h0.regulator, target: h0.target, kind: h0.kind }),
      { regulator: h1.regulator, target: h1.target, kind: h1.kind },
    )
    expect(resetPlacements(placed).placements).toHaveLength(0)
  })
})

describe('checkSolution', () => {
  it('reports unsolved when no placements yet', () => {
    const p = generatePuzzle(tinyPathway, { difficulty: 2, seed: 1 })
    const r = checkSolution(p)
    expect(r.solved).toBe(false)
    expect(r.missing.length).toBe(p.hiddenEdges.length)
  })

  it('reports solved when all hidden edges placed correctly', () => {
    let p = generatePuzzle(tinyPathway, { difficulty: 2, seed: 1 })
    for (const h of p.hiddenEdges) {
      p = applyEdgePlacement(p, { regulator: h.regulator, target: h.target, kind: h.kind })
    }
    const r = checkSolution(p)
    expect(r.solved).toBe(true)
    expect(r.correct.length).toBe(p.hiddenEdges.length)
    expect(r.wrong).toHaveLength(0)
    expect(r.missing).toHaveLength(0)
  })

  it('classifies an incorrect placement as wrong', () => {
    let p = generatePuzzle(tinyPathway, { difficulty: 1, seed: 3 })
    const hidden = p.hiddenEdges[0]!
    const wrongKind = hidden.kind === 'activating' ? 'inhibitory' : 'activating'
    p = applyEdgePlacement(p, {
      regulator: hidden.regulator,
      target: hidden.target,
      kind: wrongKind,
    })
    const r = checkSolution(p)
    expect(r.solved).toBe(false)
    expect(r.wrong).toHaveLength(1)
    expect(r.missing).toHaveLength(1)
  })
})
