import { expect, test, type Page } from '@playwright/test'

test.describe('geneius MVP', () => {
  test('solves the MAPK tutorial puzzle and awards stars', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { name: /geneius/i })).toBeVisible()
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
    // HUD shows a positive score for this run.
    const scoreEl = page.getByTestId('hud-score')
    await expect(scoreEl).toBeVisible()
    const scoreText = (await scoreEl.textContent())?.trim() ?? ''
    expect(Number(scoreText)).toBeGreaterThan(0)
    // Win modal also surfaces the score.
    await expect(page.getByTestId('win-score')).toBeVisible()
    // Perturb mode is unlocked once the puzzle is solved — the panel renders
    // with the instructional placeholder before any edge is cut.
    await expect(page.getByTestId('perturbation-panel')).toBeVisible()
    await expect(page.getByText(/Click an edge on the board/i)).toBeVisible()

    // Returning to level select should show at least one filled star next to
    // MAPK (the d=1 tutorial only has one hidden edge, so the maximum score
    // achievable in this flow is one star).
    await page.getByRole('link', { name: /Pick the next puzzle/i }).click()
    await expect(page.getByRole('heading', { name: /geneius/i })).toBeVisible()
    const starsText =
      (await page.getByTestId('level-stars-mapk-cascade').textContent()) ?? ''
    expect(starsText).toMatch(/^★/)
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

/** Page coordinates of the middle of a rendered edge, read from Cytoscape. */
async function edgeMidpoint(page: Page, edgeId: string) {
  return page.getByTestId('pathway-board').evaluate((board, id) => {
    type Cy = { getElementById: (id: string) => { renderedMidpoint: () => { x: number; y: number } } }
    const host = [...board.querySelectorAll('div')].find((d) => '_cyreg' in d) as
      | (HTMLElement & { _cyreg: { cy: Cy } })
      | undefined
    if (!host) throw new Error('Cytoscape container not found')
    // Measure from the canvas, not the container: that is what the player sees.
    const canvas = host.querySelector('canvas')!.getBoundingClientRect()
    const mid = host._cyreg.cy.getElementById(id).renderedMidpoint()
    return { x: canvas.x + mid.x, y: canvas.y + mid.y }
  }, edgeId)
}

for (const [name, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport })

    test('shows the whole board and lets the player cut an edge after winning', async ({ page }) => {
      await page.goto('/puzzle/mapk-cascade')
      const board = page.getByTestId('pathway-board')
      const box = (await board.boundingBox())!
      expect(box.width).toBeGreaterThan(300)
      // The canvas must fill the board, or the graph is drawn off to one side.
      const canvas = (await board.locator('canvas').first().boundingBox())!
      expect(Math.abs(canvas.x - box.x)).toBeLessThan(3)
      expect(Math.abs(canvas.width - box.width)).toBeLessThan(5)

      await page.getByLabel('regulator').selectOption('RAF1')
      await page.getByLabel('target').selectOption('MAP2K1')
      await page.getByRole('button', { name: /Place edge/i }).click()
      await page.getByRole('button', { name: /Check/i }).click()
      await page.getByRole('button', { name: /Explore this pathway/i }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByText(/Click an edge on the board/i)).toBeVisible()

      // Cut a scaffold edge, then the edge the player placed.
      for (const [edge, label] of [
        ['kept-e5', 'HRAS → RAF1'],
        ['placed-p1-RAF1-MAP2K1-activating', 'RAF1 → MEK1'],
      ] as const) {
        const { x, y } = await edgeMidpoint(page, edge)
        await page.mouse.click(x, y)
        await expect(page.getByTestId('perturbation-panel')).toContainText(label)
      }
      await expect(page.locator('.js-plotly-plot')).toBeVisible()
    })
  })
}

test('an unknown address returns to the level list', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: /geneius/i })).toBeVisible()
})
