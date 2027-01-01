import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadPathwayCollection, pathwaysByDifficulty } from '../data/loader'
import type { PathwayGraph } from '../data/types'
import { useProgressStore } from '../store/progressStore'

function starString(stars: number): string {
  const filled = Math.max(0, Math.min(3, stars))
  return '★'.repeat(filled) + '☆'.repeat(3 - filled)
}

export function LevelSelect() {
  const [pathways, setPathways] = useState<PathwayGraph[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cleared = useProgressStore((s) => s.clearedPathways)
  const bestStars = useProgressStore((s) => s.bestStars)

  useEffect(() => {
    let alive = true
    loadPathwayCollection()
      .then((collection) => {
        if (alive) setPathways(pathwaysByDifficulty(collection))
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Unknown error')
      })
    return () => {
      alive = false
    }
  }, [])

  if (error) {
    return (
      <main className="level-select error">
        <h1>Couldn't load pathways</h1>
        <p>{error}</p>
      </main>
    )
  }

  return (
    <main className="level-select">
      <header>
        <h1>geneius</h1>
        <p className="tagline">Knock genes out with CRISPR. Read the expression. Work out the pathway.</p>
      </header>
      {pathways === null ? (
        <p>Loading…</p>
      ) : (
        <ul className="level-grid">
          {pathways.map((p) => {
            const isCleared = cleared.includes(p.id)
            const stars = bestStars[p.id] ?? 0
            return (
              <li key={p.id} className={isCleared ? 'cleared' : ''}>
                <Link to={`/puzzle/${p.id}`}>
                  <span className="level-difficulty">{'★'.repeat(p.difficulty)}</span>
                  <span className="level-name">{p.name}</span>
                  <span className="level-description">
                    {/* The description gives the answer away, so it is the reward. */}
                    {isCleared ? p.description : `${p.genes.length} genes, ${p.edges.length} links`}
                  </span>
                  <span
                    className="level-stars"
                    data-testid={`level-stars-${p.id}`}
                    aria-label={`${stars} of 3 stars`}
                  >
                    {starString(stars)}
                  </span>
                  {isCleared ? (
                    <span className="level-cleared-badge" aria-label="cleared">
                      cleared
                    </span>
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
