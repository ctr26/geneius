// Blue and orange, not green and red, so colour-blind players can tell them apart.
export const DOWN = '#2f6fde'
export const UP = '#e07b00'

/** Cell tint: stronger for a bigger change, none for no change. */
export function changeTint(change: number): string | undefined {
  if (change === 0) return undefined
  const strength = Math.round(14 + Math.min(1, Math.abs(change) / 4) * 50)
  return `color-mix(in srgb, ${change < 0 ? DOWN : UP} ${strength}%, transparent)`
}

const VIRIDIS = [
  [68, 1, 84],
  [59, 82, 139],
  [33, 145, 140],
  [94, 201, 98],
  [253, 231, 37],
] as const

/** The viridis colour scale that single-cell plots use, for t from 0 to 1. */
export function viridis(t: number): string {
  const x = Math.min(1, Math.max(0, t)) * (VIRIDIS.length - 1)
  const i = Math.min(VIRIDIS.length - 2, Math.floor(x))
  const a = VIRIDIS[i]!
  const b = VIRIDIS[i + 1]!
  const mix = (k: 0 | 1 | 2) => Math.round(a[k] + (b[k] - a[k]) * (x - i))
  return `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`
}
