// Suit colours for each deck.
// Icons whose default presentation is text (🛡 👁 🍽) carry U+FE0F (VS16) so they
// render as colour emoji instead of a monochrome fallback glyph.
export const CAMBRIAN_COLORS = {
  'Body Plan': { primary: '#1A237E', secondary: '#7986CB', icon: '🌀' },
  'Armour/Defence': { primary: '#607D8B', secondary: '#B0BEC5', icon: '🛡\uFE0F' },
  'Locomotion': { primary: '#00897B', secondary: '#4DB6AC', icon: '🌊' },
  'Feeding': { primary: '#C62828', secondary: '#EF5350', icon: '🦷' },
  'Respiration': { primary: '#03A9F4', secondary: '#81D4FA', icon: '💨' },
  'Reproduction': { primary: '#FF7043', secondary: '#FFAB91', icon: '🥚' },
  'Special': { primary: '#FFD700', secondary: '#FFF176', icon: '⚡' }
}

export const HUMAN_COLORS = {
  'Sensory': { primary: '#1E90FF', secondary: '#87CEEB', icon: '👁\uFE0F' },
  'Digestive': { primary: '#32CD32', secondary: '#90EE90', icon: '🍽\uFE0F' },
  'Metabolic': { primary: '#FF8C00', secondary: '#FFB347', icon: '⚡' },
  'Cosmetic': { primary: '#FF69B4', secondary: '#FFB6C1', icon: '✨' },
  'Behavioural': { primary: '#8B008B', secondary: '#DDA0DD', icon: '🧠' },
  'Immunity': { primary: '#DC143C', secondary: '#FF6B6B', icon: '🛡\uFE0F' },
  'Structural': { primary: '#708090', secondary: '#C0C0C0', icon: '🦴' },
  'Special': { primary: '#FFD700', secondary: '#FFFDD0', icon: '🎲' }
}

export const EVO_COLORS = {
  'Structural': { primary: '#F5F5DC', secondary: '#FFFAF0', icon: '🦴' },
  'Sensory': { primary: '#1E90FF', secondary: '#87CEEB', icon: '👁\uFE0F' },
  'Reproductive': { primary: '#FFB6C1', secondary: '#FFC0CB', icon: '🥚' },
  'Metabolic': { primary: '#FF8C00', secondary: '#FFB347', icon: '🔥' },
  'Neural': { primary: '#8B008B', secondary: '#DDA0DD', icon: '🧠' },
  'Special': { primary: '#FFD700', secondary: '#FFF176', icon: '⚡' }
}

export const ERA_COLORS = {
  'PRC': '#3D5A6C',
  'ARC': '#3D5A6C',
  'PRO': '#3D5A6C',
  'CAM': '#7CB342',
  'ORD': '#8BC34A',
  'SIL': '#9575CD',
  'DEV': '#795548',
  'CAR': '#546E7A',
  'PER': '#EF5350',
  'TRI': '#FF7043',
  'JUR': '#26A69A',
  'CRE': '#66BB6A',
  'PAL': '#FDD835',
  'NEO': '#FDD835',
  'QUA': '#D7CCC8'
}

export function getColorForSuit(deckType, suitName) {
  const colorMaps = {
    cambrian: CAMBRIAN_COLORS,
    human: HUMAN_COLORS,
    evo: EVO_COLORS
  }
  const colors = colorMaps[deckType] || {}
  const wanted = normaliseSuit(suitName)
  // Exact match first, then a case-insensitive match, then a prefix match so
  // that e.g. "Armour/Defence" in the deck file finds the "Armour" entry (or
  // vice versa) without the two having to be spelled identically.
  const key = Object.keys(colors).find(k => k === suitName)
    || Object.keys(colors).find(k => normaliseSuit(k) === wanted)
    || Object.keys(colors).find(k => wanted.startsWith(normaliseSuit(k)) || normaliseSuit(k).startsWith(wanted))
  const found = key ? colors[key] : null
  if (!found) console.warn(`  Warning: unknown suit "${suitName}" for deck "${deckType}" (grey fallback)`)
  const chosen = found ?? { primary: '#808080', secondary: '#C0C0C0', icon: '?' }
  return { ...chosen, text: contrastText(chosen.primary), known: !!found }
}

/** Black or white text for a hex background, by relative luminance (WCAG). */
export function contrastText(hex) {
  const c = String(hex || '').replace('#', '')
  if (c.length !== 6) return '#ffffff'
  const lin = (v) => { const x = parseInt(v, 16) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }
  const l = 0.2126 * lin(c.slice(0, 2)) + 0.7152 * lin(c.slice(2, 4)) + 0.0722 * lin(c.slice(4, 6))
  // Contrast vs white = 1.05 / (l + 0.05); prefer dark text when white would be under 3:1.
  return 1.05 / (l + 0.05) < 3 ? '#1a1a1a' : '#ffffff'
}

function normaliseSuit(name) {
  return String(name || '').trim().toLowerCase()
}

export function getEraColor(eraCode) {
  if (eraCode && !ERA_COLORS[eraCode]) console.warn(`  Warning: unknown era code "${eraCode}" (grey fallback)`)
  return ERA_COLORS[eraCode] || '#808080'
}


// Pictographs that render as text (a monochrome, often pixelated fallback glyph)
// unless followed by the emoji variation selector U+FE0F. ♀/♂ are left alone:
// the decks use them as text symbols in frequencies.
const TEXT_DEFAULT_EMOJI = /([\u{1F6E1}\u{1F441}\u{1F37D}])(?!\uFE0F)/gu

/** Append U+FE0F to text-presentation emoji (🛡 👁 🍽) that lack it. */
export function emojiPresentation(text) {
  return String(text).replace(TEXT_DEFAULT_EMOJI, '$1\uFE0F')
}
