import { knockout, LINK_STRENGTH, readingMatches, type Link, type Profile } from './expression'

/** Below this many candidates, each one is simulated to make the count exact. */
const SIMULATE_BELOW = 500

export type Verdict = 'certain' | 'possible' | 'impossible'

export interface Analysis {
  /** Maps with exactly `linkCount` links that agree with every reading so far. */
  maps: number
  /** Whether every, some or none of those maps contain the link. */
  verdict: (link: Link) => Verdict
}

const key = (l: Link) => `${l.regulator}>${l.target}:${l.kind}`

/**
 * Which maps with exactly `linkCount` links agree with every reading so far?
 *
 * One map means the data proves the answer, so a careful player never has to
 * guess. A gene's change depends only on its own regulators, so each gene is
 * solved separately and the counts are combined by number of links. Readings are
 * rounded, which lets a few false maps through; once few are left, those are
 * weeded out by comparing what they predict with the readings.
 *
 * `readings` maps each knocked-out gene to the profile it produced.
 */
export function analyse(
  geneIds: string[],
  readings: Record<string, Profile>,
  linkCount: number,
): Analysis {
  const n = geneIds.length
  if (Object.keys(readings).length === 0) {
    // No data rules nothing out: choose the linked pairs, then a kind for each.
    let maps = 2 ** linkCount
    for (let i = 0; i < linkCount; i++) maps = (maps * (n * (n - 1) - i)) / (i + 1)
    return { maps: Math.round(maps), verdict: () => 'possible' }
  }
  const zeros = () => new Array<number>(linkCount + 1).fill(0)
  // sizes[i][k]: regulator sets of k links that explain gene i.
  // withLink[i][link][k]: those of them that contain the link.
  const sizes = geneIds.map(zeros)
  const withLink = geneIds.map(() => new Map<string, number[]>())
  geneIds.forEach((id, i) => {
    visitRegulatorSets(id, geneIds, readings, linkCount, (links) => {
      sizes[i]![links.length]!++
      for (const l of links) {
        const k = key(l)
        if (!withLink[i]!.has(k)) withLink[i]!.set(k, zeros())
        withLink[i]!.get(k)![links.length]!++
      }
    })
  })
  const convolve = (a: number[], b: number[]) => {
    const out = zeros()
    for (let x = 0; x <= linkCount; x++) {
      if (a[x] === 0) continue
      for (let y = 0; x + y <= linkCount; y++) out[x + y]! += a[x]! * b[y]!
    }
    return out
  }
  const one = zeros()
  one[0] = 1
  // before[i]: ways for genes 0..i-1 to take each number of links; after[i]: genes i..n-1.
  const before = [one]
  for (let i = 0; i < n; i++) before.push(convolve(before[i]!, sizes[i]!))
  const after: number[][] = new Array<number[]>(n + 1)
  after[n] = one
  for (let i = n - 1; i >= 0; i--) after[i] = convolve(sizes[i]!, after[i + 1]!)
  const total = after[0]![linkCount]!

  if (total > 0 && total < SIMULATE_BELOW) {
    const sets = geneIds.map((id) => {
      const found: Link[][] = []
      visitRegulatorSets(id, geneIds, readings, linkCount, (links) => found.push([...links]))
      return found
    })
    const seen = new Map<string, number>()
    let exact = 0
    const combine = (i: number, links: Link[]) => {
      if (i === n) {
        if (!explains(geneIds, links, readings)) return
        exact++
        for (const l of links) seen.set(key(l), (seen.get(key(l)) ?? 0) + 1)
        return
      }
      for (const set of sets[i]!) {
        const left = linkCount - links.length - set.length
        if (left >= 0 && after[i + 1]![left]! > 0) combine(i + 1, [...links, ...set])
      }
    }
    combine(0, [])
    return {
      maps: exact,
      verdict: (link) => {
        const count = seen.get(key(link)) ?? 0
        return count === 0 ? 'impossible' : count === exact ? 'certain' : 'possible'
      },
    }
  }

  const index = new Map(geneIds.map((id, i) => [id, i]))
  return {
    maps: total,
    verdict: (link) => {
      const i = index.get(link.target)!
      const others = convolve(before[i]!, after[i + 1]!)
      const having = withLink[i]!.get(key(link)) ?? zeros()
      let yes = 0
      let no = 0
      for (let k = 0; k <= linkCount; k++) {
        yes += having[k]! * others[linkCount - k]!
        no += (sizes[i]![k]! - having[k]!) * others[linkCount - k]!
      }
      return yes === 0 ? 'impossible' : no === 0 ? 'certain' : 'possible'
    },
  }
}

export function countPossibleMaps(
  geneIds: string[],
  readings: Record<string, Profile>,
  linkCount: number,
): number {
  return analyse(geneIds, readings, linkCount).maps
}

function explains(geneIds: string[], links: Link[], readings: Record<string, Profile>): boolean {
  return Object.entries(readings).every(([ko, seen]) => {
    const predicted = knockout(geneIds, links, ko)
    return predicted !== null && geneIds.every((g) => readingMatches(predicted[g]!, seen[g]!))
  })
}

/** Call `found` with each set of regulators that explains one gene's readings. */
function visitRegulatorSets(
  target: string,
  geneIds: string[],
  readings: Record<string, Profile>,
  maxSize: number,
  found: (links: Link[]) => void,
): void {
  const regulators = geneIds.filter((g) => g !== target)
  // A gene's own knockout says nothing about what regulates it.
  const runs = Object.keys(readings).filter((ko) => ko !== target).map((ko) => readings[ko]!)
  const effect = regulators.map((g) => runs.map((run) => run[g]! * LINK_STRENGTH))
  const unexplained = runs.map((run) => run[target]!)

  // Readings are rounded to 0.01: half a step for the target, a quarter per regulator.
  const slack = (size: number) => LINK_STRENGTH * 0.005 * size + 0.005 + 1e-9

  // The most that regulators i, i+1, … could still explain of each reading.
  const reach = [...effect, []].map(() => runs.map(() => 0))
  for (let i = regulators.length - 1; i >= 0; i--) {
    runs.forEach((_, k) => {
      reach[i]![k] = reach[i + 1]![k]! + Math.abs(effect[i]![k]!) + LINK_STRENGTH * 0.005
    })
  }

  const links: Link[] = []
  const visit = (i: number) => {
    if (unexplained.some((u, k) => Math.abs(u) > reach[i]![k]! + slack(links.length))) return
    if (i === regulators.length) {
      found(links)
      return
    }
    visit(i + 1)
    if (links.length === maxSize) return
    for (const [sign, kind] of [[1, 'activating'], [-1, 'inhibitory']] as const) {
      effect[i]!.forEach((e, k) => (unexplained[k]! -= sign * e))
      links.push({ regulator: regulators[i]!, target, kind })
      visit(i + 1)
      links.pop()
      effect[i]!.forEach((e, k) => (unexplained[k]! += sign * e))
    }
  }
  visit(0)
}
