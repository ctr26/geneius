// Extract card objects from parsed tables

import { extractTablesFromMarkdown, findCardTables } from './table-parser.js'
import { getColorForSuit, getEraColor, contrastText } from '../utils/color-utils.js'

export function extractCardsFromMarkdown(markdown, deckType) {
  const tables = extractTablesFromMarkdown(markdown)
  const cardTables = findCardTables(tables)
  
  const cards = []
  const seen = new Map()
  for (const table of cardTables) {
    const suit = extractSuitFromTitle(table.title)
    for (const row of table.rows) {
      const card = buildCard(row, suit, deckType, table.title)
      if (!card) continue
      // Titles: a slash gets a break opportunity ("Torpor/<wbr>Hibernation"); a single
      // run of 13+ letters cannot wrap at all and is set smaller (.card__title--long).
      card.titleHtml = escapeHtml(card.trait).replace(/\//g, '/<wbr>')
      card.longTitle = /[^\s/]{13,}/.test(card.trait)
      if (!card.id) console.warn(`  Warning: card "${card.trait}" (${suit}) has no card number`)
      else if (seen.has(card.id)) console.warn(`  Warning: duplicate card number ${card.id}: "${seen.get(card.id)}" and "${card.trait}"`)
      seen.set(card.id, card.trait)
      cards.push(card)
    }
  }
  
  return cards
}

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Column aliases: the markdown contract uses `#` and `Trait`, but tolerate the obvious variants.
const cell = (row, ...keys) => { for (const k of keys) if (row[k] !== undefined && row[k] !== '') return row[k]; return '' }
const cardId = (row) => cell(row, 'number', 'card_number', 'id', 'no')
const cardTrait = (row) => cell(row, 'trait', 'trait_name', 'name', 'card')

function extractSuitFromTitle(title) {
  // Title format: "🌀 Body Plan (16 cards)" or "Body Plan"
  const match = title.match(/^[^\w]*\s*(.+?)\s*\(?\d*\s*cards?\)?$/i)
  if (match) return match[1].trim()
  
  // Try extracting just the text part
  return title.replace(/[^\w\s]/g, '').trim().split(/\s+/).slice(0, 2).join(' ')
}

function buildCard(row, suit, deckType, tableTitle) {
  // Handle special cards differently
  if (tableTitle.toLowerCase().includes('special')) {
    return buildSpecialCard(row, deckType)
  }

  // Standard card for Cambrian/Evo decks (MYA-based)
  if (deckType === 'cambrian' || deckType === 'evo') {
    return buildTemporalCard(row, suit, deckType)
  }

  // Human genetics deck (frequency-based)
  if (deckType === 'human') {
    return buildGeneticsCard(row, suit)
  }

  return null
}

function buildTemporalCard(row, suit, deckType) {
  const id = cardId(row)
  const trait = cardTrait(row)
  if (!trait) return null

  const mya = parseNumber(row['mya'], trait, 'MYA')
  const era = row['era'] || ''
  const clade = row['clade'] || ''
  const prereq = row['prereq'] || ''
  const enables = row['enables'] || ''

  const colors = getColorForSuit(deckType, suit)
  const eraColor = getEraColor(era)

  return {
    id,
    type: 'temporal',
    deckType,
    trait,
    suit,
    mya,
    era,
    eraColor,
    clade,
    prereq,
    enables,
    hasConnections: !!(prereq || enables),
    eraText: contrastText(eraColor),
    colors,
    flavour: generateFlavour(trait, mya)
  }
}

function buildGeneticsCard(row, suit) {
  const id = cardId(row)
  const trait = cardTrait(row)
  if (!trait) return null

  const gene = row['gene'] || ''
  // "-" in the rsID column means "no single SNP" (HLA types, opsin genes) and
  // "Unknown" repeats nothing useful: print no rsID rather than "| -".
  const rsid = isPlaceholder(row['rsid']) || /^\s*unknown\s*$/i.test(row['rsid']) ? '' : row['rsid'].trim()
  // The number drives the bar and sorting; the raw cell (e.g. "8% ♂", "<0.1%",
  // "12% ♀ (carriers)") is what the card prints, since the X-linked rules rely on it.
  const globalPercentText = String(row['global_percent'] || '').trim()
  const globalPercent = parsePercent(globalPercentText)
  const peak = row['peak_region'] || ''
  const effect = row['effect'] || ''
  const h2 = parseNumber(row['h2'] || '0.5', trait, 'h²')

  const colors = getColorForSuit('human', suit)

  return {
    id,
    type: 'genetics',
    deckType: 'human',
    trait,
    suit,
    gene,
    rsid,
    globalPercent,
    globalPercentText,
    peak,
    effect,
    h2,
    colors,
    flavour: generateGeneticsFlavour(trait, gene)
  }
}

function buildSpecialCard(row, deckType) {
  const id = cardId(row)
  const card = cell(row, 'card', 'trait', 'trait_name', 'name')
  const effect = row['effect'] || ''
  
  if (!card) return null

  const colors = getColorForSuit(deckType, 'Special')

  return {
    id,
    type: 'special',
    deckType,
    trait: card,
    suit: 'Special',
    effect,
    colors,
    isWild: effect.toLowerCase().includes('wild'),
    flavour: '' // the effect row already says it; no quoted repeat
  }
}

/**
 * Parse a numeric table cell. Returns `null` (never NaN) when the cell cannot
 * be read as a number and warns at build time naming the offending card, so a
 * typo in the markdown is visible instead of silently becoming 0.
 */
function parseNumber(str, cardName = '?', field = 'value') {
  const cleaned = String(str ?? '').replace(/[^0-9.-]/g, '')
  const num = cleaned === '' ? NaN : parseFloat(cleaned)
  if (Number.isNaN(num)) {
    console.warn(`  Warning: card "${cardName}" has unparseable ${field}: ${JSON.stringify(str ?? '')}`)
    return null
  }
  return num
}

function parsePercent(str) {
  if (!str) return 0
  const match = str.match(/(\d+(?:\.\d+)?)\s*%?/)
  return match ? parseFloat(match[1]) : 0
}

function generateFlavour(trait, mya) {
  const flavours = {
    'Bilateral Symmetry': 'Left and right: the original design upgrade',
    'Multicellularity': 'Stronger together',
    'Jaws': 'Finally, a proper bite',
    'Eyes': 'The world snapped into focus',
    'Lungs': 'Taking the first breath of fresh air'
  }
  if (flavours[trait]) return flavours[trait]
  return typeof mya === 'number' ? `Evolved ${mya} million years ago` : 'An evolutionary innovation'
}

function generateGeneticsFlavour(trait, gene) {
  const flavours = {
    'Lactase Persistent': 'Milk: not just for babies anymore',
    'Alcohol Flush': 'The Asian glow',
    'Red Hair': 'Kissed by fire',
    'Blue Eyes': 'A single mutation, 10,000 years ago'
  }
  if (flavours[trait]) return flavours[trait]
  // "Encoded by Unknown/Multiple" says nothing: no flavour line at all (the template hides it).
  if (isPlaceholder(gene) || /^(unknown|multiple|various|polygenic)$/i.test(gene.trim())) return ''
  return `Encoded by ${gene.trim()}`
}

/** Empty, "-", "–", "—", "n/a" or "?" table cells: a deliberate "no value". */
function isPlaceholder(value) {
  return /^\s*(?:[-–—?]|n\/?a)?\s*$/i.test(String(value ?? ''))
}

export function groupCardsBySuit(cards) {
  const groups = {}
  for (const card of cards) {
    if (!groups[card.suit]) groups[card.suit] = []
    groups[card.suit].push(card)
  }
  return groups
}

export function sortCardsByValue(cards) {
  return [...cards].sort((a, b) => {
    if (typeof a.mya === 'number' && typeof b.mya === 'number') {
      return b.mya - a.mya // Oldest first
    }
    if (typeof a.globalPercent === 'number' && typeof b.globalPercent === 'number') {
      return a.globalPercent - b.globalPercent // Rarest first
    }
    return 0
  })
}

