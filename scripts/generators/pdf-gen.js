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

export async function generatePdf(htmlPath, outputPath, options = {}) {
  return withPage(async (page) => {
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle0' })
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

  return withPage(async (page) => {
    let combinedHtml = ''

    for (const section of RULEBOOK_SECTIONS) {
      const sectionPath = join(rulebookDir, section)
      try {
        await page.goto(pathToFileURL(sectionPath).href, { waitUntil: 'networkidle0' })
        const content = await page.$eval('.rulebook__content', el => el.innerHTML)
        combinedHtml += `<div class="pdf-section">${content}</div>`
      } catch {
        console.log(`Skipping ${section} (not found)`)
      }
    }

    await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        @page { size: A4; margin: ${PAGE_MARGIN}; }
        body { font-family: Arial, sans-serif; line-height: 1.6; }
        .pdf-section { page-break-after: always; padding: 12mm; }
        h1 { color: #1A237E; border-bottom: 2px solid #1A237E; padding-bottom: 10px; }
        h2 { color: #333; margin-top: 30px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background: #f5f5f5; }
        code { background: #f5f5f5; padding: 2px 6px; border-radius: 3px; }
        pre { background: #f5f5f5; padding: 15px; border-radius: 4px; overflow-x: auto; }
      </style>
    </head>
    <body>
      <h1 style="text-align: center; font-size: 36pt; border: none;">Phylogenius</h1>
      <p style="text-align: center; font-size: 14pt; color: #666;">Complete Rulebook</p>
      <div style="page-break-after: always;"></div>
      ${combinedHtml}
    </body>
    </html>
  `, { waitUntil: 'networkidle0' })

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

/** The card/sheet stylesheets, inlined so the combined PDF page needs no file links. */
async function loadSheetStyles() {
  const files = ['variables.css', 'card.css', 'print.css']
  const blocks = []
  for (const file of files) {
    const css = await readText(resolveFromRoot('styles', file))
    // One <style> per file keeps any leading @import (fonts) valid.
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

  const styles = await loadSheetStyles()

  return withPage(async (page) => {
    // Collect the rendered .sheet element from every sheet page.
    let allSheetsHtml = ''
    for (const file of sheetFiles) {
      const sheetPath = join(sheetsDir, file)
      await page.goto(pathToFileURL(sheetPath).href, { waitUntil: 'networkidle0' })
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
  `, { waitUntil: 'networkidle0' })

    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: PDF_MARGIN
    })

    return outputPath
  })
}
