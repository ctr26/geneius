import type { CheckResult, Puzzle } from '../engine/puzzle'

interface Props {
  puzzle: Puzzle
  lastCheck: CheckResult | null
  onCheck: () => void
  onReset: () => void
}

export function HUD({ puzzle, lastCheck, onCheck, onReset }: Props) {
  const totalHidden = puzzle.hiddenEdges.length
  const placed = puzzle.placements.length
  const correctCount = lastCheck?.correct.length ?? 0
  const wrongCount = lastCheck?.wrong.length ?? 0
  const missingCount = lastCheck?.missing.length ?? totalHidden - placed
  return (
    <aside className="hud" aria-label="puzzle status">
      <h2>{puzzle.pathway.name}</h2>
      <p className="hud-difficulty">Difficulty: {'★'.repeat(puzzle.pathway.difficulty)}</p>
      <p className="hud-description">{puzzle.pathway.description}</p>
      <dl className="hud-stats">
        <div>
          <dt>Hidden edges</dt>
          <dd>{totalHidden}</dd>
        </div>
        <div>
          <dt>Placed</dt>
          <dd>{placed}</dd>
        </div>
        <div>
          <dt>Correct</dt>
          <dd>{correctCount}</dd>
        </div>
        <div>
          <dt>Wrong</dt>
          <dd>{wrongCount}</dd>
        </div>
        <div>
          <dt>Missing</dt>
          <dd>{Math.max(0, missingCount)}</dd>
        </div>
      </dl>
      <div className="hud-actions">
        <button type="button" onClick={onCheck} disabled={placed === 0}>
          Check
        </button>
        <button type="button" onClick={onReset} disabled={placed === 0}>
          Reset
        </button>
      </div>
    </aside>
  )
}
