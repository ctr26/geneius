import { beforeEach, describe, expect, it } from 'vitest'
import { useProgressStore } from './progressStore'

describe('progressStore', () => {
  beforeEach(() => {
    useProgressStore.setState({ clearedPathways: [], bestStars: {} })
  })

  it('marks pathways as cleared without duplicates', () => {
    const store = useProgressStore.getState()
    store.markCleared('a')
    store.markCleared('a')
    store.markCleared('b')
    expect(useProgressStore.getState().clearedPathways).toEqual(['a', 'b'])
  })

  it('clearAll resets cleared and stars', () => {
    const store = useProgressStore.getState()
    store.recordWin('a', 3)
    store.clearAll()
    expect(useProgressStore.getState().clearedPathways).toEqual([])
    expect(useProgressStore.getState().bestStars).toEqual({})
  })

  it('recordWin stores the star count and marks cleared', () => {
    useProgressStore.getState().recordWin('a', 2)
    expect(useProgressStore.getState().bestStars).toEqual({ a: 2 })
    expect(useProgressStore.getState().clearedPathways).toEqual(['a'])
  })

  it('recordWin keeps the best (max) star count across calls', () => {
    const store = useProgressStore.getState()
    store.recordWin('a', 2)
    store.recordWin('a', 1)
    expect(useProgressStore.getState().bestStars['a']).toBe(2)
    store.recordWin('a', 3)
    expect(useProgressStore.getState().bestStars['a']).toBe(3)
  })

  it('recordWin clamps stars to 0..3', () => {
    const store = useProgressStore.getState()
    store.recordWin('a', -5)
    expect(useProgressStore.getState().bestStars['a']).toBe(0)
    store.recordWin('b', 99)
    expect(useProgressStore.getState().bestStars['b']).toBe(3)
  })
})
