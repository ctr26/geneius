import { PathwayCollectionSchema, type PathwayCollection, type PathwayGraph } from './types'

const DATA_URL = `${import.meta.env.BASE_URL}data/pathways.json`

export async function loadPathwayCollection(
  fetchImpl: typeof fetch = fetch,
  url: string = DATA_URL,
): Promise<PathwayCollection> {
  const res = await fetchImpl(url)
  if (!res.ok) {
    throw new Error(`Failed to load pathway collection: ${res.status} ${res.statusText}`)
  }
  const raw: unknown = await res.json()
  return PathwayCollectionSchema.parse(raw)
}

export function findPathway(collection: PathwayCollection, id: string): PathwayGraph {
  const match = collection.pathways.find((p) => p.id === id)
  if (!match) {
    throw new Error(`Pathway ${id} not found in collection`)
  }
  return match
}

export function pathwaysByDifficulty(collection: PathwayCollection): PathwayGraph[] {
  return [...collection.pathways].sort((a, b) => a.difficulty - b.difficulty)
}
