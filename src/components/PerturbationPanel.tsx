import { useMemo } from 'react'
import PlotModule from 'react-plotly.js'
import type { PathwayGraph } from '../data/types'
import type { PerturbationState } from '../store/puzzleStore'

// react-plotly.js is CommonJS: the production bundle hands back the module
// object, not the component, and rendering that crashes the page.
const Plot = (PlotModule as unknown as { default?: typeof PlotModule }).default ?? PlotModule

interface Props {
  perturbation: PerturbationState | null
  pathway: PathwayGraph
  onReset: () => void
}

const NEG = '#dc143c' // crimson — gene downregulated
const POS = '#32cd32' // limegreen — gene upregulated

interface Ranked {
  geneId: string
  symbol: string
  delta: number
}

function rankedDeltas(
  perturbation: PerturbationState,
  pathway: PathwayGraph,
  limit = 10,
): Ranked[] {
  const symbolFor = new Map(pathway.genes.map((g) => [g.id, g.symbol]))
  const entries: Ranked[] = []
  for (const [geneId, delta] of Object.entries(perturbation.deltas)) {
    if (delta === 0) continue
    entries.push({ geneId, symbol: symbolFor.get(geneId) ?? geneId, delta })
  }
  entries.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  return entries.slice(0, limit)
}

export function PerturbationPanel({ perturbation, pathway, onReset }: Props) {
  const ranked = useMemo(
    () => (perturbation ? rankedDeltas(perturbation, pathway) : []),
    [perturbation, pathway],
  )

  if (!perturbation) {
    return (
      <section className="perturbation-panel" data-testid="perturbation-panel">
        <h3>Perturb mode</h3>
        <p className="perturbation-hint">
          Click an edge on the board to cut it and see the cascade.
        </p>
      </section>
    )
  }

  const cut = pathway.edges.find((e) => e.id === perturbation.sourceEdgeId)
  const symbol = (id: string) => pathway.genes.find((g) => g.id === id)?.symbol ?? id
  const cutLabel = cut
    ? `${symbol(cut.regulator)} ${cut.kind === 'inhibitory' ? '⊣' : '→'} ${symbol(cut.target)}`
    : perturbation.sourceEdgeId

  // Plotly draws horizontal bar charts bottom-to-top, so to put the largest
  // |delta| at the visual top we feed the data in ASCENDING order. The trace
  // arrays therefore go smallest |delta| first.
  const ordered = [...ranked].reverse()
  const xs = ordered.map((r) => Number(r.delta.toFixed(3)))
  const ys = ordered.map((r) => r.symbol)
  const colours = ordered.map((r) => (r.delta < 0 ? NEG : POS))

  return (
    <section className="perturbation-panel" data-testid="perturbation-panel">
      <header className="perturbation-header">
        <h3>Cascade preview</h3>
        <p className="perturbation-sub">
          Top affected genes after cutting <code>{cutLabel}</code>.
        </p>
      </header>
      <Plot
        data={[
          {
            type: 'bar',
            orientation: 'h',
            x: xs,
            y: ys,
            marker: { color: colours },
            hovertemplate: '%{y}: logFC %{x:.2f}<extra></extra>',
          },
        ]}
        layout={{
          autosize: true,
          height: Math.max(180, 28 * Math.max(1, ys.length) + 60),
          margin: { l: 60, r: 16, t: 8, b: 32 },
          xaxis: {
            title: { text: 'logFC' },
            zeroline: true,
            zerolinecolor: '#a499b8',
          },
          yaxis: { automargin: true },
          paper_bgcolor: 'transparent',
          plot_bgcolor: 'transparent',
          font: { color: '#8b8696' },
        }}
        config={{ displayModeBar: false, responsive: true }}
        style={{ width: '100%' }}
        useResizeHandler
      />
      <button
        type="button"
        onClick={onReset}
        className="perturbation-reset"
        aria-label="reset perturbation"
      >
        Reset perturbation
      </button>
    </section>
  )
}
