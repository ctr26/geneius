import { useMemo } from 'react'
import { formatChange } from '../engine/expression'
import type { Puzzle } from '../engine/puzzle'
import { hashSeed, mulberry32 } from '../engine/rng'
import { DOWN, UP, viridis } from './changeColour'

export type FigureMode = 'cells' | 'bulk'

interface Props {
  puzzle: Puzzle
  /** The knockout to draw; null draws the untreated control on its own. */
  knockout: string | null
  mode: FigureMode
  selected: string | null
  onGeneTap: (geneId: string) => void
}

const AXIS = 46
const TOP = 12
const BOTTOM = 172
const HEIGHT = 222
/** Cells that read below this are "not detected", as in real single-cell data. */
const FLOOR = -5
const CELLS = 26
const GREY = '#8a94a3'

/** A standard normal draw from a uniform generator. */
function normal(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng())
}

/**
 * One experiment drawn the way the data would come off the machine: a strip of
 * single cells per gene, or a bar of bulk replicates. The scatter is decoration
 * with a fixed seed; the mean of each gene is exactly the model's reading, and
 * the number under each gene states it.
 */
export function ExpressionFigure({ puzzle, knockout, mode, selected, onGeneTap }: Props) {
  const { pathway, geneOrder, readings } = puzzle
  const profile = knockout ? readings[knockout]! : null
  const gene = new Map(pathway.genes.map((g) => [g.id, g]))
  const column = Math.max(44, Math.min(72, 620 / geneOrder.length))
  const width = AXIS + column * geneOrder.length + 6
  const top = Math.max(2.6, ...Object.values(profile ?? {}).map((c) => c + 1.6))
  const y = (v: number) => BOTTOM - ((v - FLOOR) / (top - FLOOR)) * (BOTTOM - TOP)

  const points = useMemo(() => {
    return geneOrder.map((id) => {
      const rng = mulberry32(hashSeed(`${pathway.id}:${knockout}:${id}:${mode}`))
      const change = profile?.[id] ?? 0
      const draw = (mean: number, count: number, spread: number) =>
        Array.from({ length: count }, () => {
          const v = mean + normal(rng) * spread
          const lost = mode === 'cells' && (v < FLOOR + 0.5 || rng() < 0.07)
          return { v: lost ? FLOOR + 0.12 + rng() * 0.2 : v, x: rng() - 0.5 }
        })
      if (mode === 'cells') return { control: draw(0, CELLS, 0.55), treated: draw(change, CELLS, 0.55) }
      // Three replicates whose mean is exactly the bar.
      const centred = (mean: number) => {
        const reps = draw(0, 3, 0.07)
        const off = reps.reduce((sum, c) => sum + c.v, 0) / 3
        return reps.map((c) => ({ ...c, v: c.v - off + mean }))
      }
      return { control: centred(0), treated: centred(change) }
    })
  }, [pathway.id, geneOrder, knockout, mode, profile])

  const ticks = [
    { v: -4, label: '1/16' },
    { v: -2, label: '1/4' },
    { v: 0, label: '1×' },
    { v: 2, label: '4×' },
    { v: 4, label: '16×' },
  ].filter((t) => t.v < top - 0.2)
  const grid: number[] = []
  for (let v = -4; v < top - 0.2; v++) grid.push(v)

  return (
    <div className="figure-scroll">
      <svg
        className="figure"
        viewBox={`0 0 ${width} ${HEIGHT}`}
        style={{ minWidth: width * 0.72 }}
        role="img"
        aria-label={
          knockout
            ? `Expression of every gene after knocking out ${gene.get(knockout)!.symbol}, against control`
            : 'Expression of every gene in untreated control cells'
        }
      >
        {grid.map((v) => (
          <line
            key={v}
            x1={AXIS}
            x2={width - 6}
            y1={y(v)}
            y2={y(v)}
            className={v === 0 ? 'figure-zero' : 'figure-grid'}
          />
        ))}
        {ticks.map((t) => (
          <text key={t.v} x={AXIS - 6} y={y(t.v) + 3.5} className="figure-tick">
            {t.label}
          </text>
        ))}
        {mode === 'cells' ? (
          <text x={AXIS - 6} y={y(FLOOR + 0.2) + 3.5} className="figure-tick">
            n.d.
          </text>
        ) : null}
        <text
          className="figure-axis"
          transform={`translate(10 ${(TOP + BOTTOM) / 2}) rotate(-90)`}
        >
          expression against control
        </text>
        {geneOrder.map((id, i) => {
          const x0 = AXIS + column * i
          const cx = x0 + column / 2
          const change = profile?.[id] ?? 0
          const isKnockout = id === knockout
          const colour = change === 0 ? GREY : change < 0 ? DOWN : UP
          const { control, treated } = points[i]!
          const strip = column * 0.2
          return (
            <g
              key={id}
              className="figure-gene"
              data-selected={selected === id}
              onClick={() => onGeneTap(id)}
            >
              <rect
                x={x0 + 1}
                y={TOP - 6}
                width={column - 2}
                height={HEIGHT - TOP + 2}
                rx={6}
                className={isKnockout ? 'figure-column figure-knocked' : 'figure-column'}
              />
              {mode === 'cells' ? (
                <>
                  {control.map((c, k) => (
                    <circle
                      key={`c${k}`}
                      cx={cx - strip + c.x * strip * 1.4}
                      cy={y(c.v)}
                      r={2}
                      fill={viridis((c.v - FLOOR) / (2.5 - FLOOR))}
                      opacity={0.8}
                    />
                  ))}
                  {profile
                    ? treated.map((c, k) => (
                        <circle
                          key={`t${k}`}
                          cx={cx + strip + c.x * strip * 1.4}
                          cy={y(c.v)}
                          r={2}
                          fill={viridis((c.v - FLOOR) / (2.5 - FLOOR))}
                          opacity={0.8}
                        />
                      ))
                    : null}
                  <line x1={cx - strip * 1.8} x2={cx - strip * 0.2} y1={y(0)} y2={y(0)} className="figure-mean" />
                  {profile ? (
                    <line
                      x1={cx + strip * 0.2}
                      x2={cx + strip * 1.8}
                      y1={y(change)}
                      y2={y(change)}
                      className="figure-mean"
                      style={{ stroke: colour }}
                    />
                  ) : null}
                </>
              ) : (
                <>
                  {profile ? (
                    <>
                      <rect
                        x={cx - column * 0.04}
                        y={Math.min(y(0), y(change))}
                        width={column * 0.36}
                        height={Math.max(1.5, Math.abs(y(change) - y(0)))}
                        fill={colour}
                        opacity={0.78}
                      />
                      <line
                        x1={cx + column * 0.14}
                        x2={cx + column * 0.14}
                        y1={y(change + 0.16)}
                        y2={y(change - 0.16)}
                        className="figure-whisker"
                      />
                    </>
                  ) : null}
                  {control.map((c, k) => (
                    <circle key={`c${k}`} cx={cx - column * 0.22 + c.x * 7} cy={y(c.v)} r={2.4} fill={GREY} />
                  ))}
                  {profile
                    ? treated.map((c, k) => (
                        <circle
                          key={`t${k}`}
                          cx={cx + column * 0.14 + c.x * 9}
                          cy={y(c.v)}
                          r={2.4}
                          className="figure-replicate"
                        />
                      ))
                    : null}
                </>
              )}
              <text x={cx} y={BOTTOM + 20} className="figure-symbol">
                {gene.get(id)!.symbol}
              </text>
              {profile ? (
                <text
                  x={cx}
                  y={BOTTOM + 40}
                  className="figure-change"
                  style={{ fill: isKnockout ? undefined : change === 0 ? GREY : colour }}
                >
                  {isKnockout ? 'KO' : formatChange(change)}
                </text>
              ) : null}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
