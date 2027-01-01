import { useState } from 'react'
import type { EdgeKind } from '../data/types'
import type { Link } from '../engine/expression'
import { isHint, isRuledOut, type Pair, type Puzzle } from '../engine/puzzle'

type Tool = EdgeKind | 'cross'

interface Props {
  puzzle: Puzzle
  locked: boolean
  selected: string | null
  onLink: (link: Link) => void
  onCross: (pair: Pair) => void
  onErase: (pair: Pair) => void
}

const TOOLS: { tool: Tool; mark: string; name: string }[] = [
  { tool: 'activating', mark: '→', name: 'activates' },
  { tool: 'inhibitory', mark: '⊣', name: 'inhibits' },
  { tool: 'cross', mark: '×', name: 'no link' },
]

/**
 * The player's notebook: one square for every "row gene acts on column gene".
 * Marking a square with a link draws it on the map; a cross is only a note.
 */
export function DeductionGrid({ puzzle, locked, selected, onLink, onCross, onErase }: Props) {
  const { pathway, geneOrder, links } = puzzle
  const [tool, setTool] = useState<Tool>('activating')
  const symbol = (id: string) => pathway.genes.find((g) => g.id === id)!.symbol

  function mark(pair: Pair, current: Tool | null) {
    if (current === tool) onErase(pair)
    else if (tool === 'cross') onCross(pair)
    else onLink({ ...pair, kind: tool })
  }

  return (
    <div className="grid-wrap">
      {locked ? null : (
        <div className="tools" role="group" aria-label="mark squares with">
          {TOOLS.map((t) => (
            <button key={t.tool} type="button" aria-pressed={tool === t.tool} onClick={() => setTool(t.tool)}>
              <span className={`mark mark-${t.tool}`}>{t.mark}</span> {t.name}
            </button>
          ))}
        </div>
      )}
      <div className="table-scroll">
        <table className="deduction" aria-label="links grid">
          <thead>
            <tr>
              <th className="corner">
                <span>acts on →</span>
              </th>
              {geneOrder.map((id) => (
                <th key={id} scope="col" data-selected={selected === id}>
                  <span className="gene">{symbol(id)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {geneOrder.map((regulator) => (
              <tr key={regulator}>
                <th scope="row" data-selected={selected === regulator}>
                  <span className="gene">{symbol(regulator)}</span>
                </th>
                {geneOrder.map((target) => {
                  if (target === regulator) return <td key={target} className="self" />
                  const pair = { regulator, target }
                  const link = links.find((l) => l.regulator === regulator && l.target === target)
                  const current: Tool | null = link ? link.kind : isRuledOut(puzzle, pair) ? 'cross' : null
                  const given = isHint(puzzle, pair)
                  const state = TOOLS.find((t) => t.tool === current)
                  return (
                    <td key={target}>
                      <button
                        type="button"
                        className={`square mark-${current ?? 'blank'}`}
                        data-given={given}
                        disabled={locked || given}
                        aria-label={`${symbol(regulator)} on ${symbol(target)}: ${state?.name ?? 'blank'}`}
                        onClick={() => mark(pair, current)}
                      >
                        {state?.mark ?? ''}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
