import type { EdgeKind } from '../data/types'
import { formatChange, readingMatches, LINK_STRENGTH, type Link } from './expression'
import type { Analysis } from './identify'
import { isRuledOut, sameLink, type Pair, type Puzzle } from './puzzle'

/**
 * One step of reasoning the player could take from the data they have.
 *
 * Every step is checked against `Analysis`, which knows exactly which links the
 * readings allow, so a step is never a guess. The wording names the rule a
 * person would use wherever one of the simple rules applies.
 */
export type Deduction =
  /** A link on the player's map that no fitting map has. `crossOut`: neither kind of link fits there. */
  | { type: 'wrong'; link: Link; crossOut: boolean; reason: string }
  /** A link every fitting map has. */
  | { type: 'link'; link: Link; reason: string }
  /** Pairs no fitting map links. */
  | { type: 'ruleOut'; pairs: Pair[]; reason: string }
  /** Nothing more can be proved: a knockout worth running. `gene` is null before the first one. */
  | { type: 'experiment'; gene: string | null; reason: string }
  /** The map already holds everything, and only what, the data proves. */
  | { type: 'done'; reason: string }

const KINDS: EdgeKind[] = ['activating', 'inhibitory']
const verb = (kind: EdgeKind) => (kind === 'activating' ? 'activates' : 'inhibits')

export function nextDeduction(
  puzzle: Puzzle,
  analysis: Analysis,
  symbol: (geneId: string) => string,
): Deduction {
  const { geneOrder, knockouts, readings, links } = puzzle
  if (knockouts.length === 0) {
    return {
      type: 'experiment',
      gene: null,
      reason: 'There is nothing to reason from yet. Knock a gene out and see what moves.',
    }
  }
  const name = (l: Link) => `${symbol(l.regulator)} ${verb(l.kind)} ${symbol(l.target)}`
  const ko = (id: string) => `the ${symbol(id)} knockout`
  const pairs: Pair[] = geneOrder.flatMap((regulator) =>
    geneOrder.filter((target) => target !== regulator).map((target) => ({ regulator, target })),
  )
  const possible = (p: Pair) => KINDS.some((kind) => analysis.verdict({ ...p, kind }) !== 'impossible')
  /** A knockout, other than the target's own, in which the regulator moved. */
  const runsWhere = (p: Pair, test: (r: number, t: number) => boolean) =>
    knockouts.find(
      (k) => k !== p.target && readings[k]![p.regulator] !== 0 && test(readings[k]![p.regulator]!, readings[k]![p.target]!),
    )

  // 1. A link the player drew that the data contradicts.
  for (const l of links) {
    if (analysis.verdict(l) !== 'impossible') continue
    const silent = runsWhere(l, (_, t) => t === 0)
    const other: Link = { ...l, kind: l.kind === 'activating' ? 'inhibitory' : 'activating' }
    let why: string
    if (silent) {
      why =
        silent === l.regulator
          ? `Knocking out ${symbol(l.regulator)} left ${symbol(l.target)} unchanged, so ${symbol(l.regulator)} is not upstream of it.`
          : `In ${ko(silent)} ${symbol(l.regulator)} moved (${formatChange(readings[silent]![l.regulator]!)}) but ${symbol(l.target)} did not. If the link were real, ${symbol(l.target)} would have moved too.`
    } else if (analysis.verdict(other) === 'certain') {
      why = `The two genes are linked, but the direction of the change says ${name(other)}.`
    } else {
      why = `No set of links that fits every reading has ${symbol(l.regulator)} acting on ${symbol(l.target)}.`
    }
    return {
      type: 'wrong',
      link: l,
      crossOut: !possible(l),
      reason: `Your link “${name(l)}” cannot be right. ${why}`,
    }
  }

  // 2. A proved link the player has not drawn.
  const allProved = pairs
    .flatMap((p) => KINDS.map((kind): Link => ({ ...p, kind })))
    .filter((l) => analysis.verdict(l) === 'certain')
  const proved = allProved.filter((l) => !links.some((mine) => sameLink(mine, l)))
  const round = (x: number) => Math.round(x * 100) / 100
  const explained = proved.map((l) => {
    const flip = l.kind === 'activating' ? 1 : -1
    // Knockouts where the target moved half as far as the regulator, clear of rounding.
    const fits = knockouts.filter((k) => {
      const r = readings[k]![l.regulator]!
      const t = readings[k]![l.target]!
      return k !== l.target && Math.abs(t) >= 0.1 && readingMatches(r * LINK_STRENGTH * flip, t)
    })
    // In which of them could no other gene have passed on the same change?
    const alone = (k: string) =>
      geneOrder.every(
        (g) =>
          g === l.regulator ||
          g === l.target ||
          !readingMatches(Math.abs(readings[k]![g]!) * LINK_STRENGTH, Math.abs(readings[k]![l.target]!)),
      )
    const half =
      fits.find((k) => k === l.regulator && alone(k)) ?? fits.find(alone) ?? fits.find((k) => k === l.regulator) ?? fits[0]
    if (!half) {
      // Several regulators: take away what the others pass on and see what is left.
      const others = allProved.filter((o) => o.target === l.target && o.regulator !== l.regulator)
      const passed = (k: string) =>
        others.reduce(
          (sum, o) => sum + readings[k]![o.regulator]! * LINK_STRENGTH * (o.kind === 'activating' ? 1 : -1),
          0,
        )
      const shared = knockouts.find((k) => {
        const r = readings[k]![l.regulator]!
        const rest = readings[k]![l.target]! - passed(k)
        return (
          k !== l.target && r !== 0 && passed(k) !== 0 && Math.abs(rest - r * LINK_STRENGTH * flip) < 0.011
        )
      })
      if (!shared) return { l, rank: 3, why: `Every map that fits your readings has this link.` }
      const rest = readings[shared]![l.target]! - passed(shared)
      return {
        l,
        rank: 2,
        why: `In ${ko(shared)} ${symbol(l.target)} changed by ${formatChange(readings[shared]![l.target]!)}. ${list(others.map((o) => symbol(o.regulator)))} ${others.length === 1 ? 'accounts' : 'account'} for ${formatChange(round(passed(shared)))} of that. The ${formatChange(round(rest))} left over is half of ${symbol(l.regulator)}’s ${formatChange(readings[shared]![l.regulator]!)}, ${l.kind === 'activating' ? 'the same way' : 'the opposite way'}.`,
      }
    }
    const r = formatChange(readings[half]![l.regulator]!)
    const t = formatChange(readings[half]![l.target]!)
    const way = l.kind === 'activating' ? 'the same way' : 'the opposite way'
    return {
      l,
      rank: !alone(half) ? 2 : half === l.regulator ? 0 : 1,
      why: `In ${ko(half)} ${symbol(l.regulator)} changed by ${r} and ${symbol(l.target)} by ${t}: half as much, ${way}. That is what one ${l.kind} link passes on, and ${
        alone(half)
          ? 'no other gene moved by the right amount to account for it.'
          : 'although another gene moved by as much here, only this link fits all your experiments.'
      }`,
    }
  })
  explained.sort((a, b) => a.rank - b.rank)
  if (explained[0]) {
    const { l, why } = explained[0]
    return { type: 'link', link: l, reason: `${name(l)}. ${why}` }
  }

  if (links.length === puzzle.pathway.edges.length && allProved.length === links.length) {
    return { type: 'done', reason: 'Your map holds every link the data proves. Check it.' }
  }

  // 3. Pairs the data rules out, a whole row or column at a time.
  const open = pairs.filter((p) => !possible(p) && !isRuledOut(puzzle, p))
  for (const k of knockouts) {
    const row = open.filter((p) => p.regulator === k && readings[k]![p.target] === 0)
    if (row.length > 0) {
      return {
        type: 'ruleOut',
        pairs: row,
        reason: `Knocking out ${symbol(k)} left ${list(row.map((p) => symbol(p.target)))} unchanged, so ${symbol(k)} acts on ${row.length === 1 ? 'it' : 'none of them'}.`,
      }
    }
  }
  for (const k of knockouts) {
    for (const target of geneOrder) {
      if (target === k || readings[k]![target] !== 0) continue
      const column = open.filter((p) => p.target === target && readings[k]![p.regulator] !== 0)
      if (column.length > 0) {
        return {
          type: 'ruleOut',
          pairs: column,
          reason: `In ${ko(k)} ${symbol(target)} did not move although ${list(column.map((p) => symbol(p.regulator)))} did. A regulator that moves takes its target with it, so ${column.length === 1 ? 'it does not act' : 'none of them acts'} on ${symbol(target)}.`,
        }
      }
    }
  }
  if (open.length > 0) {
    const target = open[0]!.target
    const column = open.filter((p) => p.target === target)
    return {
      type: 'ruleOut',
      pairs: column,
      reason: `Every change in ${symbol(target)} is already accounted for. Adding ${list(column.map((p) => symbol(p.regulator)))} as ${column.length === 1 ? 'a regulator' : 'regulators'} would leave some reading unexplained.`,
    }
  }

  // 4. Nothing left to prove from this data.
  if (analysis.maps > 1) {
    const unsettled = (g: string) =>
      pairs.filter((p) => p.regulator === g && KINDS.some((kind) => analysis.verdict({ ...p, kind }) === 'possible')).length
    // A gene that no knockout has moved sits upstream of everything tried so far.
    const unmoved = (g: string) => knockouts.every((k) => readings[k]![g] === 0)
    const score = (g: string) => (unmoved(g) ? 1000 : 0) + unsettled(g)
    const gene = geneOrder
      .filter((g) => !knockouts.includes(g))
      .reduce<string | null>((best, g) => (best === null || score(g) > score(best) ? g : best), null)
    if (gene) {
      return {
        type: 'experiment',
        gene,
        reason: `Your readings prove nothing more. What ${symbol(gene)} acts on is still open, so knock it out next.`,
      }
    }
  }
  return { type: 'done', reason: 'Your map holds every link the data proves. Check it.' }
}

function list(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
