// Blue and orange, not green and red, so colour-blind players can tell them apart.
export const DOWN = '#2f6fde'
export const UP = '#e07b00'

/** Cell tint: stronger for a bigger change, none for no change. */
export function changeTint(change: number): string | undefined {
  if (change === 0) return undefined
  const strength = Math.round(12 + Math.min(1, Math.abs(change) / 4) * 48)
  return `color-mix(in srgb, ${change < 0 ? DOWN : UP} ${strength}%, transparent)`
}
