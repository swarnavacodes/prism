import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import App from '../App'

describe('Zen Quotes App', () => {
  it('renders the initial loading state', () => {
    render(<App />)
    expect(screen.getByText(/Finding Zen.../i)).toBeInTheDocument()
  })
})
