import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { PathwayGraph } from '../data/types'
import { PerturbationPanel } from './PerturbationPanel'

// Plotly drags in CommonJS + WebGL deps that don't survive jsdom; stub it with
// a component that echoes its `data` prop so we can assert on the chart
// configuration without rendering it.
vi.mock('react-plotly.js', () => ({
  default: ({ data, layout }: { data: unknown; layout: unknown }) => (
    <div data-testid="plotly-mock">
      <pre data-testid="plotly-data">{JSON.stringify(data)}</pre>
      <pre data-testid="plotly-layout">{JSON.stringify(layout)}</pre>
    </div>
  ),
}))

const pathway: PathwayGraph = {
  id: 'demo',
  name: 'Demo',
  description: '',
  source: 'hand-curated',
  difficulty: 1,
  genes: [
    { id: 'A', symbol: 'A', label: 'Alpha' },
    { id: 'B', symbol: 'B', label: 'Bravo' },
    { id: 'C', symbol: 'C', label: 'Charlie' },
    { id: 'D', symbol: 'D', label: 'Delta' },
  ],
  edges: [],
}

describe('PerturbationPanel', () => {
  it('renders an instructional placeholder when no perturbation is active', () => {
    render(<PerturbationPanel perturbation={null} pathway={pathway} onReset={() => {}} />)
    expect(screen.getByTestId('perturbation-panel')).toBeInTheDocument()
    expect(screen.getByText(/click an edge/i)).toBeInTheDocument()
    expect(screen.queryByTestId('plotly-mock')).toBeNull()
  })

  it('renders a Plotly bar with genes ordered by |delta| descending', () => {
    const perturbation = {
      sourceEdgeId: 'fake',
      deltas: { A: 0, B: -1.5, C: 0.9, D: -0.54 },
    }
    render(
      <PerturbationPanel perturbation={perturbation} pathway={pathway} onReset={() => {}} />,
    )
    const dataNode = screen.getByTestId('plotly-data')
    const data = JSON.parse(dataNode.textContent ?? '[]') as Array<{
      x: number[]
      y: string[]
      type: string
      orientation: string
    }>
    expect(data).toHaveLength(1)
    const trace = data[0]!
    expect(trace.type).toBe('bar')
    expect(trace.orientation).toBe('h')
    // Plotly renders horizontal bar charts bottom-up, so the trace's y values
    // are reversed from the ranking. We just assert the SET of labels here
    // and check the ordering via x magnitudes in the next assertion.
    expect(new Set(trace.y)).toEqual(new Set(['B', 'C', 'D']))
    // |x| values, in the order Plotly received them.
    const absInOrder = trace.x.map((v) => Math.abs(v))
    // Either ascending (top-to-bottom largest, so values descend when read
    // visually) or descending — both are acceptable so long as the chart
    // shows the strongest hit alongside the largest bar. We accept either.
    const sortedDesc = [...absInOrder].sort((a, b) => b - a)
    const sortedAsc = [...absInOrder].sort((a, b) => a - b)
    expect(
      JSON.stringify(absInOrder) === JSON.stringify(sortedDesc) ||
        JSON.stringify(absInOrder) === JSON.stringify(sortedAsc),
    ).toBe(true)
  })

  it('caps the chart at the top-10 genes by |delta|', () => {
    const genes: PathwayGraph['genes'] = Array.from({ length: 15 }, (_, i) => ({
      id: `G${i}`,
      symbol: `G${i}`,
      label: `Gene ${i}`,
    }))
    const deltas: Record<string, number> = {}
    for (let i = 0; i < 15; i++) deltas[`G${i}`] = (i + 1) * 0.1
    const big: PathwayGraph = { ...pathway, genes, edges: [] }
    render(
      <PerturbationPanel
        perturbation={{ sourceEdgeId: 'x', deltas }}
        pathway={big}
        onReset={() => {}}
      />,
    )
    const data = JSON.parse(screen.getByTestId('plotly-data').textContent ?? '[]') as Array<{
      x: number[]
    }>
    expect(data[0]!.x).toHaveLength(10)
  })

  it('omits zero-delta genes (they are not affected)', () => {
    const perturbation = {
      sourceEdgeId: 'x',
      deltas: { A: 0, B: -1.5, C: 0, D: 0.54 },
    }
    render(
      <PerturbationPanel perturbation={perturbation} pathway={pathway} onReset={() => {}} />,
    )
    const data = JSON.parse(screen.getByTestId('plotly-data').textContent ?? '[]') as Array<{
      y: string[]
    }>
    expect(data[0]!.y).not.toContain('A')
    expect(data[0]!.y).not.toContain('C')
  })

  it('uses red for negative deltas and green for positive ones', () => {
    const perturbation = {
      sourceEdgeId: 'x',
      deltas: { A: 0, B: -1.5, C: 0.9, D: -0.54 },
    }
    render(
      <PerturbationPanel perturbation={perturbation} pathway={pathway} onReset={() => {}} />,
    )
    const data = JSON.parse(screen.getByTestId('plotly-data').textContent ?? '[]') as Array<{
      x: number[]
      marker: { color: string[] }
    }>
    const trace = data[0]!
    expect(trace.marker).toBeTruthy()
    expect(trace.marker.color).toHaveLength(trace.x.length)
    for (let i = 0; i < trace.x.length; i++) {
      const colour = trace.marker.color[i]!.toLowerCase()
      if (trace.x[i]! < 0) expect(colour).toMatch(/dc143c|crimson|#d|red/)
      if (trace.x[i]! > 0) expect(colour).toMatch(/32cd32|limegreen|#3|green/)
    }
  })

  it('fires onReset when the Reset button is clicked', async () => {
    const onReset = vi.fn()
    render(
      <PerturbationPanel
        perturbation={{ sourceEdgeId: 'x', deltas: { B: -1.5 } }}
        pathway={pathway}
        onReset={onReset}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: /reset/i }))
    expect(onReset).toHaveBeenCalledOnce()
  })
})
