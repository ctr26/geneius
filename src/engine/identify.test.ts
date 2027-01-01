import { describe, expect, it } from 'vitest'
import { knockout, type Link, type Profile } from './expression'
import { countPossibleMaps } from './identify'

const chain: Link[] = [
  { regulator: 'A', target: 'B', kind: 'activating' },
  { regulator: 'B', target: 'C', kind: 'inhibitory' },
]
const genes = ['A', 'B', 'C']
const read = (...kos: string[]): Record<string, Profile> =>
  Object.fromEntries(kos.map((ko) => [ko, knockout(genes, chain, ko)!]))

/** Try every map on the three genes, as an independent check of the count. */
function bruteForce(readings: Record<string, Profile>, linkCount: number): number {
  const pairs = genes.flatMap((a) => genes.filter((b) => b !== a).map((b) => [a, b] as const))
  let count = 0
  const visit = (i: number, links: Link[]) => {
    if (i === pairs.length) {
      if (links.length !== linkCount) return
      const fits = Object.entries(readings).every(([ko, seen]) => {
        const mine = knockout(genes, links, ko)
        return mine !== null && genes.every((g) => Math.abs(mine[g]! - seen[g]!) < 0.006)
      })
      if (fits) count++
      return
    }
    const [regulator, target] = pairs[i]!
    visit(i + 1, links)
    visit(i + 1, [...links, { regulator, target, kind: 'activating' }])
    visit(i + 1, [...links, { regulator, target, kind: 'inhibitory' }])
  }
  visit(0, [])
  return count
}

describe('countPossibleMaps', () => {
  it('counts every map before any experiment', () => {
    // Two of six directed pairs, each of two kinds: 15 × 4.
    expect(countPossibleMaps(genes, {}, 2)).toBe(60)
  })

  it.each([[['A']], [['B']], [['C']], [['A', 'B']], [['B', 'C']], [['A', 'B', 'C']]])(
    'agrees with trying every map after knocking out %j',
    (kos) => {
      expect(countPossibleMaps(genes, read(...kos), 2)).toBe(bruteForce(read(...kos), 2))
    },
  )

  it('leaves one map once everything has been knocked out', () => {
    expect(countPossibleMaps(genes, read('A', 'B', 'C'), 2)).toBe(1)
  })
})
