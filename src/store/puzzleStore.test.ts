import { beforeEach, describe, expect, it } from 'vitest'
import type { PathwayGraph } from '../data/types'
import { usePuzzleStore } from './puzzleStore'
import { analyse } from '../engine/identify'

const edge = { confidence: 1, evidence: [], weight: 1 }
const pathway: PathwayGraph = {
  id: 'tiny', name: 'Tiny', description: '', source: 'hand-curated', difficulty: 1, par: 1,
  genes: ['A', 'B', 'C'].map((id) => ({ id, symbol: id, label: id })),
  edges: [
    { ...edge, id: 'e1', regulator: 'A', target: 'B', kind: 'activating' },
    { ...edge, id: 'e2', regulator: 'B', target: 'C', kind: 'activating' },
  ],
}
const ab = { regulator: 'A', target: 'B', kind: 'activating' } as const
const bc = { regulator: 'B', target: 'C', kind: 'activating' } as const
const store = () => usePuzzleStore.getState()

describe('puzzleStore', () => {
  beforeEach(() => store().start(pathway))

  it('knocks out, links and wins with three stars', () => {
    store().knockOut('A')
    store().link(ab)
    store().link(bc)
    expect(store().check()).toEqual({ spent: 1, stars: 3 })
  })

  it('a wrong check costs one, and repeating it is free until the map changes', () => {
    store().link(ab)
    store().link({ ...bc, kind: 'inhibitory' })
    expect(store().check()).toBeNull()
    expect(store().lastWrong).toBe(1)
    store().check()
    expect(store().puzzle!.wrongChecks).toBe(1)
    store().link({ regulator: 'C', target: 'B', kind: 'activating' })
    expect(store().lastWrong).toBeNull()
  })

  it('freezes the map and the result after a win, but not the experiments', () => {
    store().knockOut('A')
    store().link(ab)
    store().link(bc)
    store().check()
    store().knockOut('B')
    store().clearLinks()
    store().hint(analyse(['A', 'B', 'C'], store().puzzle!.readings, 2))
    store().erase(ab)
    expect(store().puzzle!.links).toHaveLength(2)
    expect(store().puzzle!.knockouts).toEqual(['A', 'B'])
    expect(store().check()).toEqual({ spent: 1, stars: 3 })
  })

  it('clearing links keeps the data', () => {
    store().knockOut('A')
    store().link(ab)
    store().clearLinks()
    expect(store().puzzle!.links).toEqual([])
    expect(store().puzzle!.knockouts).toEqual(['A'])
  })

  it('a step before any knockout is advice, and free', () => {
    store().hint(analyse(['A', 'B', 'C'], {}, 2))
    expect(store().deduction!.type).toBe('experiment')
    expect(store().puzzle!.hintsUsed).toBe(0)
  })

  it('a step draws a proved link, which clearing keeps', () => {
    store().knockOut('A')
    store().hint(analyse(['A', 'B', 'C'], store().puzzle!.readings, 2))
    expect(store().deduction!.type).toBe('link')
    expect(store().puzzle!.hintsUsed).toBe(1)
    const given = store().puzzle!.links
    expect(given).toHaveLength(1)
    store().clearLinks()
    expect(store().puzzle!.links).toEqual(given)
  })

  it('starting again forgets everything', () => {
    store().knockOut('A')
    store().start(pathway)
    expect(store().puzzle!.knockouts).toEqual([])
    expect(store().win).toBeNull()
  })
})
