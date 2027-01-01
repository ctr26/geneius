import type { EdgeKind, PathwayGraph } from '../data/types'
import { hashSeed, mulberry32 } from './rng'

export interface Link {
  regulator: string
  target: string
  kind: EdgeKind
}

/** log2 fold change of a gene that has been knocked out (1/16 of control). */
export const KNOCKOUT_LFC = -4
/** Share of a regulator's log2 change that one link passes to its target. */
export const LINK_STRENGTH = 0.5

/** log2 fold change per gene id, rounded to the two decimals the player sees. */
export type Profile = Record<string, number>

/**
 * Expression of every gene after one knockout, relative to control.
 *
 * Steady state of a linear model in log2 space: each gene's change is the sum,
 * over its regulators, of half the regulator's change (negated for inhibitory
 * links). The knocked-out gene is held at KNOCKOUT_LFC whatever regulates it.
 * Solving the system rather than walking the graph makes feedback loops exact.
 *
 * Returns null if the links have no steady state, which a player's draft map can
 * do but no shipped pathway does.
 */
export function knockout(geneIds: string[], links: Link[], target: string): Profile | null {
  const n = geneIds.length
  const index = new Map(geneIds.map((id, i) => [id, i]))
  const ko = index.get(target)
  if (ko === undefined) throw new Error(`Unknown gene ${target}`)

  // Augmented matrix for (I - W) x = b.
  const m = geneIds.map((_, r) => [...geneIds.map((_, c): number => (r === c ? 1 : 0)), 0])
  for (const link of links) {
    const row = index.get(link.target)
    const col = index.get(link.regulator)
    if (row === undefined || col === undefined) throw new Error('Link references an unknown gene')
    if (row === ko) continue
    m[row]![col]! -= link.kind === 'inhibitory' ? -LINK_STRENGTH : LINK_STRENGTH
  }
  m[ko]![n] = KNOCKOUT_LFC

  for (let c = 0; c < n; c++) {
    let pivot = c
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[pivot]![c]!)) pivot = r
    if (Math.abs(m[pivot]![c]!) < 1e-9) return null
    ;[m[c], m[pivot]] = [m[pivot]!, m[c]!]
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = m[r]![c]! / m[c]![c]!
      if (f !== 0) for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!
    }
  }
  return Object.fromEntries(geneIds.map((id, i) => [id, toReading(m[i]![n]! / m[i]![i]!)]))
}

/** Round to 0.01 by size, so equal effects of opposite sign look equal. */
function toReading(x: number): number {
  const size = Math.round(Math.abs(x) * 100) / 100
  return x < 0 && size > 0 ? -size : size
}

/** True if a predicted change and a reading are the same to the two decimals shown. */
export function readingMatches(predicted: number, observed: number): boolean {
  return Math.abs(predicted - observed) < 0.006
}

/** Made-up control expression levels, fixed per pathway. */
export function controlLevels(pathway: PathwayGraph): Record<string, number> {
  const rng = mulberry32(hashSeed(`${pathway.id}:control`))
  return Object.fromEntries(pathway.genes.map((g) => [g.id, 80 + Math.floor(rng() * 400)]))
}

const EIGHTHS = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞']

/**
 * A log2 change as the player reads it. Halving a change over and over gives
 * fractions, so those are written as fractions; anything else gets two decimals.
 */
export function formatChange(change: number): string {
  if (change === 0) return '0'
  const sign = change > 0 ? '+' : '−'
  const size = Math.abs(change)
  // Readings are rounded to 0.01, so 0.13 is an eighth and 0.06 a sixteenth.
  const eighths = Math.round(size * 8)
  if (eighths > 0 && Math.abs(size - eighths / 8) < 0.006) {
    const whole = Math.floor(eighths / 8)
    const part = EIGHTHS[eighths % 8]!
    return sign + (whole > 0 || part === '' ? whole : '') + part
  }
  if (size === 0.06) return `${sign}1/16`
  if (size === 0.03) return `${sign}1/32`
  return sign + size.toFixed(2)
}
