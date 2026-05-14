import { describe, expect, it } from 'vitest'
import { PathwayGraphSchema } from '../../src/data/types'
import { fetchReactomePathway, type FetchImpl } from './fetch-reactome'

/**
 * Fixture modelled on Reactome R-HSA-5673001 ("RAF/MAP kinase cascade").
 * We capture just enough fields to exercise the participants → genes and
 * containedEvents → edges mapping without touching the network.
 */
const participantsFixture = [
  { stId: 'R-HSA-109796', displayName: 'EGF receptor', name: ['EGFR'] },
  { stId: 'R-HSA-109797', displayName: 'RAF1', name: ['RAF1'] },
  { stId: 'R-HSA-109798', displayName: 'MEK1', name: ['MAP2K1'] },
  { stId: 'R-HSA-109799', displayName: 'ERK2', name: ['MAPK1'] },
]

const eventsFixture = [
  {
    stId: 'R-HSA-RXN-1',
    displayName: 'EGFR activates RAF1',
    regulator: 'R-HSA-109796',
    target: 'R-HSA-109797',
    regulationType: 'ACTIVATING',
  },
  {
    stId: 'R-HSA-RXN-2',
    displayName: 'RAF1 activates MEK1',
    regulator: 'R-HSA-109797',
    target: 'R-HSA-109798',
    // regulationType omitted on purpose: should default to activating @ 0.5
  },
  {
    stId: 'R-HSA-RXN-3',
    displayName: 'MEK1 activates ERK2',
    regulator: 'R-HSA-109798',
    target: 'R-HSA-109799',
    regulationType: 'ACTIVATING',
    confidence: 0.95,
  },
]

function makeFetch(participants: unknown, events: unknown, opts: { status?: number } = {}): FetchImpl {
  return async (url: string) => {
    if (url.endsWith('/participants')) {
      return {
        ok: opts.status === undefined || opts.status === 200,
        status: opts.status ?? 200,
        statusText: 'OK',
        json: async () => participants,
      }
    }
    if (url.endsWith('/containedEvents')) {
      return {
        ok: opts.status === undefined || opts.status === 200,
        status: opts.status ?? 200,
        statusText: 'OK',
        json: async () => events,
      }
    }
    return {
      ok: false,
      status: 404,
      statusText: 'Not found',
      json: async () => ({}),
    }
  }
}

describe('fetchReactomePathway', () => {
  it('maps a Reactome fixture into a schema-valid PathwayGraph', async () => {
    const fetchImpl = makeFetch(participantsFixture, eventsFixture)
    const graph = await fetchReactomePathway('R-HSA-5673001', fetchImpl, {
      name: 'RAF/MAP kinase cascade',
      description: 'Reactome import test fixture',
      difficulty: 2,
    })

    expect(graph.id).toBe('R-HSA-5673001')
    expect(graph.name).toBe('RAF/MAP kinase cascade')
    expect(graph.source).toBe('reactome')
    expect(graph.genes.map((g) => g.symbol)).toEqual(['EGFR', 'RAF1', 'MAP2K1', 'MAPK1'])
    expect(graph.edges).toHaveLength(3)
    // Default kind + confidence when regulationType missing.
    const defaulted = graph.edges.find((e) => e.id === 'R-HSA-RXN-2')!
    expect(defaulted.kind).toBe('activating')
    expect(defaulted.confidence).toBe(0.5)
    // Explicit confidence preserved.
    expect(graph.edges.find((e) => e.id === 'R-HSA-RXN-3')!.confidence).toBe(0.95)
    // Zod schema accepts the result without throwing.
    expect(() => PathwayGraphSchema.parse(graph)).not.toThrow()
  })

  it('translates INHIBITORY regulationType to the inhibitory edge kind', async () => {
    const fetchImpl = makeFetch(participantsFixture, [
      {
        stId: 'R-HSA-RXN-99',
        displayName: 'EGFR inhibits RAF1',
        regulator: 'R-HSA-109796',
        target: 'R-HSA-109797',
        regulationType: 'INHIBITORY',
      },
    ])
    const graph = await fetchReactomePathway('R-HSA-X', fetchImpl)
    expect(graph.edges[0]!.kind).toBe('inhibitory')
  })

  it('throws on an unrecognised regulationType', async () => {
    const fetchImpl = makeFetch(participantsFixture, [
      {
        stId: 'R-HSA-RXN-99',
        displayName: 'weird',
        regulator: 'R-HSA-109796',
        target: 'R-HSA-109797',
        regulationType: 'WIBBLE',
      },
    ])
    await expect(fetchReactomePathway('R-HSA-X', fetchImpl)).rejects.toThrow(/regulationType/)
  })

  it('throws when an event references a non-participant', async () => {
    const fetchImpl = makeFetch(participantsFixture, [
      {
        stId: 'R-HSA-RXN-orphan',
        displayName: 'orphan',
        regulator: 'R-HSA-109796',
        target: 'R-HSA-NOT-A-THING',
        regulationType: 'ACTIVATING',
      },
    ])
    await expect(fetchReactomePathway('R-HSA-X', fetchImpl)).rejects.toThrow(/is not a participant/)
  })

  it('throws when participants are missing required fields', async () => {
    const fetchImpl = makeFetch(
      [{ stId: 'R-HSA-1' /* displayName missing */ }],
      eventsFixture,
    )
    await expect(fetchReactomePathway('R-HSA-X', fetchImpl)).rejects.toThrow(/displayName/)
  })

  it('throws when the HTTP response is not ok', async () => {
    const fetchImpl: FetchImpl = async () => ({
      ok: false,
      status: 500,
      statusText: 'Server Error',
      json: async () => ({}),
    })
    await expect(fetchReactomePathway('R-HSA-X', fetchImpl)).rejects.toThrow(
      /participants failed: 500/,
    )
  })

  it('requires at least 2 participants', async () => {
    const fetchImpl = makeFetch([participantsFixture[0]], eventsFixture)
    await expect(fetchReactomePathway('R-HSA-X', fetchImpl)).rejects.toThrow(/fewer than 2/)
  })

  it('requires at least 1 event', async () => {
    const fetchImpl = makeFetch(participantsFixture, [])
    await expect(fetchReactomePathway('R-HSA-X', fetchImpl)).rejects.toThrow(/no events/)
  })
})
