// Generate print-ready card sheets (3x3 grid)

import { loadTemplates, renderTemplate } from '../utils/template-loader.js'
import { writeText, ensureDir } from '../utils/file-utils.js'
import { generateCardHtml } from './card-html.js'
import { join } from 'path'

const CARDS_PER_SHEET = 9

/**
 * One 3x3 A4 print sheet. `totalSheets` drives the on-screen "Sheet N of M"
 * header; that header sits outside `.sheet`, is `.no-print`, and so is absent
 * from both browser printing and the combined PDF (which copies `.sheet` only).
 */
export async function generatePrintSheet(cards, sheetNumber, deckTitle, totalSheets = sheetNumber) {
  await loadTemplates()

  const cardHtmls = await Promise.all(cards.map(c => generateCardHtml(c)))
  const sheetFile = (n) => `sheet-${String(n).padStart(2, '0')}.html`
  const prev = sheetNumber > 1
    ? `<a href="${sheetFile(sheetNumber - 1)}" rel="prev">← Sheet ${sheetNumber - 1}</a>` : ''
  const next = sheetNumber < totalSheets
    ? `<a href="${sheetFile(sheetNumber + 1)}" rel="next">Sheet ${sheetNumber + 1} →</a>` : ''

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${deckTitle} - Print Sheet ${sheetNumber}</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="../../../styles/variables.css">
  <link rel="stylesheet" href="../../../styles/card.css">
  <link rel="stylesheet" href="../../../styles/print.css">
  <script>
    // Screen preview only: shrink the 210mm sheet to fit narrow windows. The value
    // lives on <html> (never on .sheet) and print.css applies it @media screen only.
    (function () {
      var fit = function () {
        var sheetPx = 210 * 96 / 25.4
        // body padding (print.css) on both sides, plus 2px for rounding
        var gutter = (window.innerWidth <= 600 ? 24 : 60) + 2
        var z = Math.min(1, (document.documentElement.clientWidth - gutter) / sheetPx)
        document.documentElement.style.setProperty('--sheet-zoom', String(Math.max(z, 0.1)))
      }
      fit()
      document.addEventListener('DOMContentLoaded', fit)
      window.addEventListener('resize', fit)
    })()
  </script>
</head>
<body class="print-sheet">
  <nav class="sheet-nav no-print" aria-label="Print sheets">
    <a href="../index.html">← ${deckTitle}</a>
    <a href="print-index.html">All print sheets</a>
    <span class="sheet-nav__count">Sheet ${sheetNumber} of ${totalSheets}</span>
    <span class="sheet-nav__step">${prev}${next}</span>
  </nav>
  <div class="sheet" data-sheet="${sheetNumber}">
    <div class="sheet__grid">
      ${cardHtmls.join('\n')}
    </div>
  </div>
</body>
</html>`
}

export async function generateAllSheets(cards, deckType, outputDir) {
  await ensureDir(outputDir)
  
  const deckTitle = getDeckTitle(deckType)
  const sheets = chunkArray(cards, CARDS_PER_SHEET)
  const sheetFiles = []

  for (let i = 0; i < sheets.length; i++) {
    const sheetNumber = i + 1
    const html = await generatePrintSheet(sheets[i], sheetNumber, deckTitle, sheets.length)
    const filename = `sheet-${String(sheetNumber).padStart(2, '0')}.html`
    await writeText(join(outputDir, filename), html)
    sheetFiles.push(filename)
  }

  // Generate print index
  const indexHtml = generatePrintIndex(sheetFiles, deckTitle, cards.length)
  await writeText(join(outputDir, 'print-index.html'), indexHtml)

  return sheets.length
}

function generatePrintIndex(sheetFiles, deckTitle, totalCards) {
  const sheetLinks = sheetFiles.map((file, i) => 
    `<a href="${file}" class="sheet-link">Sheet ${i + 1}</a>`
  ).join('\n')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${deckTitle} - Print Sheets</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="../../../styles/variables.css">
  <style>
    body {
      font-family: var(--font-body);
      max-width: 600px;
      margin: 0 auto;
      padding: 40px 20px;
    }
    h1 {
      font-family: var(--font-title);
      color: var(--cambrian-body);
    }
    .info {
      background: var(--color-bg-alt);
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 30px;
    }
    .sheet-link {
      display: block;
      padding: 15px 20px;
      margin-bottom: 10px;
      background: white;
      border: 1px solid var(--color-border);
      border-radius: 4px;
      text-decoration: none;
      color: var(--color-text);
    }
    .sheet-link:hover {
      border-color: var(--cambrian-body);
    }
    .instructions {
      margin-top: 30px;
      font-size: 0.9em;
      color: var(--color-text-secondary);
    }
  </style>
</head>
<body>
  <h1>${deckTitle}</h1>
  <p><a href="../index.html">← Back to card index</a></p>
  <div class="info">
    <strong>${totalCards} cards</strong> across <strong>${sheetFiles.length} sheets</strong>
    <br>Each sheet contains up to 9 cards (3×3 grid)
  </div>
  
  <h2>Print Sheets</h2>
  ${sheetLinks}
  
  <div class="instructions">
    <h3>Printing Instructions</h3>
    <ol>
      <li>Open each sheet in your browser</li>
      <li>Print at 100% scale (no fit-to-page)</li>
      <li>Use A4 paper, 300gsm cardstock recommended</li>
      <li>Cut along the card borders</li>
    </ol>
  </div>
</body>
</html>`
}

function chunkArray(array, size) {
  const chunks = []
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size))
  }
  return chunks
}

function getDeckTitle(deckType) {
  const titles = {
    cambrian: 'Cambrian Prehistory Deck',
    human: 'Human Genetics Deck',
    evo: 'Universal Evo Deck'
  }
  return titles[deckType] || 'Card Deck'
}

