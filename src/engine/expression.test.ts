import { describe, expect, it } from 'vitest'
import { controlLevels, knockout, type Link } from './expression'

const act = (regulator: string, target: string): Link => ({ regulator, target, kind: 'activating' })
const inh = (regulator: string, target: string): Link => ({ regulator, target, kind: 'inhibitory' })

describe('knockout', () => {
  it('halves along a chain and leaves upstream genes alone', () => {
    expect(knockout(['A', 'B', 'C', 'D'], [act('A', 'B'), act('B', 'C'), act('C', 'D')], 'B')).toEqual({
      A: 0, B: -4, C: -2, D: -1,
    })
  })

  it('flips the sign through an inhibitory link, and back through a second', () => {
    expect(knockout(['A', 'B', 'C'], [inh('A', 'B'), inh('B', 'C')], 'A')).toEqual({ A: -4, B: 2, C: -1 })
  })

  it('rounds equal effects of opposite sign alike', () => {
    const ids = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
    const chain = ids.slice(1, 5).map((id, i) => act(ids[i]!, id))
    // −4 halved five times is ±0.125.
    const seen = knockout(ids, [...chain, act('E', 'F'), inh('E', 'G')], 'A')!
    expect([seen.F, seen.G]).toEqual([-0.13, 0.13])
  })

  it('adds converging links', () => {
    const links = [act('A', 'B'), act('A', 'C'), act('B', 'D'), act('C', 'D')]
    expect(knockout(['A', 'B', 'C', 'D'], links, 'A')!.D).toBe(-2)
  })

  it('settles a negative feedback loop and holds the knocked-out gene down', () => {
    const links = [act('A', 'B'), act('B', 'C'), inh('C', 'B')]
    // B = -2 - C/2 and C = B/2, so B = -1.6.
    expect(knockout(['A', 'B', 'C'], links, 'A')).toEqual({ A: -4, B: -1.6, C: -0.8 })
    expect(knockout(['A', 'B', 'C'], links, 'C')).toEqual({ A: 0, B: 2, C: -4 })
  })

  it('returns null for a map that never settles', () => {
    // Each of A, B, C is pushed by both others: a total loop gain of one.
    const ids = ['A', 'B', 'C', 'X']
    const links = ids.slice(0, 3).flatMap((a) => ids.slice(0, 3).filter((b) => b !== a).map((b) => act(a, b)))
    expect(knockout(ids, links, 'X')).toBeNull()
  })

  it('rejects an unknown gene', () => {
    expect(() => knockout(['A'], [], 'Z')).toThrow(/Unknown gene/)
    expect(() => knockout(['A'], [act('A', 'Z')], 'A')).toThrow(/unknown gene/)
  })
})

it('control levels are fixed per pathway', () => {
  const pathway = {
    id: 'p', name: 'P', description: '', source: 's', difficulty: 1, edges: [],
    genes: [{ id: 'A', symbol: 'A', label: 'A' }, { id: 'B', symbol: 'B', label: 'B' }],
  }
  expect(controlLevels(pathway)).toEqual(controlLevels(pathway))
  expect(controlLevels(pathway).A).toBeGreaterThanOrEqual(80)
})
