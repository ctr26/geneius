import type { Edge, PathwayGraph } from '../data/types'

/**
 * Tunables for the rule-based logFC propagation engine.
 *
 * The engine is intentionally simple: a BFS over the cut graph that decays the
 * signal at each hop and flips sign through inhibitory edges. It is not a real
 * dynamical system — the goal is a deterministic, legible cascade for a
 * puzzle, not a biologically calibrated simulation.
 */
export interface PropagationOptions {
  /** Multiplicative decay applied at every hop. Defaults to 0.6. */
  decayPerHop?: number
  /**
   * Hard cut-off: paths whose running |delta| drops below this value stop
   * propagating and do not accumulate into the visited gene. Defaults to 0.2.
   */
  threshold?: number
  /**
   * Bounds the BFS depth so cycles can't infinite-loop. Defaults to 5.
   *
   * Counts edges traversed; a value of N lets the signal reach genes up to N
   * hops downstream of the cut's target.
   */
  maxHops?: number
}

/**
 * Simulate a "what if we cut this edge" perturbation across the pathway.
 *
 * Behaviour spec:
 *
 * - Build a directed adjacency map over the remaining edges (the cut edge is
 *   removed before propagation begins).
 * - The cut's target receives a direct kick:
 *     * activating cut → target loses upstream activator → −1.5 × weight
 *     * inhibitory cut → target loses upstream inhibitor → +1.5 × weight
 * - BFS from the target. Each hop multiplies the running delta by
 *   `decayPerHop` and flips its sign through inhibitory edges. Stops along a
 *   path when |delta| < threshold or when hops are exhausted.
 * - Convergent paths sum into the same gene.
 * - All genes in `pathway.genes` are present in the returned map (defaulting
 *   to 0) so the UI never has to defensively guard for undefined entries.
 *
 * Pure / deterministic. Throws if `cutEdgeId` is not in the pathway.
 */
export function propagate(
  pathway: PathwayGraph,
  cutEdgeId: string,
  opts: PropagationOptions = {},
): Map<string, number> {
  const { decayPerHop = 0.6, threshold = 0.2, maxHops = 5 } = opts
  const cut = pathway.edges.find((e) => e.id === cutEdgeId)
  if (!cut) throw new Error(`Edge ${cutEdgeId} not in pathway`)

  const adj = new Map<string, Edge[]>()
  for (const e of pathway.edges) {
    if (e.id === cutEdgeId) continue
    const list = adj.get(e.regulator) ?? []
    list.push(e)
    adj.set(e.regulator, list)
  }

  const deltas = new Map<string, number>()
  for (const g of pathway.genes) deltas.set(g.id, 0)

  const initial = cut.kind === 'activating' ? -1.5 * cut.weight : 1.5 * cut.weight
  const queue: Array<{ gene: string; delta: number; hops: number }> = [
    { gene: cut.target, delta: initial, hops: maxHops },
  ]
  while (queue.length) {
    const { gene, delta, hops } = queue.shift()!
    if (Math.abs(delta) < threshold) continue
    deltas.set(gene, (deltas.get(gene) ?? 0) + delta)
    if (hops <= 0) continue
    for (const e of adj.get(gene) ?? []) {
      const sign = e.kind === 'inhibitory' ? -1 : 1
      queue.push({ gene: e.target, delta: sign * delta * decayPerHop, hops: hops - 1 })
    }
  }
  return deltas
}
