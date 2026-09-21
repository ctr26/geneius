// Parser + generator regression tests. Run with `npm test` (node:test, no deps).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'fs/promises'
import { extractCardsFromMarkdown } from '../scripts/parsers/card-extractor.js'
import { extractTablesFromMarkdown, findCardTables } from '../scripts/parsers/table-parser.js'
import { generateCardHtml } from '../scripts/generators/card-html.js'

const DECKS = [
  { file: 'cambrian_prehistory_deck.md', type: 'cambrian', expected: 80 },
  { file: 'human_genetics_deck.md', type: 'human', expected: 96 },
  { file: 'universal_evo_deck_1.md', type: 'evo', expected: 80 },
]

for (const deck of DECKS) {
  test(`${deck.file} yields ${deck.expected} cards with no empty fields`, async () => {
    const md = await readFile(new URL(`../${deck.file}`, import.meta.url), 'utf-8')
    const cards = extractCardsFromMarkdown(md, deck.type)
    assert.equal(cards.length, deck.expected)
    const ids = new Set()
    for (const card of cards) {
      assert.ok(card.trait, `card without trait name: ${JSON.stringify(card)}`)
      assert.ok(card.suit, `card ${card.trait} has no suit`)
      assert.ok(card.id, `card ${card.trait} has no id`)
      assert.ok(!ids.has(`${card.suit}/${card.id}`), `duplicate id ${card.id} in ${card.suit}`)
      ids.add(`${card.suit}/${card.id}`)
      for (const [k, v] of Object.entries(card)) {
        assert.notEqual(v, undefined, `card ${card.trait}: field ${k} is undefined`)
        if (typeof v === 'number') assert.ok(!Number.isNaN(v), `card ${card.trait}: field ${k} is NaN`)
      }
    }
  })

  test(`${deck.file}: every table row becomes a card`, async () => {
    const md = await readFile(new URL(`../${deck.file}`, import.meta.url), 'utf-8')
    const rows = findCardTables(extractTablesFromMarkdown(md)).reduce((n, t) => n + t.rows.length, 0)
    const cards = extractCardsFromMarkdown(md, deck.type)
    assert.equal(cards.length, rows)
  })

  test(`${deck.file}: rendered card HTML has no undefined/NaN`, async () => {
    const md = await readFile(new URL(`../${deck.file}`, import.meta.url), 'utf-8')
    const cards = extractCardsFromMarkdown(md, deck.type)
    for (const card of cards) {
      const html = await generateCardHtml(card)
      assert.ok(!/undefined|NaN|\[object Object\]/.test(html), `${card.trait} renders undefined/NaN`)
    }
  })
}
