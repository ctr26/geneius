import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { loadPathwayCollection, pathwaysByDifficulty } from '../data/loader'
import { viridis } from '../components/changeColour'
import type { PathwayGraph } from '../data/types'
import { mulberry32 } from '../engine/rng'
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
      <header className="hero">
        <CellCloud />
        <h1>geneius</h1>
        <p>Knock genes out with CRISPR, read the expression, and reason out the pathway.</p>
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
                <Link to={`/puzzle/${p.id}`} style={{ '--lane': viridis(1 - p.difficulty / 5.5) } as CSSProperties}>
                  <span className="level-name">{p.name}</span>
                  <span
                    className="level-stars"
                    data-testid={`level-stars-${p.id}`}
                    aria-label={`${stars} of 3 stars`}
                  >
                    {starString(stars)}
                  </span>
                  <span className="level-description">
                    {/* The description gives the answer away, so it is the reward. */}
                    {isCleared ? p.description : `${p.genes.length} genes, ${p.edges.length} hidden links`}
                  </span>
                  <span className="level-difficulty">
                    {DIFFICULTY[p.difficulty - 1]}
                    {isCleared ? ', solved' : ''}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}

const DIFFICULTY = ['Warm-up', 'Easy', 'Medium', 'Hard', 'Expert']

/** Clusters of cells coloured by expression, as on an embedding of single-cell data. */
function CellCloud() {
  const rng = mulberry32(11)
  const normal = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng())
  const clusters = [
    [640, 70, 60, 0.9],
    [760, 170, 50, 0.55],
    [880, 80, 45, 0.25],
    [540, 190, 40, 0.7],
    [950, 200, 38, 0.4],
  ] as const
  const cells = clusters.flatMap(([cx, cy, spread, level]) =>
    Array.from({ length: 130 }, () => ({
      x: cx + normal() * spread,
      y: cy + normal() * spread * 0.7,
      t: level + normal() * 0.12,
    })),
  )
  return (
    <svg viewBox="0 0 1000 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {cells.map((c, i) => (
        <circle key={i} cx={c.x.toFixed(1)} cy={c.y.toFixed(1)} r="3.2" fill={viridis(c.t)} opacity="0.85" />
      ))}
    </svg>
  )
}
