import { beforeEach, describe, expect, it } from 'vitest'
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
    usePuzzleStore.setState({ puzzle: null, lastCheck: null })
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
})
