import { useCallback, useMemo } from 'react'
import CytoscapeComponent from 'react-cytoscapejs'
import type { Core, ElementDefinition, EventObject } from 'cytoscape'
import type { CheckResult, Puzzle } from '../engine/puzzle'

interface StyleRule {
  selector: string
  style: Record<string, string | number>
}

interface PerturbationProps {
  /**
   * Plain-object delta map (geneId → logFC). When present, each gene receives
   * a halo whose width and colour reflect the magnitude and sign of the
   * delta.
   */
  deltas: Record<string, number>
}

interface Props {
  puzzle: Puzzle
  lastCheck: CheckResult | null
  perturbation?: PerturbationProps | null | undefined
  /**
   * Optional click-on-edge handler. We extract the underlying pathway edge
   * id from the rendered Cytoscape element id, which has one of three
   * conventional prefixes: `kept-<id>`, `ghost-<id>`, or `placed-<id>`.
   *
   * For perturb mode (v1) we map kept and ghost edges back to the real
   * pathway edge id. Placed edges (player-drawn) are tappable, but we ignore
   * them — the perturbation engine takes a pathway-edge id, and placed
   * edges have a transient `placementId` that the engine doesn't know
   * about. A future iteration could resolve placements to the matching
   * hidden edge before calling `propagate`.
   */
  onEdgeClick?: ((edgeId: string) => void) | undefined
}

type EdgeState = 'kept' | 'placed' | 'correct' | 'wrong' | 'ghost'

function buildElements(puzzle: Puzzle, lastCheck: CheckResult | null): ElementDefinition[] {
  const nodes: ElementDefinition[] = puzzle.pathway.genes.map((g) => ({
    data: { id: g.id, label: g.symbol, title: g.label },
  }))

  const keptEdges: ElementDefinition[] = puzzle.keptEdges.map((e) => ({
    data: {
      id: `kept-${e.id}`,
      source: e.regulator,
      target: e.target,
      kind: e.kind,
      state: 'kept' satisfies EdgeState,
    },
  }))

  const correctIds = new Set(lastCheck?.correct.map((p) => p.placementId) ?? [])
  const wrongIds = new Set(lastCheck?.wrong.map((p) => p.placementId) ?? [])
  const placedEdges: ElementDefinition[] = puzzle.placements.map((p) => {
    let state: EdgeState = 'placed'
    if (correctIds.has(p.placementId)) state = 'correct'
    else if (wrongIds.has(p.placementId)) state = 'wrong'
    return {
      data: {
        id: `placed-${p.placementId}`,
        source: p.regulator,
        target: p.target,
        kind: p.kind,
        state,
      },
    }
  })

  // Ghost edges: a hidden edge that has been revealed via hint but not yet
  // matched by a placement. Render as a dashed gray slot the player can fill.
  const placementSig = new Set(
    puzzle.placements.map((p) => `${p.regulator}|${p.target}|${p.kind}`),
  )
  const ghostEdges: ElementDefinition[] = puzzle.revealedHints
    .filter((e) => !placementSig.has(`${e.regulator}|${e.target}|${e.kind}`))
    .map((e) => ({
      data: {
        id: `ghost-${e.id}`,
        source: e.regulator,
        target: e.target,
        kind: e.kind,
        state: 'ghost' satisfies EdgeState,
      },
    }))

  return [...nodes, ...keptEdges, ...ghostEdges, ...placedEdges]
}

const baseStylesheet: StyleRule[] = [
  {
    selector: 'node',
    style: {
      label: 'data(label)',
      'text-valign': 'center',
      'text-halign': 'center',
      'background-color': '#f4f3ec',
      'border-width': 1,
      'border-color': '#aa3bff',
      color: '#08060d',
      'font-size': 14,
      shape: 'round-rectangle',
      width: 'label',
      height: 32,
      padding: '8px',
    },
  },
  {
    selector: 'edge',
    style: {
      'curve-style': 'bezier',
      'target-arrow-shape': 'triangle',
      width: 2,
      'line-color': '#6b6375',
      'target-arrow-color': '#6b6375',
    },
  },
  {
    selector: 'edge[kind = "inhibitory"]',
    style: {
      'target-arrow-shape': 'tee',
      'line-color': '#dc143c',
      'target-arrow-color': '#dc143c',
    },
  },
  {
    selector: 'edge[state = "placed"]',
    style: {
      'line-style': 'dashed',
      'line-color': '#aa3bff',
      'target-arrow-color': '#aa3bff',
    },
  },
  {
    selector: 'edge[state = "correct"]',
    style: {
      'line-color': '#32cd32',
      'target-arrow-color': '#32cd32',
    },
  },
  {
    selector: 'edge[state = "wrong"]',
    style: {
      'line-color': '#dc143c',
      'target-arrow-color': '#dc143c',
      'line-style': 'dotted',
    },
  },
  {
    selector: 'edge[state = "ghost"]',
    style: {
      'line-style': 'dashed',
      'line-color': '#9a93a8',
      'target-arrow-color': '#9a93a8',
      opacity: 0.7,
    },
  },
]

/**
 * Resolve the underlying pathway edge id from a Cytoscape element id.
 *
 * Returns null for placed edges — see the comment on `Props.onEdgeClick`.
 * Exported for the tap handler (private to the file, not the module API).
 */
function resolveEdgeId(cytoscapeId: string): string | null {
  if (cytoscapeId.startsWith('kept-')) return cytoscapeId.slice('kept-'.length)
  if (cytoscapeId.startsWith('ghost-')) return cytoscapeId.slice('ghost-'.length)
  return null
}

export function PathwayBoard({ puzzle, lastCheck, perturbation, onEdgeClick }: Props) {
  const elements = useMemo(() => buildElements(puzzle, lastCheck), [puzzle, lastCheck])

  // Build per-node perturbation styles. Cytoscape stylesheets can't easily
  // read array-valued data into continuous mapping functions, so we generate
  // one rule per affected node with explicit border width and colour.
  const stylesheet = useMemo<StyleRule[]>(() => {
    if (!perturbation) return baseStylesheet
    const extras: StyleRule[] = []
    for (const [geneId, delta] of Object.entries(perturbation.deltas)) {
      if (delta === 0) continue
      // Scale 0 → 12 px halo for typical deltas in the [0, 2] range.
      const haloWidth = Math.min(12, 2 + Math.abs(delta) * 4)
      const haloColour = delta < 0 ? '#dc143c' : '#32cd32'
      extras.push({
        selector: `node[id = "${geneId}"]`,
        style: {
          'border-width': haloWidth,
          'border-color': haloColour,
        },
      })
    }
    return [...baseStylesheet, ...extras]
  }, [perturbation])

  const onCy = useCallback(
    (cy: Core) => {
      if (!onEdgeClick) return
      // Defensive: remove any previously registered handlers before binding,
      // so re-renders don't stack listeners.
      cy.removeListener('tap', 'edge')
      cy.on('tap', 'edge', (evt: EventObject) => {
        const elem = evt.target as unknown as { id: () => string }
        const cytoscapeId = elem.id()
        const resolved = resolveEdgeId(cytoscapeId)
        if (resolved) onEdgeClick(resolved)
      })
    },
    [onEdgeClick],
  )

  return (
    <div className="pathway-board" data-testid="pathway-board">
      <CytoscapeComponent
        elements={elements}
        style={{ width: '100%', height: '480px' }}
        stylesheet={stylesheet}
        layout={{ name: 'breadthfirst', directed: true, padding: 30, spacingFactor: 1.2 }}
        cy={onCy}
      />
    </div>
  )
}
