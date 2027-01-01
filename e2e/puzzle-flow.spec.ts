import { expect, test, type Page } from '@playwright/test'

async function knockOut(page: Page, symbol: string, verb = 'Knock out') {
  await page.locator('.chip', { hasText: symbol }).first().click()
  await page.getByRole('button', { name: `${verb} ${symbol}`, exact: true }).click()
}

/** Mark one square of the notebook with the tool that is picked. */
async function mark(page: Page, from: string, to: string) {
  await page.getByRole('button', { name: new RegExp(`^${from} on ${to}:`) }).click()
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

      await knockOut(page, 'EGF')
      await expect(page.getByRole('row', { name: /^EGF KO/ })).toContainText('−2')
      await expect(page.getByTestId('possible')).toHaveText('1')

      for (let i = 1; i < mapk.length; i++) await mark(page, mapk[i - 1]!, mapk[i]!)
      await expect(page.getByText('Your map explains 7 of 7 readings.')).toBeVisible()
      await page.getByRole('button', { name: 'Check' }).click()

      await expect(page.getByRole('dialog', { name: 'solved' })).toBeVisible()
      await expect(page.getByTestId('win-stars')).toHaveText('★★★')
      await page.getByRole('link', { name: /Pick the next puzzle/ }).click()
      await expect(page.getByTestId('level-stars-mapk-cascade')).toHaveText('★★★')
      await expect(page.getByText(/phosphorylation chain/)).toBeVisible()
    })

    test('draws the data as single cells or bulk, and nothing spills off the page', async ({ page }) => {
      await page.goto('/puzzle/tlr4-nfkb')
      await knockOut(page, 'LPS', 'Remove')
      const figure = page.getByRole('img', { name: /after knocking out LPS/ })
      await expect(figure.locator('circle')).toHaveCount(11 * 52)
      await page.getByRole('button', { name: 'Bulk' }).click()
      await expect(figure.locator('circle')).toHaveCount(11 * 6)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })

    test('the map fills its card', async ({ page }) => {
      await page.goto('/puzzle/mapk-cascade')
      const board = page.getByTestId('pathway-board')
      const box = (await board.boundingBox())!
      const canvas = (await board.locator('canvas').first().boundingBox())!
      expect(box.width).toBeGreaterThan(300)
      expect(Math.abs(canvas.x - box.x)).toBeLessThan(3)
      expect(Math.abs(canvas.width - box.width)).toBeLessThan(5)
    })
  })
}

test('a step explains itself, draws the link and costs an experiment', async ({ page }) => {
  await page.goto('/puzzle/mapk-cascade')
  await page.getByRole('button', { name: 'Show me a step' }).click()
  await expect(page.getByTestId('deduction')).toContainText('nothing to reason from yet')
  await expect(page.getByTestId('spent')).toHaveText('0')

  await knockOut(page, 'RAF1')
  await page.getByRole('button', { name: 'Show me a step' }).click()
  await expect(page.getByTestId('deduction')).toContainText('RAF1 activates MEK1')
  await expect(page.getByTestId('deduction')).toContainText('half as much')
  await expect(page.getByRole('button', { name: 'RAF1 on MEK1: activates' })).toBeDisabled()
  await expect(page.getByTestId('spent')).toHaveText('2')
})

test('squares take a link or a cross, and the same tool again clears them', async ({ page }) => {
  await page.goto('/puzzle/mapk-cascade')
  await mark(page, 'EGF', 'EGFR')
  await expect(page.getByRole('button', { name: 'EGF on EGFR: activates' })).toBeVisible()
  await page.getByRole('button', { name: 'no link' }).click()
  await mark(page, 'EGF', 'EGFR')
  await expect(page.getByRole('button', { name: 'EGF on EGFR: no link' })).toBeVisible()
  await mark(page, 'EGF', 'EGFR')
  await expect(page.getByRole('button', { name: 'EGF on EGFR: blank' })).toBeVisible()
})

test('a wrong map says how many links are right and costs an experiment', async ({ page }) => {
  await page.goto('/puzzle/mapk-cascade')
  // Right apart from the first link, which is drawn backwards.
  await mark(page, 'EGFR', 'EGF')
  for (let i = 2; i < mapk.length; i++) await mark(page, mapk[i - 1]!, mapk[i]!)
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByText('6 of 7 links are right')).toBeVisible()
  await expect(page.getByTestId('spent')).toHaveText('1')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('something that is not a gene is removed, not knocked out', async ({ page }) => {
  await page.goto('/puzzle/hif1a-hypoxia')
  await knockOut(page, 'O₂', 'Remove')
  await expect(page.getByRole('heading', { name: 'Without O₂' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: 'no O₂' })).toBeVisible()
})

test('an unknown address returns to the level list', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: /geneius/i })).toBeVisible()
})
