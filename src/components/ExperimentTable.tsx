import { formatChange, readingMatches } from '../engine/expression'
import { type Fit, type Puzzle } from '../engine/puzzle'
import { changeTint } from './changeColour'

interface Props {
  puzzle: Puzzle
  fit: Fit
  selected: string | null
  onGeneTap: (geneId: string) => void
  /** The knockout drawn in the figure. */
  shown: string | null
  onShow: (geneId: string) => void
}

/** Every experiment side by side, as a heatmap of log2 changes. */
export function ExperimentTable({ puzzle, fit, selected, onGeneTap, shown, onShow }: Props) {
  const { pathway, geneOrder, knockouts, readings, links } = puzzle
  const gene = new Map(pathway.genes.map((g) => [g.id, g]))
  // A half-drawn map predicts little, so it is only held against the data once complete.
  const complete = links.length === pathway.edges.length
  if (knockouts.length === 0) return null
  return (
    <section className="card experiments" aria-label="all experiments">
      <h3>All experiments</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Knockout</th>
              {geneOrder.map((id) => (
                <th key={id} scope="col">
                  <button
                    type="button"
                    className="gene"
                    aria-pressed={selected === id}
                    title={gene.get(id)!.label}
                    onClick={() => onGeneTap(id)}
                  >
                    {gene.get(id)!.symbol}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {knockouts.map((ko) => (
              <tr key={ko} data-shown={shown === ko}>
                <th scope="row">
                  <button type="button" aria-pressed={shown === ko} onClick={() => onShow(ko)}>
                    {gene.get(ko)!.notAGene ? `no ${gene.get(ko)!.symbol}` : `${gene.get(ko)!.symbol} KO`}
                  </button>
                </th>
                {geneOrder.map((id) => {
                  if (id === ko) {
                    return (
                      <td key={id} className="knocked">
                        KO
                      </td>
                    )
                  }
                  const change = readings[ko]![id]!
                  const mine = fit.predicted[ko]?.[id]
                  const off = complete && mine !== undefined && !readingMatches(mine, change)
                  return (
                    <td
                      key={id}
                      style={{ background: changeTint(change) }}
                      className={change === 0 ? 'still' : undefined}
                      title={off ? `Your map predicts ${formatChange(mine)}` : undefined}
                    >
                      {formatChange(change)}
                      {off ? <span className="off" aria-label={`your map predicts ${formatChange(mine)}`}>≠</span> : null}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">
        log₂ change against control: −1 is half, −2 a quarter, +1 double.
        {complete ? ' ≠ marks a reading your finished map does not predict.' : ''}
      </p>
    </section>
  )
}
