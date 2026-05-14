import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadPathwayCollection, pathwaysByDifficulty } from '../data/loader'
import type { PathwayGraph } from '../data/types'
import { useProgressStore } from '../store/progressStore'

export function LevelSelect() {
  const [pathways, setPathways] = useState<PathwayGraph[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cleared = useProgressStore((s) => s.clearedPathways)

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
        <h1>phylogenius</h1>
        <p className="tagline">Reconstruct the pathway. Perturb it. Learn the biology.</p>
      </header>
      {pathways === null ? (
        <p>Loading…</p>
      ) : (
        <ul className="level-grid">
          {pathways.map((p) => (
            <li key={p.id} className={cleared.includes(p.id) ? 'cleared' : ''}>
              <Link to={`/puzzle/${p.id}`}>
                <span className="level-difficulty">{'★'.repeat(p.difficulty)}</span>
                <span className="level-name">{p.name}</span>
                <span className="level-description">{p.description}</span>
                {cleared.includes(p.id) ? (
                  <span className="level-cleared-badge" aria-label="cleared">
                    cleared
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
