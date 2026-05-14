import { describe, expect, it } from 'vitest'
import type { PathwayGraph } from '../data/types'
import { propagate } from './propagation'

function makePathway(
  id: string,
  genes: string[],
  edges: Array<{ id: string; r: string; t: string; kind?: 'activating' | 'inhibitory'; weight?: number }>,
): PathwayGraph {
  return {
    id,
    name: id,
    description: '',
    source: 'hand-curated',
    difficulty: 1,
    genes: genes.map((g) => ({ id: g, symbol: g, label: g })),
    edges: edges.map((e) => ({
      id: e.id,
      regulator: e.r,
      target: e.t,
      kind: e.kind ?? 'activating',
      confidence: 1,
      evidence: [],
      weight: e.weight ?? 1,
    })),
  }
}

describe('propagate', () => {
  it('linear activating chain decays by decayPerHop each hop', () => {
    const p = makePathway('chain', ['A', 'B', 'C', 'D'], [
      { id: 'AB', r: 'A', t: 'B' },
      { id: 'BC', r: 'B', t: 'C' },
      { id: 'CD', r: 'C', t: 'D' },
    ])
    const d = propagate(p, 'AB')
    expect(d.get('B')).toBeCloseTo(-1.5, 10)
    expect(d.get('C')).toBeCloseTo(-0.9, 10)
    expect(d.get('D')).toBeCloseTo(-0.54, 10)
    expect(d.get('A')).toBe(0)
  })

  it('cutting an inhibitory edge releases the target (positive delta)', () => {
    const p = makePathway('inh', ['R', 'T'], [{ id: 'RT', r: 'R', t: 'T', kind: 'inhibitory' }])
    const d = propagate(p, 'RT')
    expect(d.get('T')).toBeCloseTo(1.5, 10)
    expect(d.get('R')).toBe(0)
  })

  it('inhibitory edges flip sign during propagation', () => {
    const p = makePathway('flip', ['A', 'B', 'C', 'D'], [
      { id: 'AB', r: 'A', t: 'B' },
      { id: 'BC', r: 'B', t: 'C', kind: 'inhibitory' },
      { id: 'CD', r: 'C', t: 'D' },
    ])
    const d = propagate(p, 'AB')
    expect(d.get('B')).toBeCloseTo(-1.5, 10)
    // Sign flipped through B ⊣ C
    expect(d.get('C')).toBeCloseTo(0.9, 10)
    expect(d.get('D')).toBeCloseTo(0.54, 10)
  })

  it('stops propagation once |delta| drops below threshold', () => {
    // 6-hop chain: A → B → C → D → E → F → G
    const p = makePathway(
      'long',
      ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      [
        { id: 'AB', r: 'A', t: 'B' },
        { id: 'BC', r: 'B', t: 'C' },
        { id: 'CD', r: 'C', t: 'D' },
        { id: 'DE', r: 'D', t: 'E' },
        { id: 'EF', r: 'E', t: 'F' },
        { id: 'FG', r: 'F', t: 'G' },
      ],
    )
    const d = propagate(p, 'AB')
    // -1.5, -0.9, -0.54, -0.324, -0.1944 → F gets clipped (|·|<0.2).
    expect(d.get('B')).toBeCloseTo(-1.5, 10)
    expect(d.get('C')).toBeCloseTo(-0.9, 10)
    expect(d.get('D')).toBeCloseTo(-0.54, 10)
    expect(d.get('E')).toBeCloseTo(-0.324, 10)
    expect(d.get('F')).toBe(0)
    expect(d.get('G')).toBe(0)
  })

  it('cycles are bounded by maxHops and do not infinite-loop', () => {
    // Mutual loop: A → B and B → A. Cut A → B leaves only B → A intact, so
    // the BFS goes B → A (one hop) and stops (A has no remaining outgoing
    // edge after the cut). The test still proves we don't blow up.
    const p = makePathway('cycle-cut', ['A', 'B'], [
      { id: 'AB', r: 'A', t: 'B' },
      { id: 'BA', r: 'B', t: 'A' },
    ])
    const d = propagate(p, 'AB')
    expect(d.get('B')).toBeCloseTo(-1.5, 10)
    expect(d.get('A')).toBeCloseTo(-0.9, 10)

    // Three-node cycle whose cut edge is NOT one of the cycle edges:
    // A → B → C → B (revisits B). Cut a → B. Without a bound, propagation
    // would oscillate B ↔ C forever. With maxHops, it must terminate.
    const p2 = makePathway('triangle', ['a', 'B', 'C'], [
      { id: 'aB', r: 'a', t: 'B' },
      { id: 'BC', r: 'B', t: 'C' },
      { id: 'CB', r: 'C', t: 'B' },
    ])
    const d2 = propagate(p2, 'aB')
    expect(Number.isFinite(d2.get('B')!)).toBe(true)
    expect(Number.isFinite(d2.get('C')!)).toBe(true)
  })

  it('genes not downstream of the cut have delta = 0', () => {
    // X → Y is isolated from the A → B chain.
    const p = makePathway(
      'island',
      ['A', 'B', 'X', 'Y'],
      [
        { id: 'AB', r: 'A', t: 'B' },
        { id: 'XY', r: 'X', t: 'Y' },
      ],
    )
    const d = propagate(p, 'AB')
    expect(d.get('B')).toBeCloseTo(-1.5, 10)
    expect(d.get('X')).toBe(0)
    expect(d.get('Y')).toBe(0)
    expect(d.get('A')).toBe(0)
  })

  it('throws when the cut edge id is not in the pathway', () => {
    const p = makePathway('one', ['A', 'B'], [{ id: 'AB', r: 'A', t: 'B' }])
    expect(() => propagate(p, 'does-not-exist')).toThrow(/not in pathway/)
  })

  it('convergent paths sum into the same gene', () => {
    // Two parents (X, Y) both fan in to Z; cut A → X and check downstream.
    // Build: A → X → Z, A → Y → Z. Cut A → X.
    // Only the X branch is perturbed (A → X removed); A → Y is intact, so Y is
    // not perturbed and Z receives ONE downstream delta of -0.9 from X.
    // To make convergence observable, we instead test a graph where one cut
    // edge's downstream node has two outgoing edges that both lead to Z.
    // Graph: A → B; B → Z; B → C → Z. Cut A → B.
    const p = makePathway(
      'converge',
      ['A', 'B', 'C', 'Z'],
      [
        { id: 'AB', r: 'A', t: 'B' },
        { id: 'BZ', r: 'B', t: 'Z' },
        { id: 'BC', r: 'B', t: 'C' },
        { id: 'CZ', r: 'C', t: 'Z' },
      ],
    )
    const d = propagate(p, 'AB')
    // B = -1.5
    expect(d.get('B')).toBeCloseTo(-1.5, 10)
    // C = -0.9 (via B → C, one hop)
    expect(d.get('C')).toBeCloseTo(-0.9, 10)
    // Z accumulates two paths:
    //  B → Z   contributes -1.5 * 0.6 = -0.9
    //  C → Z   contributes -0.9 * 0.6 = -0.54
    // Sum: -1.44
    expect(d.get('Z')).toBeCloseTo(-1.44, 10)
  })
})
