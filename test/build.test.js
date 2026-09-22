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

// Offline guarantee: nothing in the stylesheets or generated pages may reach the network.
// Fonts are vendored under styles/fonts and every url() in styles/ must resolve on disk.
import { readdir, stat } from 'fs/promises'

test('stylesheets reference only self-hosted fonts and no remote URLs', async () => {
  const stylesDir = new URL('../styles/', import.meta.url)
  for (const file of (await readdir(stylesDir)).filter((f) => f.endsWith('.css'))) {
    const css = await readFile(new URL(file, stylesDir), 'utf-8')
    assert.ok(!/https?:\/\//.test(css), `${file} references a remote URL`)
    for (const [, ref] of css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
      if (ref.startsWith('data:')) continue
      await stat(new URL(ref, stylesDir)).catch(() => assert.fail(`${file}: url(${ref}) does not exist`))
    }
  }
  const fontsCss = await readFile(new URL('fonts.css', stylesDir), 'utf-8')
  for (const family of ['Josefin Sans', 'Crimson Pro', 'IBM Plex Mono']) {
    assert.ok(fontsCss.includes(`font-family: '${family}'`), `fonts.css lacks ${family}`)
  }
})

test('generated pages do not link to Google Fonts or any remote stylesheet', async () => {
  const { generateCardHtml } = await import('../scripts/generators/card-html.js')
  const md = await readFile(new URL('../cambrian_prehistory_deck.md', import.meta.url), 'utf-8')
  const [card] = extractCardsFromMarkdown(md, 'cambrian')
  const html = await generateCardHtml(card)
  assert.ok(!/fonts\.googleapis|fonts\.gstatic|https?:\/\/[^"']+\.css/.test(html))
  const build = await readFile(new URL('../scripts/build.js', import.meta.url), 'utf-8')
  assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(build), 'build.js still links Google Fonts')
})
