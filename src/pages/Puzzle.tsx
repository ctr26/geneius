import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GenePalette } from '../components/GenePalette'
import { HUD } from '../components/HUD'
import { PathwayBoard } from '../components/PathwayBoard'
import { findPathway, loadPathwayCollection } from '../data/loader'
import type { PathwayGraph } from '../data/types'
import { useProgressStore } from '../store/progressStore'
import { usePuzzleStore } from '../store/puzzleStore'

export function Puzzle() {
  const params = useParams<{ id: string }>()
  const pathwayId = params.id ?? ''
  const [pathway, setPathway] = useState<PathwayGraph | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const puzzle = usePuzzleStore((s) => s.puzzle)
  const lastCheck = usePuzzleStore((s) => s.lastCheck)
  const start = usePuzzleStore((s) => s.start)
  const place = usePuzzleStore((s) => s.place)
  const check = usePuzzleStore((s) => s.check)
  const reset = usePuzzleStore((s) => s.reset)
  const markCleared = useProgressStore((s) => s.markCleared)

  useEffect(() => {
    let alive = true
    loadPathwayCollection()
      .then((collection) => {
        if (!alive) return
        try {
          const match = findPathway(collection, pathwayId)
          setPathway(match)
          start(match)
        } catch (err) {
          setLoadError(err instanceof Error ? err.message : 'Unknown error')
        }
      })
      .catch((err) => {
        if (alive) setLoadError(err instanceof Error ? err.message : 'Unknown error')
      })
    return () => {
      alive = false
    }
  }, [pathwayId, start])

  if (loadError) {
    return (
      <main className="puzzle-page error">
        <h1>Couldn't load the puzzle</h1>
        <p>{loadError}</p>
        <Link to="/">Back to level select</Link>
      </main>
    )
  }

  if (!pathway || !puzzle) {
    return <main className="puzzle-page"><p>Loading puzzle…</p></main>
  }

  function handleCheck() {
    const result = check()
    if (result.solved) {
      markCleared(pathwayId)
    }
  }

  return (
    <main className="puzzle-page">
      <nav className="puzzle-nav">
        <Link to="/">← Levels</Link>
      </nav>
      <div className="puzzle-grid">
        <PathwayBoard puzzle={puzzle} lastCheck={lastCheck} />
        <HUD puzzle={puzzle} lastCheck={lastCheck} onCheck={handleCheck} onReset={reset} />
        <GenePalette genes={pathway.genes} onPlace={place} />
      </div>
      {lastCheck?.solved ? (
        <div role="dialog" aria-modal="true" aria-label="solved" className="win-modal">
          <h2>Pathway reconstructed</h2>
          <p>You placed every missing edge. Nice biology.</p>
          <Link to="/">Pick the next puzzle →</Link>
        </div>
      ) : null}
    </main>
  )
}
