import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { GenePalette } from './GenePalette'

const genes = [
  { id: 'A', symbol: 'A', label: 'A' },
  { id: 'B', symbol: 'B', label: 'B' },
]

describe('GenePalette', () => {
  it('places a valid edge', async () => {
    const onPlace = vi.fn().mockReturnValue({ ok: true })
    render(<GenePalette genes={genes} onPlace={onPlace} />)
    await userEvent.selectOptions(screen.getByLabelText(/regulator/i), 'A')
    await userEvent.selectOptions(screen.getByLabelText(/target/i), 'B')
    await userEvent.click(screen.getByRole('button', { name: /Place edge/i }))
    expect(onPlace).toHaveBeenCalledWith({ regulator: 'A', target: 'B', kind: 'activating' })
  })

  it('blocks submit when regulator or target is missing', async () => {
    const onPlace = vi.fn()
    render(<GenePalette genes={genes} onPlace={onPlace} />)
    await userEvent.click(screen.getByRole('button', { name: /Place edge/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Pick a regulator and a target/i)
    expect(onPlace).not.toHaveBeenCalled()
  })

  it('surfaces the engine error message', async () => {
    const onPlace = vi.fn().mockReturnValue({ ok: false, error: 'Already on the board' })
    render(<GenePalette genes={genes} onPlace={onPlace} />)
    await userEvent.selectOptions(screen.getByLabelText(/regulator/i), 'A')
    await userEvent.selectOptions(screen.getByLabelText(/target/i), 'B')
    await userEvent.click(screen.getByRole('button', { name: /Place edge/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Already on the board/i)
  })
})
