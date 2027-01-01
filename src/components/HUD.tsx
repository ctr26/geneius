import type { Link } from '../engine/expression'
import { isHint, linkCount, parFor, spent, type Fit, type Puzzle } from '../engine/puzzle'
import type { Win } from '../store/puzzleStore'

interface Props {
  puzzle: Puzzle
  fit: Fit
  /** Maps that still agree with every reading. */
  possibleMaps: number
  lastWrong: number | null
  win: Win | null
  onCheck: () => void
  onHint: () => void
  onClear: () => void
  onLink: (link: Link) => void
  onUnlink: (link: Link) => void
}

const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', compactDisplay: 'long' })

export function HUD(props: Props) {
  const { puzzle, fit, possibleMaps, lastWrong, win } = props
  const { pathway, links } = puzzle
  const symbol = (id: string) => pathway.genes.find((g) => g.id === id)!.symbol
  const needed = linkCount(puzzle)
  return (
    <aside className="hud" aria-label="puzzle status">
      <dl className="hud-stats">
        <div>
          <dt>Experiments used</dt>
          <dd data-testid="spent">{win ? win.spent : spent(puzzle)}</dd>
        </div>
        <div>
          <dt>Three stars within</dt>
          <dd>{parFor(pathway)}</dd>
        </div>
        <div>
          <dt>Maps that fit the data</dt>
          <dd data-testid="possible">{compact.format(possibleMaps)}</dd>
        </div>
        {links.length > 0 && fit.total > 0 ? (
          <div>
            <dt>Readings your map explains</dt>
            <dd data-testid="fit">
              {fit.matched}/{fit.total}
            </dd>
          </div>
        ) : null}
      </dl>
      {possibleMaps === 1 && !win ? (
        <p className="hud-proof">Only one map fits. You have all the data you need.</p>
      ) : null}
      <h3>
        Your map: {links.length} of {needed} links
      </h3>
      <ul className="link-list" aria-label="your links">
        {links.map((l) => {
          const name = `${symbol(l.regulator)} ${l.kind === 'inhibitory' ? '⊣' : '→'} ${symbol(l.target)}`
          return (
            <li key={`${l.regulator}>${l.target}`}>
              <span>{name}</span>
              {win ? null : isHint(puzzle, l) ? (
                <small>hint</small>
              ) : (
                <>
                  <button
                    type="button"
                    aria-label={`switch ${name}`}
                    title="Switch between activates and inhibits"
                    onClick={() =>
                      props.onLink({
                        ...l,
                        kind: l.kind === 'inhibitory' ? 'activating' : 'inhibitory',
                      })
                    }
                  >
                    {l.kind === 'inhibitory' ? '→' : '⊣'}
                  </button>
                  <button
                    type="button"
                    aria-label={`remove ${name}`}
                    onClick={() => props.onUnlink(l)}
                  >
                    ×
                  </button>
                </>
              )}
            </li>
          )
        })}
      </ul>
      {win ? null : (
        <>
          <div className="hud-actions">
            <button type="button" onClick={props.onCheck} disabled={links.length !== needed}>
              Check
            </button>
            <button type="button" onClick={props.onHint}>
              Hint
            </button>
            <button type="button" onClick={props.onClear} disabled={links.length === 0}>
              Clear
            </button>
          </div>
          <p role="status" className="hud-note">
            {links.length > needed
              ? `Too many links: remove ${links.length - needed} to check.`
              : lastWrong !== null
                ? `Not yet: ${lastWrong} of ${needed} links are right.`
                : 'A hint draws one correct link. Hints and wrong checks each cost one experiment.'}
          </p>
        </>
      )}
    </aside>
  )
}
