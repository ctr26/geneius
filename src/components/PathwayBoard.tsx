import { useCallback, useEffect, useMemo, useRef } from 'react'
import CytoscapeComponent from 'react-cytoscapejs'
import type { Core, ElementDefinition, EventObject } from 'cytoscape'
import { DOWN, UP } from './changeColour'
import type { Profile } from '../engine/expression'
import type { Puzzle } from '../engine/puzzle'

interface StyleRule {
  selector: string
  style: Record<string, string | number>
}

interface Props {
  puzzle: Puzzle
  solved: boolean
  selected: string | null
  /** The knockout whose effect is drawn on the genes. */
  profile: Profile | null
  onGeneTap: (geneId: string) => void
}

const baseStylesheet: StyleRule[] = [
  {
    selector: 'node',
    style: {
      label: 'data(label)',
      'text-valign': 'center',
      'text-halign': 'center',
      'background-color': '#ffffff',
      'border-width': 1,
      'border-color': '#9aa5b4',
      color: '#1b2330',
      'font-style': 'italic',
      'font-size': 13,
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
      'line-color': '#1b2330',
      'target-arrow-color': '#1b2330',
    },
  },
  {
    selector: 'edge[kind = "inhibitory"]',
    style: { 'target-arrow-shape': 'tee', 'line-style': 'dashed' },
  },
]

export function PathwayBoard({ puzzle, solved, selected, profile, onGeneTap }: Props) {
  const { pathway, geneOrder, links } = puzzle

  const elements = useMemo<ElementDefinition[]>(() => {
    const symbol = new Map(pathway.genes.map((g) => [g.id, g.symbol]))
    return [
      ...geneOrder.map((id) => ({ data: { id, label: symbol.get(id) } })),
      ...links.map((l) => ({
        data: {
          id: `${l.regulator}>${l.target}:${l.kind}`,
          source: l.regulator,
          target: l.target,
          kind: l.kind,
        },
      })),
    ]
  }, [pathway, geneOrder, links])

  // A ring gives nothing away and stays put while the player draws. The real
  // top-to-bottom order only appears once the pathway is solved.
  const layout = useMemo(
    () =>
      solved
        ? { name: 'breadthfirst', directed: true, padding: 20, spacingFactor: 1.2 }
        : { name: 'circle', padding: 12, spacingFactor: 0.8 },
    [solved],
  )

  const stylesheet = useMemo<StyleRule[]>(() => {
    const extras: StyleRule[] = []
    for (const [id, change] of Object.entries(profile ?? {})) {
      if (change === 0) continue
      extras.push({
        selector: `node[id = "${id}"]`,
        style: {
          'border-width': Math.min(10, 2 + Math.abs(change) * 2),
          'border-color': change < 0 ? DOWN : UP,
        },
      })
    }
    if (selected) {
      extras.push({
        selector: `node[id = "${selected}"]`,
        style: { 'background-color': '#fde725', 'border-color': '#1b2330' },
      })
    }
    return [...baseStylesheet, ...extras]
  }, [profile, selected])

  const tap = useRef(onGeneTap)
  useEffect(() => {
    tap.current = onGeneTap
  }, [onGeneTap])
  const registered = useRef<Core | null>(null)
  const onCy = useCallback((cy: Core) => {
    if (registered.current === cy) return
    registered.current = cy
    cy.on('tap', 'node', (evt: EventObject) => {
      tap.current((evt.target as unknown as { id: () => string }).id())
    })
  }, [])

  return (
    <div
      className="pathway-board"
      data-testid="pathway-board"
      // Cytoscape remembers where the board is on the page. Opening the help above
      // moves the board without it noticing, and then every tap misses.
      onPointerDownCapture={() => registered.current?.resize()}
    >
      <CytoscapeComponent
        elements={elements}
        style={{ width: '100%', height: '100%' }}
        stylesheet={stylesheet}
        layout={layout}
        cy={onCy}
      />
    </div>
  )
}
