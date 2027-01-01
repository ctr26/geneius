import { LINK_STRENGTH, type Profile } from './expression'

/**
 * How many maps with exactly `linkCount` links agree with every reading so far?
 *
 * One means the data proves the answer, so a careful player never has to guess.
 * A gene's change depends only on its own regulators, so each gene is solved
 * separately and the counts are combined by number of links.
 *
 * `readings` maps each knocked-out gene to the profile it produced.
 */
export function countPossibleMaps(
  geneIds: string[],
  readings: Record<string, Profile>,
  linkCount: number,
): number {
  let totals = [1]
  for (const target of geneIds) {
    const counts = regulatorSets(target, geneIds, readings, linkCount)
    const next = new Array<number>(linkCount + 1).fill(0)
    totals.forEach((a, i) =>
      counts.forEach((b, j) => {
        if (i + j <= linkCount) next[i + j]! += a * b
      }),
    )
    totals = next
  }
  return totals[linkCount] ?? 0
}

/** Regulator sets that explain one gene's readings, counted by set size. */
function regulatorSets(
  target: string,
  geneIds: string[],
  readings: Record<string, Profile>,
  maxSize: number,
): number[] {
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

  const counts = new Array<number>(maxSize + 1).fill(0)
  const visit = (i: number, size: number) => {
    if (unexplained.some((u, k) => Math.abs(u) > reach[i]![k]! + slack(size))) return
    if (i === regulators.length) {
      counts[size]!++
      return
    }
    visit(i + 1, size)
    if (size === maxSize) return
    for (const sign of [1, -1]) {
      effect[i]!.forEach((e, k) => (unexplained[k]! -= sign * e))
      visit(i + 1, size + 1)
      effect[i]!.forEach((e, k) => (unexplained[k]! += sign * e))
    }
  }
  visit(0, 0)
  return counts
}
