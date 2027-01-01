import { useMemo } from 'react'
import { controlLevels, readingMatches } from '../engine/expression'
import { type Fit, type Puzzle } from '../engine/puzzle'
import { changeTint } from './changeColour'

interface Props {
  puzzle: Puzzle
  fit: Fit
  selected: string | null
  onGeneTap: (geneId: string) => void
  /** Knockout column currently drawn on the board. */
  shown: string | null
  onShow: (geneId: string) => void
}

function signed(change: number): string {
  if (change === 0) return '0'
  return `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(2)}`
}

export function ExpressionTable({ puzzle, fit, selected, onGeneTap, shown, onShow }: Props) {
  const { pathway, geneOrder, knockouts, readings, links } = puzzle
  const control = useMemo(() => controlLevels(pathway), [pathway])
  // Newest first, so the latest result is on screen without scrolling on a phone.
  const runs = [...knockouts].reverse()
  const gene = new Map(pathway.genes.map((g) => [g.id, g]))

  return (
    <section className="expression" aria-label="gene expression">
      <h3>Gene expression</h3>
      <div className="expression-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Gene</th>
              <th scope="col">Control</th>
              {runs.map((ko) => (
                <th key={ko} scope="col">
                  <button type="button" aria-pressed={shown === ko} onClick={() => onShow(ko)}>
                    {gene.get(ko)!.notAGene ? 'no ' : ''}
                    {gene.get(ko)!.symbol}
                    {gene.get(ko)!.notAGene ? '' : ' KO'}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {geneOrder.map((id) => (
              <tr key={id}>
                <th scope="row">
                  <button
                    type="button"
                    aria-pressed={selected === id}
                    title={gene.get(id)!.label}
                    onClick={() => onGeneTap(id)}
                  >
                    {gene.get(id)!.symbol}
                  </button>
                </th>
                <td>{control[id]}</td>
                {runs.map((ko) => {
                  const change = readings[ko]![id]!
                  const mine = fit.predicted[ko]?.[id]
                  const off =
                    links.length > 0 && mine !== undefined && !readingMatches(mine, change)
                  return (
                    <td key={ko} style={{ background: changeTint(change) }}>
                      <strong>{signed(change)}</strong>
                      <small>{Math.round(control[id]! * 2 ** change)}</small>
                      {off ? <small className="off">map: {signed(mine)}</small> : null}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {knockouts.length === 0 ? (
        <p>This is the untreated control. Knock a gene out to see what it changes.</p>
      ) : (
        <p>
          Bold: log₂ change against control (−1 is half, +1 is double). Below it: the new level.
          {links.length > 0 ? ' “map” is what your links predict, where that differs.' : ''}
        </p>
      )}
    </section>
  )
}
