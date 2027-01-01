import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface ProgressState {
  clearedPathways: string[]
  /** Best star count (0..3) achieved per pathway id. */
  bestStars: Record<string, number>
  markCleared: (pathwayId: string) => void
  /** Record a win with a star rating, taking max() with any prior best. */
  recordWin: (pathwayId: string, stars: number) => void
  clearAll: () => void
}

// Persist via window.localStorage only when it actually exists with the
// browser-standard surface; fall back to in-memory so tests and SSR don't crash.
const memoryStorage = (() => {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
})()

const storage = createJSONStorage(() => {
  if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
    return window.localStorage
  }
  return memoryStorage
})

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      clearedPathways: [],
      bestStars: {},
      markCleared: (pathwayId) => {
        if (get().clearedPathways.includes(pathwayId)) return
        set({ clearedPathways: [...get().clearedPathways, pathwayId] })
      },
      recordWin: (pathwayId, stars) => {
        const clamped = Math.max(0, Math.min(3, Math.floor(stars)))
        const priorEntry = get().bestStars[pathwayId]
        const next = priorEntry === undefined ? clamped : Math.max(priorEntry, clamped)
        if (!get().clearedPathways.includes(pathwayId)) {
          set({ clearedPathways: [...get().clearedPathways, pathwayId] })
        }
        if (priorEntry === undefined || next !== priorEntry) {
          set({ bestStars: { ...get().bestStars, [pathwayId]: next } })
        }
      },
      clearAll: () => set({ clearedPathways: [], bestStars: {} }),
    }),
    // Renamed when the game changed: stars from the first version meant something else.
    { name: 'geneius-progress-2', storage },
  ),
)
