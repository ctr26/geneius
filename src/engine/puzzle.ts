import type { PathwayGraph } from '../data/types'
import { knockout, readingMatches, type Link, type Profile } from './expression'
import { hashSeed, mulberry32, shuffled } from './rng'

export interface Pair {
  regulator: string
  target: string
}

export interface Puzzle {
  pathway: PathwayGraph
  /** Display order, shuffled because the data lists genes in cascade order. */
  geneOrder: string[]
  /** The player's map. */
  links: Link[]
  /** Genes knocked out so far, in order. */
  knockouts: string[]
  /** What each knockout did to every gene. */
  readings: Record<string, Profile>
  /** Links given as hints. They are right, so they stay on the map. */
  hints: Link[]
  /** Pairs the player has crossed out: "this gene does not act on that one". */
  ruledOut: Pair[]
  /** Deductions the player asked to be shown. */
  hintsUsed: number
  wrongChecks: number
}

export function generatePuzzle(pathway: PathwayGraph): Puzzle {
  const ids = pathway.genes.map((g) => g.id)
  return {
    pathway,
    geneOrder: shuffled(ids, mulberry32(hashSeed(`${pathway.id}:order`))),
    links: [],
    knockouts: [],
    readings: {},
    hints: [],
    ruledOut: [],
    hintsUsed: 0,
    wrongChecks: 0,
  }
}

export function linkCount(puzzle: Puzzle): number {
  return puzzle.pathway.edges.length
}

export function samePair(a: Pair, b: Pair): boolean {
  return a.regulator === b.regulator && a.target === b.target
}

export function sameLink(a: Link, b: Link): boolean {
  return samePair(a, b) && a.kind === b.kind
}

export function isHint(puzzle: Puzzle, link: Pair): boolean {
  return puzzle.hints.some((h) => samePair(h, link))
}

/** Draw a link. Replaces a link of the other kind between the same two genes. */
export function addLink(puzzle: Puzzle, link: Link): Puzzle {
  if (link.regulator === link.target) throw new Error('A gene cannot link to itself here')
  if (isHint(puzzle, link)) return puzzle
  const { regulator, target, kind } = link
  return {
    ...puzzle,
    links: [...puzzle.links.filter((l) => !samePair(l, link)), { regulator, target, kind }],
    ruledOut: puzzle.ruledOut.filter((p) => !samePair(p, link)),
  }
}

export function isRuledOut(puzzle: Puzzle, pair: Pair): boolean {
  return puzzle.ruledOut.some((p) => samePair(p, pair))
}

/** Cross a pair out. A link the player drew there goes; a hinted link stays. */
export function ruleOut(puzzle: Puzzle, pair: Pair): Puzzle {
  if (pair.regulator === pair.target || isHint(puzzle, pair) || isRuledOut(puzzle, pair)) {
    return puzzle
  }
  return {
    ...puzzle,
    links: puzzle.links.filter((l) => !samePair(l, pair)),
    ruledOut: [...puzzle.ruledOut, { regulator: pair.regulator, target: pair.target }],
  }
}

/** Leave a pair blank again: no link and no cross. */
export function clearPair(puzzle: Puzzle, pair: Pair): Puzzle {
  return {
    ...removeLink(puzzle, pair),
    ruledOut: puzzle.ruledOut.filter((p) => !samePair(p, pair)),
  }
}

export function removeLink(puzzle: Puzzle, link: Pair): Puzzle {
  if (isHint(puzzle, link)) return puzzle
  return { ...puzzle, links: puzzle.links.filter((l) => !samePair(l, link)) }
}

/** Run one CRISPR experiment. Repeating a knockout changes nothing. */
export function runKnockout(puzzle: Puzzle, geneId: string): Puzzle {
  if (puzzle.knockouts.includes(geneId)) return puzzle
  const profile = knockout(puzzle.geneOrder, puzzle.pathway.edges, geneId)
  if (!profile) throw new Error(`Pathway ${puzzle.pathway.id} has no steady state`)
  return {
    ...puzzle,
    knockouts: [...puzzle.knockouts, geneId],
    readings: { ...puzzle.readings, [geneId]: profile },
  }
}

/** Put a link that has been proved on the map for good. Costs one experiment. */
export function giveLink(puzzle: Puzzle, link: Link): Puzzle {
  if (isHint(puzzle, link)) return puzzle
  const next = addLink(puzzle, link)
  return {
    ...next,
    hints: [...next.hints, next.links[next.links.length - 1]!],
    hintsUsed: next.hintsUsed + 1,
  }
}

/** Cross out pairs that have been proved empty. Costs one experiment. */
export function giveRuleOuts(puzzle: Puzzle, pairs: Pair[]): Puzzle {
  return { ...pairs.reduce(ruleOut, puzzle), hintsUsed: puzzle.hintsUsed + 1 }
}

/** How many of the player's links are in the real pathway. */
export function correctLinks(puzzle: Puzzle): number {
  return puzzle.links.filter((l) => puzzle.pathway.edges.some((e) => sameLink(l, e))).length
}

export function isSolved(puzzle: Puzzle): boolean {
  return puzzle.links.length === linkCount(puzzle) && correctLinks(puzzle) === linkCount(puzzle)
}

export interface Fit {
  /** What the player's map predicts for each knockout; null if it never settles. */
  predicted: Record<string, Profile | null>
  matched: number
  total: number
}

/** Compare the player's map with the data they have already collected. */
export function fitToData(puzzle: Puzzle): Fit {
  const predicted: Fit['predicted'] = {}
  let matched = 0
  let total = 0
  for (const ko of puzzle.knockouts) {
    const mine = (predicted[ko] = knockout(puzzle.geneOrder, puzzle.links, ko))
    for (const gene of puzzle.geneOrder) {
      if (gene === ko) continue
      total++
      if (mine && readingMatches(mine[gene]!, puzzle.readings[ko]![gene]!)) matched++
    }
  }
  return { predicted, matched, total }
}

/** Knockouts, hints and wrong checks all cost the same. */
export function spent(puzzle: Puzzle): number {
  return puzzle.knockouts.length + puzzle.hintsUsed + puzzle.wrongChecks
}

/** Experiments allowed for three stars. Imported pathways have no tuned value. */
export function parFor(pathway: PathwayGraph): number {
  return pathway.par ?? Math.ceil(pathway.genes.length / 2)
}

export function starsFor(puzzle: Puzzle): 1 | 2 | 3 {
  const over = spent(puzzle) - parFor(puzzle.pathway)
  if (over <= 0) return 3
  return over <= 2 ? 2 : 1
}
