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

// Parser robustness: plausible edits to a deck file must not silently drop or shift cards.
import { parseTableRow, isSeparatorRow } from '../scripts/parsers/table-parser.js'

function captureWarnings(fn) {
  const warnings = []
  const orig = console.warn
  console.warn = (...args) => warnings.push(args.join(' '))
  try { return { result: fn(), warnings } } finally { console.warn = orig }
}

const FIXTURE = `## 🌀 Body Plan (3 cards)

| # | Trait | MYA | Era | Clade | Prereq | Enables |
|---|-------|-----|-----|-------|--------|---------|
| B01 | Prokaryotic Cell | 3500 | ARC | 🦠 | - | Metabolism |
B02 | Eukaryotic Cell | 2100 | PRO | 🦠 | Prokaryote | Organelles
| B03 | Multicellularity | 1000 | PRO | 🦠 | Eukaryote | Tissues |
`

test('rows without a leading pipe are kept; tables need a separator row', () => {
  const tables = extractTablesFromMarkdown(FIXTURE)
  assert.equal(tables.length, 1)
  assert.equal(tables[0].rows.length, 3)
  assert.deepEqual(tables[0].rows.map((r) => r.number), ['B01', 'B02', 'B03'])
  assert.ok(isSeparatorRow('|---|:---:|--|'))
  assert.ok(!isSeparatorRow('| B01 | Cell |'))
  assert.deepEqual(parseTableRow('a \\| b | c'), ['a | b', 'c'])
  // Two pipe-ish lines without a separator are prose, not a table.
  assert.equal(extractTablesFromMarkdown('| not | a table |\n| just | text |\n').length, 0)
})

test('a row with the wrong number of cells warns and names the row', () => {
  const broken = FIXTURE.replace('| B03 | Multicellularity | 1000 | PRO | 🦠 | Eukaryote | Tissues |', '| B03 | Multi | cellularity | 1000 | PRO | 🦠 | Eukaryote | Tissues |')
  const { result, warnings } = captureWarnings(() => extractTablesFromMarkdown(broken))
  assert.equal(result[0].rows.length, 3)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /row 3 has 8 cells, expected 7/)
})

test('a blank line inside a table warns about the orphaned rows', () => {
  const split = FIXTURE.replace('| B03', '\n| B03')
  const { result, warnings } = captureWarnings(() => extractTablesFromMarkdown(split))
  assert.equal(result[0].rows.length, 2)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /outside any table/)
})

test('header variants "Card #" and "Trait Name" still yield numbered cards', () => {
  const variant = FIXTURE.replace('| # | Trait |', '| Card # | Trait Name |')
  const cards = extractCardsFromMarkdown(variant, 'cambrian')
  assert.deepEqual(cards.map((c) => c.id), ['B01', 'B02', 'B03'])
  assert.equal(cards[1].trait, 'Eukaryotic Cell')
})

test('unknown era codes, unknown suits and duplicate numbers warn at build time', () => {
  const bad = FIXTURE.replace('B02 | Eukaryotic Cell | 2100 | PRO |', 'B01 | Eukaryotic Cell | 2100 | XXX |').replace('Body Plan', 'Mystery Suit')
  const { result, warnings } = captureWarnings(() => extractCardsFromMarkdown(bad, 'cambrian'))
  assert.equal(result.length, 3)
  assert.ok(warnings.some((w) => /unknown era code "XXX"/.test(w)), warnings.join('\n'))
  assert.ok(warnings.some((w) => /unknown suit "Mystery Suit"/.test(w)), warnings.join('\n'))
  assert.ok(warnings.some((w) => /duplicate card number B01/.test(w)), warnings.join('\n'))
})

test('genetics cards keep the printed frequency text; special cards have no duplicated flavour', async () => {
  const md = await readFile(new URL('../human_genetics_deck.md', import.meta.url), 'utf-8')
  const cards = extractCardsFromMarkdown(md, 'human')
  const male = cards.find((c) => /♂/.test(c.globalPercentText))
  assert.ok(male, 'expected a sex-qualified frequency in the deck')
  assert.equal(typeof male.globalPercent, 'number')
  const html = await generateCardHtml(male)
  assert.ok(html.includes(male.globalPercentText), 'card prints the qualified frequency')
  const special = cards.find((c) => c.type === 'special')
  assert.ok(special)
  assert.equal(special.flavour, '')
  const shtml = await generateCardHtml(special)
  assert.ok(!shtml.includes('card__flavour'))
  assert.ok(shtml.includes(special.effect))
})

test('footer and era badge text colours contrast with their backgrounds', async () => {
  const { contrastText } = await import('../scripts/utils/color-utils.js')
  assert.equal(contrastText('#F5F5DC'), '#1a1a1a') // bone (Evo Structural)
  assert.equal(contrastText('#FFD700'), '#1a1a1a') // gold (Special)
  assert.equal(contrastText('#1A237E'), '#ffffff') // indigo (Body Plan)
  const md = await readFile(new URL('../universal_evo_deck_1.md', import.meta.url), 'utf-8')
  const structural = extractCardsFromMarkdown(md, 'evo').find((c) => c.suit === 'Structural')
  const html = await generateCardHtml(structural)
  assert.ok(/card__footer" style="background: #F5F5DC; color: #1a1a1a"/.test(html), html.match(/card__footer[^>]*/)[0])
})

// Content contract: every temporal card's MYA falls inside the era it is labelled with.
for (const deck of [{ file: 'cambrian_prehistory_deck.md', type: 'cambrian' }, { file: 'universal_evo_deck_1.md', type: 'evo' }]) {
  test(`${deck.file}: every card's MYA is inside its era code range`, async () => {
    const md = await readFile(new URL(`../${deck.file}`, import.meta.url), 'utf-8')
    const eraTable = extractTablesFromMarkdown(md).find((t) => t.rows[0]?.code && t.rows[0]?.mya_range)
    assert.ok(eraTable, 'era code table present')
    const ranges = {}
    for (const r of eraTable.rows) {
      const m = r.mya_range.match(/^(>?)([\d.]+)(?:-([\d.]+))?$/)
      assert.ok(m, `unreadable range ${r.mya_range}`)
      ranges[r.code] = m[1] ? [Infinity, parseFloat(m[2])] : [parseFloat(m[2]), parseFloat(m[3] ?? m[2])]
    }
    const offenders = []
    for (const c of extractCardsFromMarkdown(md, deck.type)) {
      if (c.type !== 'temporal' || typeof c.mya !== 'number') continue
      const [hi, lo] = ranges[c.era] ?? []
      if (hi === undefined) { offenders.push(`${c.id} ${c.trait}: era ${c.era} not in table`); continue }
      if (c.mya > hi || c.mya < lo) offenders.push(`${c.id} ${c.trait}: ${c.mya} MYA is not ${c.era} (${lo}-${hi})`)
    }
    assert.deepEqual(offenders, [])
  })
}

// Browser-QA regressions: placeholders, emoji presentation, rulebook tables, sheet navigation.
test('genetics cards print no "| -" rsID and no "Encoded by Unknown/Multiple" flavour', async () => {
  const md = await readFile(new URL('../human_genetics_deck.md', import.meta.url), 'utf-8')
  const cards = extractCardsFromMarkdown(md, 'human')
  const hla = cards.find((c) => c.gene === 'HLA-B27')
  assert.ok(hla, 'expected the HLA-B27 card (rsID "-")')
  assert.equal(hla.rsid, '')
  for (const card of cards) {
    const html = await generateCardHtml(card)
    assert.ok(!/Gene:[^<]*\|\s*-\s*</.test(html), `${card.trait} prints "| -"`)
    assert.ok(!/Encoded by (Unknown|Multiple)/.test(html), `${card.trait} prints "Encoded by ${card.gene}"`)
  }
  assert.ok(cards.some((c) => /^Encoded by \w/.test(c.flavour)), 'real genes keep their flavour line')
})

test('text-presentation suit icons carry U+FE0F so they render as colour emoji', async () => {
  const { CAMBRIAN_COLORS, HUMAN_COLORS, EVO_COLORS, emojiPresentation } = await import('../scripts/utils/color-utils.js')
  for (const map of [CAMBRIAN_COLORS, HUMAN_COLORS, EVO_COLORS]) {
    for (const [suit, { icon }] of Object.entries(map)) {
      const base = icon.replace(/️/g, '')
      if (!/\p{Emoji_Presentation}/u.test(base)) assert.ok(icon.endsWith('️'), `${suit} icon ${icon} lacks U+FE0F`)
    }
  }
  assert.equal(emojiPresentation('🛡 x 👁️ y 🍽'), '🛡️ x 👁️ y 🍽️')
})

test('rulebook tables are wrapped in a scroll box', async () => {
  const { wrapTables } = await import('../scripts/generators/rulebook-html.js')
  assert.equal(wrapTables('<p>a</p><table>\n<tr></tr></table>'), '<p>a</p><div class="table-scroll"><table>\n<tr></tr></table></div>')
})

test('print sheets carry a screen-only header outside .sheet: deck, print index, "Sheet N of M"', async () => {
  const { generatePrintSheet } = await import('../scripts/generators/sheet-html.js')
  const md = await readFile(new URL('../cambrian_prehistory_deck.md', import.meta.url), 'utf-8')
  const cards = extractCardsFromMarkdown(md, 'cambrian').slice(0, 9)
  const html = await generatePrintSheet(cards, 2, 'Cambrian Prehistory Deck', 9)
  const nav = html.match(/<nav class="sheet-nav no-print"[\s\S]*?<\/nav>/)
  assert.ok(nav, 'sheet-nav.no-print present')
  assert.ok(nav[0].includes('href="../index.html"') && nav[0].includes('href="print-index.html"'))
  assert.ok(nav[0].includes('Sheet 2 of 9'))
  assert.ok(html.indexOf('</nav>') < html.indexOf('<div class="sheet"'), 'header precedes the sheet, not inside it')
  assert.ok(html.includes('<link rel="icon" href="data:,">'))
})

test('no two self-hosted font files are identical', async () => {
  const { createHash } = await import('crypto')
  const dir = new URL('../styles/fonts/', import.meta.url)
  const seen = new Map()
  for (const f of await readdir(dir)) {
    const hash = createHash('sha256').update(await readFile(new URL(f, dir))).digest('hex')
    assert.ok(!seen.has(hash), `${f} duplicates ${seen.get(hash)}`)
    seen.set(hash, f)
  }
})
