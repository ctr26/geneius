import { knockout, LINK_STRENGTH, readingMatches, type Link, type Profile } from './expression'

/** Below this many candidates, each one is simulated to make the count exact. */
const SIMULATE_BELOW = 500

/**
 * How many maps with exactly `linkCount` links agree with every reading so far?
 *
 * One means the data proves the answer, so a careful player never has to guess.
 * A gene's change depends only on its own regulators, so each gene is solved
 * separately and the counts are combined by number of links. Readings are
 * rounded, which lets a few false maps through; once few are left, those are
 * weeded out by comparing what they predict with the readings.
 *
 * `readings` maps each knocked-out gene to the profile it produced.
 */
export function countPossibleMaps(
  geneIds: string[],
  readings: Record<string, Profile>,
  linkCount: number,
): number {
  // ways[i][n]: ways for genes i, i+1, … to take n links between them.
  const ways: number[][] = [...geneIds, ''].map(() => new Array<number>(linkCount + 1).fill(0))
  ways[geneIds.length]![0] = 1
  for (let i = geneIds.length - 1; i >= 0; i--) {
    const sizes = new Array<number>(linkCount + 1).fill(0)
    visitRegulatorSets(geneIds[i]!, geneIds, readings, linkCount, (links) => sizes[links.length]!++)
    for (let n = 0; n <= linkCount; n++) {
      for (let k = 0; k <= n; k++) ways[i]![n]! += sizes[k]! * ways[i + 1]![n - k]!
    }
  }
  const total = ways[0]![linkCount]!
  if (total >= SIMULATE_BELOW) return total

  const sets = geneIds.map((id) => {
    const found: Link[][] = []
    visitRegulatorSets(id, geneIds, readings, linkCount, (links) => found.push([...links]))
    return found
  })
  let exact = 0
  const combine = (i: number, links: Link[]) => {
    if (i === geneIds.length) {
      if (explains(geneIds, links, readings)) exact++
      return
    }
    for (const set of sets[i]!) {
      const left = linkCount - links.length - set.length
      if (left >= 0 && ways[i + 1]![left]! > 0) combine(i + 1, [...links, ...set])
    }
  }
  if (total > 0) combine(0, [])
  return exact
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
