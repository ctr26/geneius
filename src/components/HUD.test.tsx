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

describe('HUD', () => {
  it('renders pathway name and difficulty', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    render(<HUD puzzle={puzzle} lastCheck={null} onCheck={() => {}} onReset={() => {}} />)
    expect(screen.getByRole('heading', { name: /Tiny/i })).toBeInTheDocument()
    expect(screen.getByText(/Difficulty/i)).toBeInTheDocument()
  })

  it('disables Check and Reset when nothing has been placed', () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    render(<HUD puzzle={puzzle} lastCheck={null} onCheck={() => {}} onReset={() => {}} />)
    expect(screen.getByRole('button', { name: /Check/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Reset/i })).toBeDisabled()
  })

  it('fires onCheck when Check is clicked with placements', async () => {
    const puzzle = generatePuzzle(pathway, { difficulty: 1, seed: 1 })
    puzzle.placements = [{ regulator: 'A', target: 'B', kind: 'activating', placementId: 'p1' }]
    const onCheck = vi.fn()
    render(<HUD puzzle={puzzle} lastCheck={null} onCheck={onCheck} onReset={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /Check/i }))
    expect(onCheck).toHaveBeenCalledOnce()
  })
})
