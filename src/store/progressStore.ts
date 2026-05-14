import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface ProgressState {
  clearedPathways: string[]
  markCleared: (pathwayId: string) => void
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
      markCleared: (pathwayId) => {
        if (get().clearedPathways.includes(pathwayId)) return
        set({ clearedPathways: [...get().clearedPathways, pathwayId] })
      },
      clearAll: () => set({ clearedPathways: [] }),
    }),
    { name: 'phylogenius-progress', storage },
  ),
)
