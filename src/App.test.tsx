import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders the phylogenius title', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: /phylogenius/i })).toBeInTheDocument()
  })

  it('renders the tagline', () => {
    render(<App />)
    expect(screen.getByText(/Reconstruct the pathway/i)).toBeInTheDocument()
  })
})
