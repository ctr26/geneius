import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { PathwayGraph } from '../data/types'
import { generatePuzzle } from '../engine/puzzle'
import { HUD } from './HUD'

const pathway: PathwayGraph = {
  id: 'tiny',
  name: 'Tiny',
  description: 'A tiny test pathway',
  source: 'hand-curated',
  difficulty: 2,
  genes: [
    { id: 'A', symbol: 'A', label: 'A' },
    { id: 'B', symbol: 'B', label: 'B' },
  ],
  edges: [
    { id: 'e1', regulator: 'A', target: 'B', kind: 'activating', confidence: 0.9, evidence: [], weight: 1 },
    { id: 'e2', regulator: 'B', target: 'A', kind: 'inhibitory', confidence: 0.9, evidence: [], weight: 1 },
  ],
}

const noop = () => {}

describe('HUD', () => {
  it('renders pathway name and difficulty', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    render(
      <HUD
        puzzle={puzzle}
        lastCheck={null}
        lastScore={null}
        onCheck={noop}
        onReset={noop}
        onHint={noop}
      />,
    )
    expect(screen.getByRole('heading', { name: /Tiny/i })).toBeInTheDocument()
    expect(screen.getByText(/Difficulty/i)).toBeInTheDocument()
  })

  it('disables Check and Reset when nothing has been placed', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    render(
      <HUD
        puzzle={puzzle}
        lastCheck={null}
        lastScore={null}
        onCheck={noop}
        onReset={noop}
        onHint={noop}
      />,
    )
    expect(screen.getByRole('button', { name: /Check/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Reset/i })).toBeDisabled()
  })

  it('leaves only Reset available once the puzzle is solved', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    puzzle.placements = [{ regulator: 'A', target: 'B', kind: 'activating', placementId: 'p1' }]
    render(
      <HUD
        puzzle={puzzle}
        lastCheck={{ solved: true, missing: [], wrong: [], correct: puzzle.placements }}
        lastScore={100}
        onCheck={noop}
        onReset={noop}
        onHint={noop}
      />,
    )
    expect(screen.getByRole('button', { name: /Check/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /hint/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Reset/i })).toBeEnabled()
  })

  it('fires onCheck when Check is clicked with placements', async () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    puzzle.placements = [{ regulator: 'A', target: 'B', kind: 'activating', placementId: 'p1' }]
    const onCheck = vi.fn()
    render(
      <HUD
        puzzle={puzzle}
        lastCheck={null}
        lastScore={null}
        onCheck={onCheck}
        onReset={noop}
        onHint={noop}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: /Check/i }))
    expect(onCheck).toHaveBeenCalledOnce()
  })

  it('shows score only when the latest check was solved', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    const { rerender } = render(
      <HUD
        puzzle={puzzle}
        lastCheck={null}
        lastScore={200}
        onCheck={noop}
        onReset={noop}
        onHint={noop}
      />,
    )
    expect(screen.queryByTestId('hud-score')).toBeNull()
    rerender(
      <HUD
        puzzle={puzzle}
        lastCheck={{ solved: true, missing: [], wrong: [], correct: [] }}
        lastScore={200}
        onCheck={noop}
        onReset={noop}
        onHint={noop}
      />,
    )
    expect(screen.getByTestId('hud-score')).toHaveTextContent('200')
  })

  it('renders the Hint button, disabled when used up', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    puzzle.hintsUsed = 3
    const onHint = vi.fn()
    render(
      <HUD
        puzzle={puzzle}
        lastCheck={null}
        lastScore={null}
        onCheck={noop}
        onReset={noop}
        onHint={onHint}
      />,
    )
    const btn = screen.getByRole('button', { name: /hint/i })
    expect(btn).toBeDisabled()
  })

  it('fires onHint when the Hint button is clicked', async () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    const onHint = vi.fn()
    render(
      <HUD
        puzzle={puzzle}
        lastCheck={null}
        lastScore={null}
        onCheck={noop}
        onReset={noop}
        onHint={onHint}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: /hint/i }))
    expect(onHint).toHaveBeenCalledOnce()
  })

  it('disables the Hint button when every hidden edge is already revealed', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    // revealed all hidden edges, but only used one hint
    puzzle.revealedHints = [...puzzle.hiddenEdges]
    puzzle.hintsUsed = 1
    render(
      <HUD
        puzzle={puzzle}
        lastCheck={null}
        lastScore={null}
        onCheck={noop}
        onReset={noop}
        onHint={noop}
      />,
    )
    expect(screen.getByRole('button', { name: /hint/i })).toBeDisabled()
  })
})
