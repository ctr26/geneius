import { describe, expect, it } from 'vitest'
import raw from '../../public/data/pathways.json'
import { PathwayCollectionSchema } from '../data/types'
import { knockout } from './expression'
import { countPossibleMaps } from './identify'
import { parFor } from './puzzle'
import { mulberry32 } from './rng'

// The promise of the game: every shipped level can be worked out, never guessed.
describe.each(PathwayCollectionSchema.parse(raw).pathways.map((p) => [p.id, p] as const))(
  '%s',
  (_, pathway) => {
    const ids = pathway.genes.map((g) => g.id)
    const all = Object.fromEntries(ids.map((id) => [id, knockout(ids, pathway.edges, id)!]))
    const seen = new Map<string, number>()
    const count = (kos: string[]) => {
      const key = [...new Set(kos)].sort().join()
      if (!seen.has(key)) {
        const readings = Object.fromEntries(kos.map((ko) => [ko, all[ko]!]))
        seen.set(key, countPossibleMaps(ids, readings, pathway.edges.length))
      }
      return seen.get(key)!
    }
    const isProved = (kos: string[]) => count(kos) === 1
    const isPossible = (kos: string[]) => count(kos) >= 1

    it('has exactly one map that fits all the knockouts', () => {
      expect(countPossibleMaps(ids, all, pathway.edges.length)).toBe(1)
    })

    it('shows a change in exactly the genes downstream of a knockout', () => {
      for (const ko of ids) {
        const reached = new Set([ko])
        for (const id of reached) {
          for (const e of pathway.edges) if (e.regulator === id) reached.add(e.target)
        }
        expect(ids.filter((id) => all[ko]![id] !== 0).sort()).toEqual([...reached].sort())
      }
    })

    it('never rules out the real pathway, whichever one or two genes are knocked out', () => {
      for (const a of ids) for (const b of ids) expect(isPossible([a, b])).toBe(true)
    })

    it('gives three stars to most sensible runs, but not for knocking everything out', () => {
      // A sensible player knocks out a gene that nothing has moved yet, without
      // knowing any biology, and stops once a single map fits.
      const rng = mulberry32(7)
      const runs = Array.from({ length: 100 }, () => {
        const done: string[] = []
        do {
          const unmoved = ids.filter((id) => done.every((ko) => all[ko]![id] === 0))
          const pool = unmoved.length > 0 ? unmoved : ids.filter((id) => !done.includes(id))
          done.push(pool[Math.floor(rng() * pool.length)]!)
        } while (!isProved(done))
        return done.length
      })
      const within = runs.filter((n) => n <= parFor(pathway)).length
      expect(within).toBeGreaterThanOrEqual(75)
      expect(parFor(pathway)).toBeLessThan(ids.length)
    })
  },
)
