import { describe, expect, it } from 'vitest'
import type { PathwayGraph } from '../data/types'
import {
  addLink,
  correctLinks,
  fitToData,
  generatePuzzle,
  giveLink,
  giveRuleOuts,
  isRuledOut,
  ruleOut,
  isSolved,
  removeLink,
  runKnockout,
  spent,
  starsFor,
} from './puzzle'

const edge = { confidence: 1, evidence: [], weight: 1 }
const pathway: PathwayGraph = {
  id: 'tiny', name: 'Tiny', description: '', source: 'hand-curated', difficulty: 1, par: 1,
  genes: ['A', 'B', 'C'].map((id) => ({ id, symbol: id, label: id })),
  edges: [
    { ...edge, id: 'e1', regulator: 'A', target: 'B', kind: 'activating' },
    { ...edge, id: 'e2', regulator: 'B', target: 'C', kind: 'inhibitory' },
  ],
}
const ab = { regulator: 'A', target: 'B', kind: 'activating' } as const
const bc = { regulator: 'B', target: 'C', kind: 'inhibitory' } as const

describe('puzzle', () => {
  it('starts with no links and no data, in a repeatable order', () => {
    const p = generatePuzzle(pathway)
    expect(p.links).toEqual([])
    expect(p.knockouts).toEqual([])
    expect([...p.geneOrder].sort()).toEqual(['A', 'B', 'C'])
    expect(generatePuzzle(pathway).geneOrder).toEqual(p.geneOrder)
  })

  it('keeps one link per direction: a second replaces the first', () => {
    const p = addLink(addLink(generatePuzzle(pathway), ab), { ...ab, kind: 'inhibitory' })
    expect(p.links).toEqual([{ ...ab, kind: 'inhibitory' }])
    expect(addLink(p, { regulator: 'B', target: 'A', kind: 'activating' }).links).toHaveLength(2)
    expect(removeLink(p, ab).links).toEqual([])
  })

  it('rejects a self link', () => {
    expect(() => addLink(generatePuzzle(pathway), { ...ab, target: 'A' })).toThrow()
  })

  it('is solved only by the exact links', () => {
    const p = addLink(generatePuzzle(pathway), ab)
    expect(isSolved(p)).toBe(false)
    const wrong = addLink(p, { ...bc, kind: 'activating' })
    expect(isSolved(wrong)).toBe(false)
    expect(correctLinks(wrong)).toBe(1)
    const right = addLink(p, bc)
    expect(isSolved(right)).toBe(true)
    expect(isSolved(addLink(right, { regulator: 'A', target: 'C', kind: 'activating' }))).toBe(false)
  })

  it('records a knockout once', () => {
    const p = runKnockout(runKnockout(generatePuzzle(pathway), 'A'), 'A')
    expect(p.knockouts).toEqual(['A'])
    expect(p.readings).toEqual({ A: { A: -4, B: -2, C: 1 } })
  })

  it('scores the map against the data, ignoring the knocked-out gene', () => {
    const p = runKnockout(generatePuzzle(pathway), 'A')
    expect(fitToData(p)).toMatchObject({ matched: 0, total: 2 })
    expect(fitToData(addLink(p, ab))).toMatchObject({ matched: 1, total: 2 })
    expect(fitToData(addLink(addLink(p, ab), bc))).toMatchObject({ matched: 2, total: 2 })
  })

  it('a given link replaces one of the wrong kind and cannot be lost', () => {
    const p = giveLink(addLink(generatePuzzle(pathway), { ...ab, kind: 'inhibitory' }), ab)
    expect(p.links).toEqual([ab])
    expect(p.hints).toEqual([ab])
    expect(p.hintsUsed).toBe(1)
    // Given links are right, so they cannot be lost and paid for twice.
    expect(removeLink(p, ab)).toBe(p)
    expect(addLink(p, { ...ab, kind: 'inhibitory' })).toBe(p)
    expect(ruleOut(p, ab)).toBe(p)
    expect(giveLink(p, ab)).toBe(p)
  })

  it('a cross and a link cannot share a square', () => {
    const ba = { regulator: 'B', target: 'A' }
    const crossed = ruleOut(addLink(generatePuzzle(pathway), { ...ba, kind: 'activating' }), ba)
    expect(crossed.links).toEqual([])
    expect(isRuledOut(crossed, ba)).toBe(true)
    const linked = addLink(crossed, { ...ba, kind: 'inhibitory' })
    expect(isRuledOut(linked, ba)).toBe(false)
    expect(giveRuleOuts(linked, [ba]).hintsUsed).toBe(1)
  })

  it('takes stars off for knockouts, hints and wrong checks alike', () => {
    const p = runKnockout(generatePuzzle(pathway), 'A')
    expect(starsFor(p)).toBe(3)
    const more = { ...p, hintsUsed: 1, wrongChecks: 1 }
    expect(spent(more)).toBe(3)
    expect(starsFor(more)).toBe(2)
    expect(starsFor({ ...more, wrongChecks: 2 })).toBe(1)
  })
})
