import { describe, expect, it } from 'vitest'
import { findPathway, loadPathwayCollection, pathwaysByDifficulty } from './loader'
import type { PathwayCollection } from './types'

const validCollection: PathwayCollection = {
  version: '0.1.0',
  generatedAt: '2026-05-14T00:00:00Z',
  pathways: [
    {
      id: 'p2',
      name: 'Pathway 2',
      description: 'd',
      source: 'hand-curated',
      difficulty: 3,
      genes: [
        { id: 'g1', symbol: 'A', label: 'A' },
        { id: 'g2', symbol: 'B', label: 'B' },
      ],
      edges: [
        {
          id: 'e1',
          regulator: 'g1',
          target: 'g2',
          kind: 'activating',
          confidence: 0.9,
          evidence: ['experimental'],
          weight: 1,
        },
      ],
    },
    {
      id: 'p1',
      name: 'Pathway 1',
      description: 'd',
      source: 'hand-curated',
      difficulty: 1,
      genes: [
        { id: 'g1', symbol: 'A', label: 'A' },
        { id: 'g2', symbol: 'B', label: 'B' },
      ],
      edges: [
        {
          id: 'e1',
          regulator: 'g1',
          target: 'g2',
          kind: 'inhibitory',
          confidence: 0.5,
          evidence: [],
          weight: 1,
        },
      ],
    },
  ],
}

function fakeFetch(body: unknown, ok = true): typeof fetch {
  return (async () =>
    ({
      ok,
      status: ok ? 200 : 500,
      statusText: ok ? 'OK' : 'ERR',
      json: async () => body,
    }) as Response) as unknown as typeof fetch
}

describe('loadPathwayCollection', () => {
  it('parses a valid collection', async () => {
    const result = await loadPathwayCollection(fakeFetch(validCollection), '/x')
    expect(result.pathways).toHaveLength(2)
    expect(result.pathways[0]?.id).toBe('p2')
  })

  it('throws on a non-ok response', async () => {
    await expect(loadPathwayCollection(fakeFetch({}, false), '/x')).rejects.toThrow(/Failed to load/)
  })

  it('rejects malformed json', async () => {
    await expect(loadPathwayCollection(fakeFetch({ pathways: 'nope' }), '/x')).rejects.toThrow()
  })
})

describe('findPathway', () => {
  it('returns the matching pathway', () => {
    expect(findPathway(validCollection, 'p1').name).toBe('Pathway 1')
  })

  it('throws when not found', () => {
    expect(() => findPathway(validCollection, 'missing')).toThrow(/not found/)
  })
})

describe('pathwaysByDifficulty', () => {
  it('sorts by ascending difficulty', () => {
    const sorted = pathwaysByDifficulty(validCollection)
    expect(sorted.map((p) => p.id)).toEqual(['p1', 'p2'])
  })

  it('does not mutate the input order', () => {
    pathwaysByDifficulty(validCollection)
    expect(validCollection.pathways[0]?.id).toBe('p2')
  })
})
