import { useMemo } from 'react'
import CytoscapeComponent from 'react-cytoscapejs'
import type { ElementDefinition } from 'cytoscape'
import type { CheckResult, Puzzle } from '../engine/puzzle'

interface StyleRule {
  selector: string
  style: Record<string, string | number>
}

interface Props {
  puzzle: Puzzle
  lastCheck: CheckResult | null
}

type EdgeState = 'kept' | 'placed' | 'correct' | 'wrong'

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

  return [...nodes, ...keptEdges, ...placedEdges]
}

const stylesheet: StyleRule[] = [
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
]

export function PathwayBoard({ puzzle, lastCheck }: Props) {
  const elements = useMemo(() => buildElements(puzzle, lastCheck), [puzzle, lastCheck])
  return (
    <div className="pathway-board" data-testid="pathway-board">
      <CytoscapeComponent
        elements={elements}
        style={{ width: '100%', height: '480px' }}
        stylesheet={stylesheet}
        layout={{ name: 'breadthfirst', directed: true, padding: 30, spacingFactor: 1.2 }}
      />
    </div>
  )
}
