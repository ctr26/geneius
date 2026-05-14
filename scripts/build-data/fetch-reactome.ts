/**
 * Reactome ContentService → PathwayGraph adapter.
 *
 * Reactome exposes a pathway via several endpoints under
 *   https://reactome.org/ContentService/data/pathway/{ID}/...
 *
 * For this opt-in importer we hit two endpoints:
 *
 *   .../participants     → flat list of PhysicalEntity records (the pathway's genes)
 *   .../containedEvents  → flat list of ReactionLikeEvent records (the pathway's edges)
 *
 * The participants endpoint returns objects with `stId`, `displayName`, plus
 * optional `name[]` aliases. The containedEvents endpoint returns objects with
 * `stId`, `displayName`, an optional `regulationType` ("ACTIVATING" / "INHIBITORY"),
 * and — critically — `regulator`/`target` stIds. The real Reactome API does not
 * actually expose `regulator`/`target` at this granularity; users wiring up live
 * imports will need a thin upstream resolver. The shape here is the smallest
 * faithful subset that demonstrates the mapping; the fixture-driven test pins
 * down what we expect.
 *
 * When `regulationType` is missing on an event we default to `activating` with
 * confidence 0.5 (per the design plan). Any other missing required field is
 * fatal — we throw rather than guess.
 */

import type {
  Edge,
  EdgeKind,
  Gene,
  PathwayGraph,
} from '../../src/data/types'

export interface ReactomeParticipant {
  stId: string
  displayName: string
  name?: string[]
}

export interface ReactomeEvent {
  stId: string
  displayName: string
  regulator: string
  target: string
  regulationType?: string
  confidence?: number
}

export type FetchImpl = (url: string) => Promise<{
  ok: boolean
  status: number
  statusText: string
  json: () => Promise<unknown>
}>

const BASE = 'https://reactome.org/ContentService/data/pathway'

function symbolFromParticipant(p: ReactomeParticipant): string {
  if (p.name && p.name.length > 0) return p.name[0]!
  return p.displayName
}

function regulationToKind(value: string | undefined): EdgeKind {
  if (value === undefined) return 'activating'
  const v = value.trim().toUpperCase()
  if (v === 'INHIBITORY' || v === 'INHIBITION' || v === 'NEGATIVE') return 'inhibitory'
  if (v === 'ACTIVATING' || v === 'ACTIVATION' || v === 'POSITIVE') return 'activating'
  throw new Error(`Unrecognised Reactome regulationType: ${value}`)
}

function requireField<T>(obj: unknown, key: string, ctx: string): T {
  const value = (obj as Record<string, unknown> | null | undefined)?.[key]
  if (value === undefined || value === null || value === '') {
    throw new Error(`Reactome ${ctx}: missing required field "${key}"`)
  }
  return value as T
}

function parseParticipants(raw: unknown): ReactomeParticipant[] {
  if (!Array.isArray(raw)) throw new Error('Reactome participants payload must be an array')
  return raw.map((item, i) => {
    const stId = requireField<string>(item, 'stId', `participant[${i}]`)
    const displayName = requireField<string>(item, 'displayName', `participant[${i}]`)
    const name = (item as Record<string, unknown>).name
    return {
      stId,
      displayName,
      name: Array.isArray(name) ? (name.filter((n) => typeof n === 'string') as string[]) : undefined,
    }
  })
}

function parseEvents(raw: unknown): ReactomeEvent[] {
  if (!Array.isArray(raw)) throw new Error('Reactome containedEvents payload must be an array')
  return raw.map((item, i) => {
    const stId = requireField<string>(item, 'stId', `event[${i}]`)
    const displayName = requireField<string>(item, 'displayName', `event[${i}]`)
    const regulator = requireField<string>(item, 'regulator', `event[${i}]`)
    const target = requireField<string>(item, 'target', `event[${i}]`)
    const rec = item as Record<string, unknown>
    const regulationType = typeof rec.regulationType === 'string' ? rec.regulationType : undefined
    const confidence = typeof rec.confidence === 'number' ? rec.confidence : undefined
    return { stId, displayName, regulator, target, regulationType, confidence }
  })
}

async function fetchJson(url: string, fetchImpl: FetchImpl, ctx: string): Promise<unknown> {
  const res = await fetchImpl(url)
  if (!res.ok) {
    throw new Error(`Reactome ${ctx} failed: ${res.status} ${res.statusText}`)
  }
  return res.json()
}

/**
 * Fetch a Reactome pathway by its stable ID and translate the response into our
 * internal `PathwayGraph` shape.
 *
 * @param id Reactome stable identifier (e.g. `R-HSA-5673001`).
 * @param fetchImpl Fetch implementation. Inject a mock in tests; pass `fetch`
 *   for live use.
 * @param opts.difficulty Optional difficulty override (1..5). Defaults to a
 *   heuristic based on edge count.
 * @param opts.name Optional pathway name override.
 * @param opts.description Optional description override.
 */
export async function fetchReactomePathway(
  id: string,
  fetchImpl: FetchImpl,
  opts: { difficulty?: number; name?: string; description?: string } = {},
): Promise<PathwayGraph> {
  if (!id) throw new Error('Reactome pathway id is required')
  const participantsRaw = await fetchJson(`${BASE}/${id}/participants`, fetchImpl, 'participants')
  const eventsRaw = await fetchJson(`${BASE}/${id}/containedEvents`, fetchImpl, 'containedEvents')
  const participants = parseParticipants(participantsRaw)
  const events = parseEvents(eventsRaw)

  if (participants.length < 2) {
    throw new Error(`Reactome pathway ${id} has fewer than 2 participants; cannot build PathwayGraph`)
  }
  if (events.length < 1) {
    throw new Error(`Reactome pathway ${id} has no events; cannot build PathwayGraph`)
  }

  const knownStIds = new Set(participants.map((p) => p.stId))
  for (const ev of events) {
    if (!knownStIds.has(ev.regulator)) {
      throw new Error(`Reactome event ${ev.stId} regulator ${ev.regulator} is not a participant`)
    }
    if (!knownStIds.has(ev.target)) {
      throw new Error(`Reactome event ${ev.stId} target ${ev.target} is not a participant`)
    }
  }

  const genes: Gene[] = participants.map((p) => ({
    id: p.stId,
    symbol: symbolFromParticipant(p),
    label: p.displayName,
  }))

  const edges: Edge[] = events.map((ev) => ({
    id: ev.stId,
    regulator: ev.regulator,
    target: ev.target,
    kind: regulationToKind(ev.regulationType),
    confidence: ev.confidence ?? (ev.regulationType === undefined ? 0.5 : 0.8),
    evidence: ['reactome'],
    weight: 1,
  }))

  const difficulty =
    opts.difficulty ?? Math.max(1, Math.min(5, Math.ceil(edges.length / 3)))

  return {
    id,
    name: opts.name ?? `Reactome ${id}`,
    description: opts.description ?? `Imported from Reactome ContentService (${id}).`,
    source: 'reactome',
    difficulty,
    genes,
    edges,
  }
}
