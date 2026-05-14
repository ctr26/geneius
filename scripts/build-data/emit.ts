import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { PathwayCollection, PathwayGraph } from '../../src/data/types'

const COLLECTION_VERSION = '0.2.0'

/**
 * Emit a PathwayCollection JSON file from a list of PathwayGraphs.
 *
 * - Deduplicates by `id` (last wins).
 * - Sorts pathways ascending by difficulty.
 * - Sets `version` to `0.2.0` and `generatedAt` to the current ISO timestamp.
 */
export async function emitCollection(
  pathways: PathwayGraph[],
  outPath: string,
): Promise<void> {
  const byId = new Map<string, PathwayGraph>()
  for (const p of pathways) {
    byId.set(p.id, p)
  }
  const sorted = [...byId.values()].sort((a, b) => a.difficulty - b.difficulty)
  const collection: PathwayCollection = {
    version: COLLECTION_VERSION,
    generatedAt: new Date().toISOString(),
    pathways: sorted,
  }
  await mkdir(dirname(outPath), { recursive: true })
  await writeFile(outPath, JSON.stringify(collection, null, 2) + '\n', 'utf8')
}
