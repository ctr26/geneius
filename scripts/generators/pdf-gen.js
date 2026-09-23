// Generate PDF from HTML using puppeteer

import puppeteer from 'puppeteer'
import { readdir } from 'fs/promises'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { ensureDir, readText, resolveFromRoot } from '../utils/file-utils.js'
import { RULEBOOK_SECTIONS } from './rulebook-html.js'

// One page margin for every PDF we produce; print.css uses the same value in
// its `@page` rule so browser printing and puppeteer agree.
const PAGE_MARGIN = '8mm'
const PDF_MARGIN = { top: PAGE_MARGIN, right: PAGE_MARGIN, bottom: PAGE_MARGIN, left: PAGE_MARGIN }

/**
 * Launch headless Chromium in a way that works on laptops, in Docker/CI and as
 * root. `PUPPETEER_EXECUTABLE_PATH` lets you point at a system Chromium instead
 * of the one puppeteer downloads.
 */
export async function launchBrowser() {
  const options = {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  }
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    options.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
  }
  return puppeteer.launch(options)
}

/** Run `fn(page)` in a fresh browser page, always closing the browser. */
async function withPage(fn) {
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage()
    return await fn(page)
  } finally {
    await browser.close()
  }
}

/** Wait for web fonts before printing: file:// fonts are not network activity. */
const fontsReady = (page) => page.evaluate(() => document.fonts.ready.then(() => true))

export async function generatePdf(htmlPath, outputPath, options = {}) {
  return withPage(async (page) => {
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' })
    await fontsReady(page)
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: PDF_MARGIN,
      ...options
    })
    return outputPath
  })
}

export async function generateRulebookPdf(rulebookDir, outputPath) {
  await ensureDir(join(outputPath, '..'))

  const styles = await inlineStyles(['variables.css', 'rulebook.css'])

  return withPage(async (page) => {
    let combinedHtml = ''
    let found = 0

    for (const section of RULEBOOK_SECTIONS) {
      const sectionPath = join(rulebookDir, section)
      try {
        await page.goto(pathToFileURL(sectionPath).href, { waitUntil: 'load' })
        const content = await page.$eval('.rulebook__content', el => el.innerHTML)
        combinedHtml += `<div class="pdf-section">${content}</div>`
        found++
      } catch {
        console.log(`  Skipping ${section} (not found)`)
      }
    }
    if (found === 0) throw new Error(`No rulebook pages in ${rulebookDir}: run \`npm run rulebook\` before \`npm run pdf\``)

    // Same stylesheets (and self-hosted fonts) as the HTML rulebook, so the PDF
    // matches what the browser shows; each section starts on a new page.
    await page.setContent(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Phylogenius - Complete Rulebook</title>
      ${styles}
      <style>
        @page { size: A4; margin: ${PAGE_MARGIN}; }
        /* Print density: the screen stylesheet is generous; on paper use 10.5pt text,
           tighter table cells and smaller heading margins. */
        html { font-size: 10.5pt; }
        .rulebook { background: white; min-height: 0; line-height: 1.45; }
        .rulebook__header { margin: 70mm 0 0; border: none; background: none; page-break-after: always; }
        .rulebook__content { max-width: none; margin: 0; padding: 0; box-shadow: none; border: none; }
        .rulebook__content h1 { margin: 0 0 12px; padding-bottom: 6px; page-break-before: auto; }
        .rulebook__content h2 { margin: 18px 0 8px; page-break-after: avoid; }
        .rulebook__content h3 { margin: 12px 0 6px; page-break-after: avoid; }
        .rulebook__content p, .rulebook__content ul, .rulebook__content ol { margin: 0 0 8px; }
        .rulebook__content .table-scroll { margin: 8px 0 12px; }
        .rulebook__content table { page-break-inside: auto; }
        .rulebook__content tr { page-break-inside: avoid; }
        .rulebook__content th, .rulebook__content td { padding: 3px 6px; overflow-wrap: anywhere; }
        .rulebook__content table { font-size: 9pt; width: 100%; }
        .rulebook__content pre { page-break-inside: avoid; }
        .pdf-section { page-break-after: always; }
        .pdf-section:last-child { page-break-after: auto; }
      </style>
    </head>
    <body class="rulebook">
      <header class="rulebook__header">
        <h1 class="rulebook__title">Phylogenius</h1>
        <p class="rulebook__description">Complete Rulebook</p>
      </header>
      <main class="rulebook__content">
        ${combinedHtml}
      </main>
    </body>
    </html>
  `, { waitUntil: 'load' })
    await fontsReady(page)

    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: PDF_MARGIN,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: '<div style="font-size: 10px; text-align: center; width: 100%;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'
    })

    return outputPath
  })
}

/**
 * The given stylesheets from styles/, inlined so a combined PDF page needs no
 * file links. The page is created with `setContent` (no base URL), so relative
 * references are rewritten: the fonts `@import` is replaced by fonts.css itself
 * and each `url('fonts/...')` becomes an absolute file:// URL into styles/fonts.
 */
async function inlineStyles(files) {
  const fontsDir = resolveFromRoot('styles', 'fonts')
  const fontsCss = (await readText(resolveFromRoot('styles', 'fonts.css')))
    .replace(/url\('fonts\/([^']+)'\)/g, (_, file) => `url('${pathToFileURL(join(fontsDir, file)).href}')`)
  const blocks = [`<style data-src="fonts.css">\n${fontsCss}\n</style>`]
  for (const file of files) {
    const css = (await readText(resolveFromRoot('styles', file))).replace(/@import url\('fonts\.css'\);\s*/g, '')
    blocks.push(`<style data-src="${file}">\n${css}\n</style>`)
  }
  return blocks.join('\n')
}

export async function generateCardSheetsPdf(sheetsDir, outputPath, deckTitle) {
  await ensureDir(join(outputPath, '..'))

  let files
  try {
    files = await readdir(sheetsDir)
  } catch {
    files = []
  }
  const sheetFiles = files.filter(f => f.startsWith('sheet-') && f.endsWith('.html')).sort()

  if (sheetFiles.length === 0) {
    console.log(`  No sheet files found in ${sheetsDir}`)
    return null
  }

  const styles = await inlineStyles(['variables.css', 'card.css', 'print.css'])

  return withPage(async (page) => {
    // Collect the rendered .sheet element from every sheet page.
    let allSheetsHtml = ''
    for (const file of sheetFiles) {
      const sheetPath = join(sheetsDir, file)
      await page.goto(pathToFileURL(sheetPath).href, { waitUntil: 'load' })
      allSheetsHtml += await page.$eval('.sheet', el => el.outerHTML)
    }

    // The combined page uses the very same stylesheets as the HTML sheets;
    // print.css's @media print rules size each .sheet to A4 minus the page
    // margin and break the page after every sheet.
    await page.setContent(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${deckTitle} - Print Sheets</title>
      ${styles}
    </head>
    <body class="print-sheet">
      ${allSheetsHtml}
    </body>
    </html>
  `, { waitUntil: 'load' })
    await fontsReady(page)

    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: PDF_MARGIN
    })

    return outputPath
  })
}
