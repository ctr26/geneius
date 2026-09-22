// Parse GFM markdown tables into arrays of objects.
//
// A table is a header row, a separator row (|---|:--:|) and data rows, and it
// ends at the first blank line or non-table line. Rows may omit the leading and
// trailing pipe. Anything that looks like a row but cannot be read cleanly is
// reported with console.warn so a typo in a deck file is visible at build time
// instead of silently dropping or shifting cards.

const SEPARATOR = /^\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/

export function isSeparatorRow(line) {
  return SEPARATOR.test(line.trim()) && line.includes('-')
}

export function parseMarkdownTable(tableText, title = '') {
  const lines = tableText.trim().split('\n')
  if (lines.length < 2) return []

  const headers = parseTableRow(lines[0])
  // Second line is the separator; remaining lines are data.
  const rows = []
  for (let i = 2; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || !line.includes('|')) continue

    const values = parseTableRow(line)
    if (values.length !== headers.length) {
      console.warn(`  Warning: table "${title}" row ${i - 1} has ${values.length} cells, expected ${headers.length} (an unescaped | or a missing cell?): ${line}`)
    }
    const row = {}
    headers.forEach((header, idx) => {
      row[normalizeHeader(header)] = values[idx] || ''
    })
    rows.push(row)
  }

  return rows
}

export function parseTableRow(line) {
  // Strip at most one leading and one trailing pipe, so a row written without
  // them keeps every column, then split on unescaped pipes.
  const inner = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return inner
    .split(/(?<!\\)\|/)
    .map(cell => cell.replace(/\\\|/g, '|').trim())
}

export function normalizeHeader(header) {
  return header
    .toLowerCase()
    .replace(/#/g, 'number')
    .replace(/%/g, 'percent')
    .replace(/²/g, '2')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

export function extractTablesFromMarkdown(markdown) {
  const tables = []
  const lines = markdown.split('\n')
  let tableTitle = ''
  let inFence = false

  const looksLikeRow = (line) => line.includes('|') && !line.trim().startsWith('```')

  let i = 0
  while (i < lines.length) {
    const trimmed = lines[i].trim()
    if (trimmed.startsWith('```')) { inFence = !inFence; i++; continue }
    if (inFence) { i++; continue }

    if (trimmed.startsWith('#')) tableTitle = trimmed.replace(/^#+\s*/, '')

    // A table starts where a row is followed by a separator row.
    if (looksLikeRow(trimmed) && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
      const current = [lines[i], lines[i + 1]]
      i += 2
      while (i < lines.length && lines[i].trim() && looksLikeRow(lines[i]) && !isSeparatorRow(lines[i])) {
        current.push(lines[i])
        i++
      }
      tables.push({ title: tableTitle, raw: current.join('\n'), rows: parseMarkdownTable(current.join('\n'), tableTitle) })
      // A row right after the table is fine (the loop above consumed it); a row
      // after a blank line is an orphan that GFM does not attach to any table.
      continue
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|') && !isSeparatorRow(trimmed)) {
      console.warn(`  Warning: table row outside any table (blank line inside a table, or a missing separator row?) after "${tableTitle}": ${trimmed}`)
    }
    i++
  }

  return tables
}

export function findTableByTitle(tables, titlePattern) {
  const pattern = titlePattern.toLowerCase()
  return tables.find(t => t.title.toLowerCase().includes(pattern))
}

export function findCardTables(tables) {
  // Card tables have a Trait (or Card) column.
  return tables.filter(t => {
    if (t.rows.length === 0) return false
    const keys = Object.keys(t.rows[0])
    return keys.some(k => k === 'trait' || k === 'card' || k === 'trait_name')
  })
}
