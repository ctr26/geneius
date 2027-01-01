import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DeductionGrid } from '../components/DeductionGrid'
import { ExperimentTable } from '../components/ExperimentTable'
import { ExpressionFigure, type FigureMode } from '../components/ExpressionFigure'
import { PathwayBoard } from '../components/PathwayBoard'
import { findPathway, loadPathwayCollection } from '../data/loader'
import { analyse } from '../engine/identify'
import { fitToData, linkCount, parFor, spent, type Puzzle as PuzzleModel } from '../engine/puzzle'
import { useProgressStore } from '../store/progressStore'
import { usePuzzleStore } from '../store/puzzleStore'

export function Puzzle() {
  const pathwayId = useParams<{ id: string }>().id ?? ''
  const [loadError, setLoadError] = useState<string | null>(null)
  const puzzle = usePuzzleStore((s) => s.puzzle)
  const start = usePuzzleStore((s) => s.start)
  const leave = usePuzzleStore((s) => s.leave)

  useEffect(() => {
    let alive = true
    loadPathwayCollection()
      .then((collection) => {
        if (alive) start(findPathway(collection, pathwayId))
      })
      .catch((err) => {
        if (alive) setLoadError(err instanceof Error ? err.message : 'Unknown error')
      })
    return () => {
      alive = false
      leave()
    }
  }, [pathwayId, start, leave])

  if (loadError) {
    return (
      <main className="puzzle-page error">
        <h1>Couldn't load the puzzle</h1>
        <p>{loadError}</p>
        <Link to="/">Back to level select</Link>
      </main>
    )
  }
  if (!puzzle || puzzle.pathway.id !== pathwayId) {
    return (
      <main className="puzzle-page">
        <p>Loading puzzle…</p>
      </main>
    )
  }
  return <Bench key={pathwayId} puzzle={puzzle} />
}

const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', compactDisplay: 'long' })

function Bench({ puzzle }: { puzzle: PuzzleModel }) {
  const { pathway, geneOrder, readings, knockouts, links } = puzzle
  const { lastWrong, win, deduction, knockOut, link, cross, erase, clearLinks, hint, check } =
    usePuzzleStore()
  const recordWin = useProgressStore((s) => s.recordWin)
  const [selected, setSelected] = useState<string | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const [mode, setMode] = useState<FigureMode>('cells')
  const [winDismissed, setWinDismissed] = useState(false)

  const fit = useMemo(() => fitToData(puzzle), [puzzle])
  const needed = linkCount(puzzle)
  const analysis = useMemo(() => analyse(geneOrder, readings, needed), [geneOrder, readings, needed])

  function handleGeneTap(id: string) {
    setSelected(selected === id ? null : id)
  }

  function handleKnockOut(id: string) {
    knockOut(id)
    setShown(id)
    setSelected(null)
  }

  function handleCheck() {
    const result = check()
    if (result) recordWin(pathway.id, result.stars)
  }

  function handleExplore() {
    setWinDismissed(true)
    window.scrollTo({ top: 0 })
  }

  const gene = pathway.genes.find((g) => g.id === selected)
  const shownGene = pathway.genes.find((g) => g.id === shown)
  const used = win ? win.spent : spent(puzzle)

  return (
    <main className="puzzle-page">
      <header className="puzzle-header">
        <Link to="/" className="back">
          ‹ Levels
        </Link>
        <h2>{pathway.name}</h2>
        <dl className="stats">
          <div>
            <dt>Experiments</dt>
            <dd>
              <span data-testid="spent">{used}</span>
              <small> of {parFor(pathway)} for ★★★</small>
            </dd>
          </div>
          <div>
            <dt>Maps that fit the data</dt>
            <dd data-testid="possible">{compact.format(analysis.maps)}</dd>
          </div>
        </dl>
      </header>
      <p className="brief">
        {win
          ? pathway.description
          : `${needed} links between these genes are hidden. Knock genes out, read what moves, and reason out each link.`}
      </p>
      <details className="rules">
        <summary>How to reason</summary>
        <ol>
          <li>
            <strong>A knockout drops its gene by 4</strong> on the log₂ scale: a sixteenth of control.
          </li>
          <li>
            <strong>Each link passes on half.</strong> An activating link (→) keeps the direction, an
            inhibiting link (⊣) flips it. So a direct target moves by 2, the gene after it by 1, then
            ½, and so on.
          </li>
          <li>
            <strong>Several regulators add up.</strong> A gene’s change is half of each regulator’s
            change, summed.
          </li>
          <li>
            <strong>No change, no path.</strong> A gene that stays put is not downstream of the
            knockout, so nothing that moved acts on it.
          </li>
        </ol>
        <p>
          For each gene, ask whose change, halved, explains its own in every experiment. Cross out
          what the data rules out in the notebook, and the links that are left draw themselves.
        </p>
        <p className="small">
          The pathways are real. The numbers come from this simple model, not from an experiment, and
          the scatter in the plots is for show: the number under each gene is exact.
        </p>
      </details>

      <div className="puzzle-grid">
        <div className="column">
          <section className="card crispr" aria-label="CRISPR">
            <h3>Knock a gene out</h3>
            <div className="chips">
              {geneOrder.map((id) => {
                const g = pathway.genes.find((x) => x.id === id)!
                return (
                  <button
                    key={id}
                    type="button"
                    className="gene chip"
                    aria-pressed={selected === id}
                    data-done={knockouts.includes(id)}
                    onClick={() => handleGeneTap(id)}
                  >
                    {g.symbol}
                  </button>
                )
              })}
            </div>
            <div className="crispr-action">
              {gene ? (
                <>
                  <p>
                    <span className="gene">{gene.symbol}</span> {gene.label}
                  </p>
                  <button type="button" className="primary" onClick={() => handleKnockOut(gene.id)}>
                    {knockouts.includes(gene.id)
                      ? 'Show its knockout'
                      : gene.notAGene
                        ? `Remove ${gene.symbol}`
                        : `Knock out ${gene.symbol}`}
                  </button>
                </>
              ) : (
                <p>Pick a gene. Each new knockout costs one experiment.</p>
              )}
            </div>
          </section>

          <section className="card" aria-label="gene expression">
            <div className="figure-head">
              <h3>
                {shownGene
                  ? shownGene.notAGene
                    ? `Without ${shownGene.symbol}`
                    : `${shownGene.symbol} knockout`
                  : 'Untreated control'}
              </h3>
              <div className="tabs" role="group" aria-label="show the data as">
                <button type="button" aria-pressed={mode === 'cells'} onClick={() => setMode('cells')}>
                  Single cells
                </button>
                <button type="button" aria-pressed={mode === 'bulk'} onClick={() => setMode('bulk')}>
                  Bulk
                </button>
              </div>
            </div>
            <ExpressionFigure
              puzzle={puzzle}
              knockout={shown}
              mode={mode}
              selected={selected}
              onGeneTap={handleGeneTap}
            />
            <p className="caption">
              {mode === 'cells'
                ? 'Each dot is one cell, coloured by expression; n.d. is not detected. '
                : 'Bars are the mean of three replicates (dots). '}
              {shown
                ? mode === 'cells'
                  ? 'Left strip control, right strip knockout; the line marks the gene’s level. The number is the log₂ change.'
                  : 'Grey dots are control. The number is the log₂ change.'
                : 'Nothing is knocked out yet, so every gene sits at its control level.'}
            </p>
          </section>

          <ExperimentTable
            puzzle={puzzle}
            fit={fit}
            selected={selected}
            onGeneTap={handleGeneTap}
            shown={shown}
            onShow={setShown}
          />
        </div>

        <div className="column">
          <section className="card notebook" aria-label="notebook">
            <h3>
              Notebook
              <small>
                {links.length} of {needed} links
              </small>
            </h3>
            <DeductionGrid
              puzzle={puzzle}
              locked={win !== null}
              selected={selected}
              onLink={link}
              onCross={cross}
              onErase={erase}
            />
            {win ? null : (
              <>
                <div className="actions">
                  <button
                    type="button"
                    className="primary"
                    onClick={handleCheck}
                    disabled={links.length !== needed}
                  >
                    Check
                  </button>
                  <button type="button" onClick={() => hint(analysis)}>
                    Show me a step
                  </button>
                  <button type="button" onClick={clearLinks} disabled={links.length === 0}>
                    Clear links
                  </button>
                </div>
                <p role="status" className="note">
                  {links.length > needed
                    ? `Too many links: remove ${links.length - needed} to check.`
                    : lastWrong !== null
                      ? `Not yet: ${lastWrong} of ${needed} links are right.`
                      : links.length === needed && fit.total > 0
                        ? `Your map explains ${fit.matched} of ${fit.total} readings.`
                        : analysis.maps === 1
                          ? 'Only one map fits your data now. Everything you need is on the page.'
                          : 'A step or a wrong check costs one experiment.'}
                </p>
                {deduction ? (
                  <p className="deduction-note" data-testid="deduction">
                    {deduction.reason}
                  </p>
                ) : null}
              </>
            )}
          </section>
          <section className="card" aria-label="pathway map">
            <h3>{win ? 'The pathway' : 'Your map so far'}</h3>
            <PathwayBoard
              puzzle={puzzle}
              solved={win !== null}
              selected={selected}
              profile={shown ? (readings[shown] ?? null) : null}
              onGeneTap={handleGeneTap}
            />
          </section>
        </div>
      </div>
      {win && !winDismissed ? (
        <div role="dialog" aria-label="solved" className="win-modal">
          <h2>Pathway solved</h2>
          <p className="win-stars" data-testid="win-stars" aria-label={`${win.stars} of 3 stars`}>
            {'★'.repeat(win.stars)}
            {'☆'.repeat(3 - win.stars)}
          </p>
          <p>
            {win.spent} {win.spent === 1 ? 'experiment' : 'experiments'} used.
          </p>
          <p className="win-biology">{pathway.description}</p>
          <div className="win-actions">
            <button type="button" onClick={handleExplore}>
              Explore this pathway
            </button>
            <Link to="/" className="primary">
              Pick the next puzzle
            </Link>
          </div>
        </div>
      ) : null}
    </main>
  )
}
