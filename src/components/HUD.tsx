import type { CheckResult, Puzzle } from '../engine/puzzle'

export const MAX_HINTS = 3

interface Props {
  puzzle: Puzzle
  lastCheck: CheckResult | null
  lastScore: number | null
  onCheck: () => void
  onReset: () => void
  onHint: () => void
}

export function HUD({ puzzle, lastCheck, lastScore, onCheck, onReset, onHint }: Props) {
  const totalHidden = puzzle.hiddenEdges.length
  const placed = puzzle.placements.length
  const correctCount = lastCheck?.correct.length ?? 0
  const wrongCount = lastCheck?.wrong.length ?? 0
  const missingCount = lastCheck?.missing.length ?? totalHidden - placed
  const hintsUsed = puzzle.hintsUsed
  const hintsRemaining = Math.max(0, MAX_HINTS - hintsUsed)
  const allHidden = puzzle.revealedHints.length >= totalHidden
  const solved = lastCheck?.solved === true
  const hintDisabled = solved || hintsRemaining === 0 || allHidden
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
        <div>
          <dt>Hints used</dt>
          <dd>
            {hintsUsed}/{MAX_HINTS}
          </dd>
        </div>
        {solved && lastScore !== null ? (
          <div>
            <dt>Score</dt>
            <dd data-testid="hud-score">{lastScore}</dd>
          </div>
        ) : null}
      </dl>
      <div className="hud-actions">
        <button type="button" onClick={onCheck} disabled={solved || placed === 0}>
          Check
        </button>
        <button type="button" onClick={onReset} disabled={placed === 0}>
          Reset
        </button>
        <button type="button" onClick={onHint} disabled={hintDisabled} aria-label="hint">
          Hint ({hintsRemaining} left)
        </button>
      </div>
    </aside>
  )
}
