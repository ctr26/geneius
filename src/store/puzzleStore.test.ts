import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PathwayGraph } from '../data/types'
import { usePuzzleStore } from './puzzleStore'

const pathway: PathwayGraph = {
  id: 'tiny',
  name: 'Tiny',
  description: 'd',
  source: 'hand-curated',
  difficulty: 1,
  genes: [
    { id: 'A', symbol: 'A', label: 'A' },
    { id: 'B', symbol: 'B', label: 'B' },
    { id: 'C', symbol: 'C', label: 'C' },
  ],
  edges: [
    { id: 'e1', regulator: 'A', target: 'B', kind: 'activating', confidence: 0.9, evidence: [], weight: 1 },
    { id: 'e2', regulator: 'B', target: 'C', kind: 'activating', confidence: 0.9, evidence: [], weight: 1 },
  ],
}

describe('puzzleStore', () => {
  beforeEach(() => {
    usePuzzleStore.setState({
      puzzle: null,
      lastCheck: null,
      startedAt: null,
      lastScore: null,
      perturbation: null,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts a puzzle from a pathway', () => {
    usePuzzleStore.getState().start(pathway)
    const p = usePuzzleStore.getState().puzzle
    expect(p).not.toBeNull()
    expect(p!.hiddenEdges.length).toBeGreaterThan(0)
  })

  it('place + check flow reaches solved=true', () => {
    const store = usePuzzleStore.getState()
    store.start(pathway)
    const hidden = usePuzzleStore.getState().puzzle!.hiddenEdges
    for (const h of hidden) {
      const res = usePuzzleStore.getState().place({
        regulator: h.regulator,
        target: h.target,
        kind: h.kind,
      })
      expect(res.ok).toBe(true)
    }
    const result = usePuzzleStore.getState().check()
    expect(result.solved).toBe(true)
  })

  it('reports an error when placing without an active puzzle', () => {
    const res = usePuzzleStore
      .getState()
      .place({ regulator: 'A', target: 'B', kind: 'activating' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/No active puzzle/)
  })

  it('reset clears placements', () => {
    const store = usePuzzleStore.getState()
    store.start(pathway)
    const hidden = usePuzzleStore.getState().puzzle!.hiddenEdges[0]!
    store.place({ regulator: hidden.regulator, target: hidden.target, kind: hidden.kind })
    expect(usePuzzleStore.getState().puzzle!.placements).toHaveLength(1)
    usePuzzleStore.getState().reset()
    expect(usePuzzleStore.getState().puzzle!.placements).toHaveLength(0)
  })

  it('start records the wall-clock timestamp and clears lastScore', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-14T00:00:00Z'))
    usePuzzleStore.setState({ lastScore: 999 })
    usePuzzleStore.getState().start(pathway)
    const startedAt = usePuzzleStore.getState().startedAt
    expect(startedAt).toBe(Date.parse('2026-05-14T00:00:00Z'))
    expect(usePuzzleStore.getState().lastScore).toBeNull()
  })

  it('check computes lastScore from correct, hintsUsed and elapsed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-14T00:00:00Z'))
    usePuzzleStore.getState().start(pathway)
    // Advance 30 seconds — time penalty = 3.
    vi.setSystemTime(new Date('2026-05-14T00:00:30Z'))
    const hidden = usePuzzleStore.getState().puzzle!.hiddenEdges
    for (const h of hidden) {
      usePuzzleStore
        .getState()
        .place({ regulator: h.regulator, target: h.target, kind: h.kind })
    }
    usePuzzleStore.getState().check()
    // correct = hidden.length × 100 − timePenalty(3) − hintPenalty(0)
    expect(usePuzzleStore.getState().lastScore).toBe(hidden.length * 100 - 3)
  })

  it('hint reveals the next hidden edge and bumps hintsUsed', () => {
    usePuzzleStore.getState().start(pathway)
    const before = usePuzzleStore.getState().puzzle!
    const res = usePuzzleStore.getState().hint()
    expect(res.ok).toBe(true)
    const after = usePuzzleStore.getState().puzzle!
    expect(after.revealedHints).toHaveLength(1)
    expect(after.revealedHints[0]).toEqual(before.hiddenEdges[0])
    expect(after.hintsUsed).toBe(1)
  })

  it('hint errors when no puzzle is active', () => {
    const res = usePuzzleStore.getState().hint()
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/No active puzzle/)
  })

  it('hint errors when all hidden edges are revealed', () => {
    usePuzzleStore.getState().start(pathway)
    const hidden = usePuzzleStore.getState().puzzle!.hiddenEdges
    for (let i = 0; i < hidden.length; i++) {
      const r = usePuzzleStore.getState().hint()
      expect(r.ok).toBe(true)
    }
    const exhausted = usePuzzleStore.getState().hint()
    expect(exhausted.ok).toBe(false)
    if (!exhausted.ok) expect(exhausted.error).toMatch(/No more hints/)
  })

  it('perturb stores deltas for the given edge id', () => {
    usePuzzleStore.getState().start(pathway)
    // Pathway has edges e1 (A→B activating) and e2 (B→C activating). Cutting
    // e1 perturbs B (-1.5) and C (-0.9).
    usePuzzleStore.getState().perturb('e1')
    const p = usePuzzleStore.getState().perturbation
    expect(p).not.toBeNull()
    expect(p!.sourceEdgeId).toBe('e1')
    expect(p!.deltas.B).toBeCloseTo(-1.5, 10)
    expect(p!.deltas.C).toBeCloseTo(-0.9, 10)
    expect(p!.deltas.A).toBe(0)
  })

  it('perturb replaces (does not stack) the previous perturbation', () => {
    usePuzzleStore.getState().start(pathway)
    usePuzzleStore.getState().perturb('e1')
    usePuzzleStore.getState().perturb('e2')
    const p = usePuzzleStore.getState().perturbation
    expect(p!.sourceEdgeId).toBe('e2')
    // Cutting e2 (B→C) perturbs only C; B should be back to 0.
    expect(p!.deltas.C).toBeCloseTo(-1.5, 10)
    expect(p!.deltas.B).toBe(0)
  })

  it('resetPerturbation clears the slice', () => {
    usePuzzleStore.getState().start(pathway)
    usePuzzleStore.getState().perturb('e1')
    expect(usePuzzleStore.getState().perturbation).not.toBeNull()
    usePuzzleStore.getState().resetPerturbation()
    expect(usePuzzleStore.getState().perturbation).toBeNull()
  })

  it('reset also clears the perturbation', () => {
    usePuzzleStore.getState().start(pathway)
    usePuzzleStore.getState().perturb('e1')
    usePuzzleStore.getState().reset()
    expect(usePuzzleStore.getState().perturbation).toBeNull()
  })

  it('perturb is a no-op when no puzzle is active', () => {
    usePuzzleStore.getState().perturb('e1')
    expect(usePuzzleStore.getState().perturbation).toBeNull()
  })

  it('hint penalty reduces the final score', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-14T00:00:00Z'))
    usePuzzleStore.getState().start(pathway)
    usePuzzleStore.getState().hint()
    const hidden = usePuzzleStore.getState().puzzle!.hiddenEdges
    for (const h of hidden) {
      usePuzzleStore
        .getState()
        .place({ regulator: h.regulator, target: h.target, kind: h.kind })
    }
    usePuzzleStore.getState().check()
    // correct = hidden.length × 100 − 25 (one hint)
    expect(usePuzzleStore.getState().lastScore).toBe(hidden.length * 100 - 25)
  })
})
