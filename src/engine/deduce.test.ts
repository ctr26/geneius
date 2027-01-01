import { describe, expect, it } from 'vitest'
import raw from '../../public/data/pathways.json'
import { PathwayCollectionSchema } from '../data/types'
import { nextDeduction } from './deduce'
import { formatChange } from './expression'
import { analyse } from './identify'
import {
  addLink,
  generatePuzzle,
  giveLink,
  giveRuleOuts,
  isSolved,
  linkCount,
  runKnockout,
  sameLink,
  samePair,
  type Puzzle,
} from './puzzle'

const pathways = PathwayCollectionSchema.parse(raw).pathways
const step = (p: Puzzle) =>
  nextDeduction(p, analyse(p.geneOrder, p.readings, linkCount(p)), (id) => id)

describe('formatChange', () => {
  it('writes halvings as fractions and anything else to two decimals', () => {
    expect([0, -4, -2, 1, 0.5, -0.25, 1.5, -0.13, -0.06, 0.8].map(formatChange)).toEqual([
      '0', '−4', '−2', '+1', '+½', '−¼', '+1½', '−⅛', '−1/16', '+0.80',
    ])
  })
})

// The promise of the redesign: each level can be reasoned out one sound step at a time.
describe.each(pathways.map((p) => [p.id, p] as const))('%s', (_, pathway) => {
  it('is solved by following the steps, and no step is ever wrong', () => {
    let p = generatePuzzle(pathway)
    for (let guard = 0; guard < 400; guard++) {
      const d = step(p)
      if (d.type === 'done') break
      if (d.type === 'experiment') {
        p = runKnockout(p, d.gene ?? p.geneOrder[0]!)
      } else if (d.type === 'link') {
        expect(pathway.edges.some((e) => sameLink(e, d.link))).toBe(true)
        p = giveLink(p, d.link)
      } else if (d.type === 'ruleOut') {
        expect(d.pairs.length).toBeGreaterThan(0)
        for (const pair of d.pairs) expect(pathway.edges.some((e) => samePair(e, pair))).toBe(false)
        p = giveRuleOuts(p, d.pairs)
      } else {
        throw new Error('The steps never draw a wrong link themselves')
      }
    }
    expect(isSolved(p)).toBe(true)
    // The advice on what to knock out next never needs every gene.
    expect(p.knockouts.length).toBeLessThan(pathway.genes.length)
  })

  it('says why a wrong link is wrong', () => {
    const first = pathway.edges[0]!
    let p = runKnockout(generatePuzzle(pathway), first.regulator)
    p = addLink(p, { ...first, kind: first.kind === 'activating' ? 'inhibitory' : 'activating' })
    const d = step(p)
    expect(d.type).toBe('wrong')
    expect(d.reason).toMatch(/cannot be right/)
  })
})
