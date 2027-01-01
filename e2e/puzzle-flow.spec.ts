import { expect, test, type Page } from '@playwright/test'

/** Select a gene from the expression table, which works without the canvas. */
async function gene(page: Page, symbol: string) {
  await page.getByRole('rowheader', { name: symbol, exact: true }).getByRole('button').click()
}

async function link(page: Page, from: string, to: string) {
  await gene(page, from)
  await gene(page, to)
}

/** Tap a gene where the player sees it, measured from the canvas. */
async function tapOnBoard(page: Page, geneId: string) {
  const board = page.getByTestId('pathway-board')
  // To the top, or the action bar stuck to the bottom of the screen covers some genes.
  await board.evaluate((el) => el.scrollIntoView({ block: 'start' }))
  const { x, y } = await board.evaluate((el, id) => {
    type Cy = { getElementById: (id: string) => { renderedPosition: () => { x: number; y: number } } }
    const host = [...el.querySelectorAll('div')].find((d) => '_cyreg' in d) as
      | (HTMLElement & { _cyreg: { cy: Cy } })
      | undefined
    if (!host) throw new Error('Cytoscape container not found')
    const canvas = host.querySelector('canvas')!.getBoundingClientRect()
    const at = host._cyreg.cy.getElementById(id).renderedPosition()
    return { x: canvas.x + at.x, y: canvas.y + at.y }
  }, geneId)
  await page.mouse.click(x, y)
}

const mapk = ['EGF', 'EGFR', 'GRB2', 'SOS1', 'HRAS', 'RAF1', 'MEK1', 'ERK2']

for (const [name, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport })

    test('solves the MAPK cascade from one knockout and keeps the stars', async ({ page }) => {
      await page.goto('/')
      // The write-up gives the answer away, so it is hidden until the level is cleared.
      await expect(page.getByText(/phosphorylation chain/)).toHaveCount(0)
      await page.getByRole('link', { name: /MAPK \/ ERK/i }).click()
      await expect(page.getByTestId('possible')).not.toHaveText('1')

      await gene(page, 'EGF')
      await page.getByRole('button', { name: 'Knock out EGF' }).click()
      await expect(page.getByRole('row', { name: /^EGFR/ })).toContainText('−2.00')
      await expect(page.getByTestId('possible')).toHaveText('1')

      for (let i = 1; i < mapk.length; i++) await link(page, mapk[i - 1]!, mapk[i]!)
      await expect(page.getByTestId('fit')).toHaveText('7/7')
      await page.getByRole('button', { name: 'Check' }).click()

      await expect(page.getByRole('dialog', { name: 'solved' })).toBeVisible()
      await expect(page.getByTestId('win-stars')).toHaveText('★★★')
      await page.getByRole('link', { name: /Pick the next puzzle/ }).click()
      await expect(page.getByTestId('level-stars-mapk-cascade')).toHaveText('★★★')
      await expect(page.getByText(/phosphorylation chain/)).toBeVisible()
    })

    test('draws and knocks out from the board itself', async ({ page }) => {
      await page.goto('/puzzle/mapk-cascade')
      const board = page.getByTestId('pathway-board')
      const box = (await board.boundingBox())!
      const canvas = (await board.locator('canvas').first().boundingBox())!
      expect(box.width).toBeGreaterThan(300)
      // The canvas must fill the board, or the graph is drawn off to one side.
      expect(Math.abs(canvas.x - box.x)).toBeLessThan(3)
      expect(Math.abs(canvas.width - box.width)).toBeLessThan(5)

      // Opening the help pushes the board down the page; taps must still land.
      await page.getByText('How to read the data').click()
      await tapOnBoard(page, 'RAF1')
      await page.getByRole('button', { name: 'Knock out RAF1' }).click()
      await expect(page.getByTestId('spent')).toHaveText('1')
      // The knockout let go of RAF1, so this starts a link instead of ending one.
      await tapOnBoard(page, 'RAF1')
      await tapOnBoard(page, 'MAP2K1')
      await expect(page.getByLabel('your links')).toContainText('RAF1 → MEK1')
    })
  })
}

test('a wrong map says how many links are right and costs an experiment', async ({ page }) => {
  await page.goto('/puzzle/mapk-cascade')
  // Right apart from the first link, which is drawn backwards.
  await link(page, 'EGFR', 'EGF')
  for (let i = 2; i < mapk.length; i++) await link(page, mapk[i - 1]!, mapk[i]!)
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByText('6 of 7 links are right')).toBeVisible()
  await expect(page.getByTestId('spent')).toHaveText('1')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the knockout button stays in reach on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/puzzle/tlr4-nfkb')
  const last = page.getByRole('rowheader').last().getByRole('button')
  await last.evaluate((el) => el.scrollIntoView({ block: 'end' }))
  await last.click()
  await expect(page.getByRole('button', { name: /^Knock out/ })).toBeInViewport()
})

test('something that is not a gene is removed, not knocked out', async ({ page }) => {
  await page.goto('/puzzle/hif1a-hypoxia')
  await gene(page, 'O₂')
  await page.getByRole('button', { name: 'Remove O₂' }).click()
  await expect(page.getByRole('columnheader', { name: 'no O₂' })).toBeVisible()
})

test('an unknown address returns to the level list', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: /geneius/i })).toBeVisible()
})
