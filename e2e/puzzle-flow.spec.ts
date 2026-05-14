import { expect, test } from '@playwright/test'

test.describe('phylogenius MVP', () => {
  test('solves the MAPK tutorial puzzle', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { name: /phylogenius/i })).toBeVisible()
    await page.getByRole('link', { name: /MAPK \/ ERK signaling cascade/i }).click()

    await expect(page.getByRole('heading', { name: /MAPK \/ ERK signaling cascade/i })).toBeVisible()
    await expect(page.getByTestId('pathway-board')).toBeVisible()

    // For difficulty 1 (seed = hash("mapk-cascade:1")), the engine hides the
    // RAF1 → MAP2K1 activating edge. Placing it should solve the puzzle.
    await page.getByLabel('regulator').selectOption('RAF1')
    await page.getByLabel('target').selectOption('MAP2K1')
    await page.getByRole('button', { name: /Place edge/i }).click()

    await page.getByRole('button', { name: /Check/i }).click()

    await expect(page.getByRole('dialog', { name: /solved/i })).toBeVisible()
    await expect(page.getByText(/Pathway reconstructed/i)).toBeVisible()
  })

  test('rejects a placement with the wrong direction', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /MAPK \/ ERK signaling cascade/i }).click()

    // Reversed: MAP2K1 → RAF1 is not in the ground truth.
    await page.getByLabel('regulator').selectOption('MAP2K1')
    await page.getByLabel('target').selectOption('RAF1')
    await page.getByRole('button', { name: /Place edge/i }).click()

    await page.getByRole('button', { name: /Check/i }).click()
    // Win modal should NOT appear.
    await expect(page.getByRole('dialog', { name: /solved/i })).toHaveCount(0)
  })
})
