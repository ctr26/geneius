import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ExpressionTable } from '../components/ExpressionTable'
import { HUD } from '../components/HUD'
import { PathwayBoard } from '../components/PathwayBoard'
import { findPathway, loadPathwayCollection } from '../data/loader'
import type { EdgeKind } from '../data/types'
import { countPossibleMaps } from '../engine/identify'
import { fitToData, linkCount, type Puzzle as PuzzleModel } from '../engine/puzzle'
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

function Bench({ puzzle }: { puzzle: PuzzleModel }) {
  const { pathway, geneOrder, readings, knockouts } = puzzle
  const { lastWrong, win, knockOut, link, unlink, clearLinks, hint, check } = usePuzzleStore()
  const recordWin = useProgressStore((s) => s.recordWin)
  const [selected, setSelected] = useState<string | null>(null)
  const [kind, setKind] = useState<EdgeKind>('activating')
  const [shown, setShown] = useState<string | null>(null)
  const [winDismissed, setWinDismissed] = useState(false)

  const fit = useMemo(() => fitToData(puzzle), [puzzle])
  const needed = linkCount(puzzle)
  const possibleMaps = useMemo(
    () => countPossibleMaps(geneOrder, readings, needed),
    [geneOrder, readings, needed],
  )

  function handleGeneTap(id: string) {
    if (selected === null || win) {
      setSelected(selected === id ? null : id)
      return
    }
    if (selected !== id) link({ regulator: selected, target: id, kind })
    setSelected(null)
  }

  function handleKnockOut(id: string) {
    knockOut(id)
    setShown(id)
    setSelected(null)
  }

  function handleCheck() {
    const result = check()
    setSelected(null)
    if (result) recordWin(pathway.id, result.stars)
  }

  function handleExplore() {
    setWinDismissed(true)
    // On a phone the board is above the Check button, so bring it back.
    window.scrollTo({ top: 0 })
  }

  const gene = pathway.genes.find((g) => g.id === selected)

  return (
    <main className="puzzle-page">
      <nav className="puzzle-nav">
        <Link to="/">← Levels</Link>
      </nav>
      <header className="puzzle-header">
        <h2>{pathway.name}</h2>
        <p>
          {win
            ? pathway.description
            : `${needed} links are hidden. Knock genes out, read what changes and draw the map. Each link passes on half of a change; an inhibiting link flips its sign.`}
        </p>
        <details>
          <summary>How to read the data</summary>
          <ul>
            <li>In this model a knockout counts as a change of −4, a sixteenth of the control level.</li>
            <li>
              Each link passes half of that change to the next gene. An activating link (→) keeps
              the sign; an inhibiting link (⊣) flips it. So −4 becomes −2 or +2, then ±1, and so on.
            </li>
            <li>If several links reach a gene, their effects add up.</li>
            <li>A gene that does not change is not downstream of the one you knocked out.</li>
          </ul>
          <p>
            The pathways are real. The numbers come from this simple model, not from an experiment,
            and “expression” stands in for how active each gene is.
          </p>
        </details>
      </header>
      <div className="puzzle-grid">
        <div className="bench">
          <PathwayBoard
            puzzle={puzzle}
            solved={win !== null}
            selected={selected}
            profile={shown ? (readings[shown] ?? null) : null}
            onGeneTap={handleGeneTap}
          />
          <section className="bench-bar" aria-label="actions">
            {gene ? (
              <>
                <p>
                  <strong>{gene.symbol}</strong> {gene.label}
                </p>
                <div>
                  <button
                    type="button"
                    className="knockout"
                    onClick={() => handleKnockOut(gene.id)}
                  >
                    {knockouts.includes(gene.id)
                      ? 'Show its knockout'
                      : gene.notAGene
                        ? `Remove ${gene.symbol}`
                        : `Knock out ${gene.symbol}`}
                  </button>
                  {win ? null : (
                    <>
                      <span>or tap a gene that it</span>
                      <button
                        type="button"
                        aria-pressed={kind === 'activating'}
                        onClick={() => setKind('activating')}
                      >
                        → activates
                      </button>
                      <button
                        type="button"
                        aria-pressed={kind === 'inhibitory'}
                        onClick={() => setKind('inhibitory')}
                      >
                        ⊣ inhibits
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <p>
                {win
                  ? 'Tap a gene to knock it out and watch the finished pathway respond.'
                  : 'Tap a gene to knock it out, or to draw a link from it.'}
              </p>
            )}
          </section>
          <ExpressionTable
            puzzle={puzzle}
            fit={fit}
            selected={selected}
            onGeneTap={handleGeneTap}
            shown={shown}
            onShow={(id) => setShown(shown === id ? null : id)}
          />
        </div>
        <HUD
          puzzle={puzzle}
          fit={fit}
          possibleMaps={possibleMaps}
          lastWrong={lastWrong}
          win={win}
          onCheck={handleCheck}
          onHint={hint}
          onClear={clearLinks}
          onLink={link}
          onUnlink={unlink}
        />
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
            <Link to="/">Pick the next puzzle →</Link>
          </div>
        </div>
      ) : null}
    </main>
  )
}
