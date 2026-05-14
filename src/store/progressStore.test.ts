import { beforeEach, describe, expect, it } from 'vitest'
import { useProgressStore } from './progressStore'

describe('progressStore', () => {
  beforeEach(() => {
    useProgressStore.setState({ clearedPathways: [] })
  })

  it('marks pathways as cleared without duplicates', () => {
    const store = useProgressStore.getState()
    store.markCleared('a')
    store.markCleared('a')
    store.markCleared('b')
    expect(useProgressStore.getState().clearedPathways).toEqual(['a', 'b'])
  })

  it('clearAll resets the list', () => {
    const store = useProgressStore.getState()
    store.markCleared('a')
    store.clearAll()
    expect(useProgressStore.getState().clearedPathways).toEqual([])
  })
})
