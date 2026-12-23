// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(cleanup)

async function loadSample(button: 'Try with Sample Data' | 'watched' | 'ratings' = 'Try with Sample Data') {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: button }))
  await screen.findByTestId('poster')
  return screen.getByTestId('poster')
}

const switchFor = (name: string) => screen.getByRole('switch', { name })

describe('Poster workspace', () => {
  it('opens on the poster with controls and the default title', async () => {
    const poster = await loadSample()
    expect(screen.getByRole('complementary', { name: 'Poster settings' })).toBeTruthy()
    expect(within(poster).getByRole('heading', { name: 'My Film Archive' })).toBeTruthy()
    expect(poster.getAttribute('data-format')).toBe('story')
    expect(poster.style.width).toBe('1080px')
    expect(poster.style.height).toBe('1920px')
    expect(within(poster).getByTestId('rating-badge')).toBeTruthy()
    expect(within(poster).getByTestId('decade-chart')).toBeTruthy()
    expect(within(poster).getByText('Top rated')).toBeTruthy()
    expect(within(poster).getByTestId('watermark')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('switches format to 4:5 at 1080 x 1350', async () => {
    await loadSample()
    fireEvent.click(screen.getByRole('radio', { name: /4:5/ }))
    const next = screen.getByTestId('poster')
    expect(next.getAttribute('data-format')).toBe('feed')
    expect(next.style.height).toBe('1350px')
    expect(screen.getByText(/1080 × 1350 px/)).toBeTruthy()
  })

  it('changes theme and accent', async () => {
    await loadSample()
    fireEvent.click(screen.getByRole('radio', { name: 'Midnight Cinema' }))
    let poster = screen.getByTestId('poster')
    expect(poster.getAttribute('data-theme')).toBe('midnight')
    expect(poster.style.getPropertyValue('--p-accent')).toBe('#c2a36b')
    fireEvent.click(screen.getByRole('radio', { name: 'Slate teal' }))
    poster = screen.getByTestId('poster')
    expect(poster.style.getPropertyValue('--p-accent')).toBe('#79a3a1')
    fireEvent.click(screen.getByRole('radio', { name: 'Vintage Film' }))
    poster = screen.getByTestId('poster')
    expect(poster.getAttribute('data-theme')).toBe('vintage')
    // Third accent stays third.
    expect(poster.style.getPropertyValue('--p-accent')).toBe('#bf8a2b')
  })

  it('updates the title and subtitle live, and falls back when the title is cleared', async () => {
    await loadSample()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Seen in 2025' } })
    fireEvent.change(screen.getByLabelText('Subtitle (optional)'), { target: { value: '@zeynep' } })
    const poster = screen.getByTestId('poster')
    expect(within(poster).getByRole('heading', { name: 'Seen in 2025' })).toBeTruthy()
    expect(within(poster).getByText('@zeynep')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '   ' } })
    expect(within(screen.getByTestId('poster')).getByRole('heading', { name: 'My Film Archive' })).toBeTruthy()
  })

  it('hides sections and the watermark with the switches', async () => {
    await loadSample()
    fireEvent.click(switchFor('Average rating badge'))
    fireEvent.click(switchFor('Release decade chart'))
    fireEvent.click(switchFor('Top films'))
    fireEvent.click(switchFor('Footer watermark'))
    const poster = screen.getByTestId('poster')
    expect(within(poster).queryByTestId('rating-badge')).toBeNull()
    expect(within(poster).queryByTestId('decade-chart')).toBeNull()
    expect(within(poster).queryByTestId('film-list')).toBeNull()
    expect(within(poster).queryByTestId('watermark')).toBeNull()
    expect(switchFor('Footer watermark').getAttribute('aria-checked')).toBe('false')
  })

  it('locks the rating badge and lists recent films when there are no ratings', async () => {
    const poster = await loadSample('watched')
    const rating = switchFor('Average rating badge') as HTMLButtonElement
    expect(rating.disabled).toBe(true)
    expect(rating.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText('This file has no ratings')).toBeTruthy()
    expect(switchFor('Recent films')).toBeTruthy()
    expect(within(poster).queryByTestId('rating-badge')).toBeNull()
    expect(within(poster).getByText(/Recently watched|From the archive/)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('keeps poster settings when switching to the stats view and back', async () => {
    await loadSample()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Kept' } })
    fireEvent.click(screen.getByRole('tab', { name: 'All stats' }))
    expect(screen.queryByTestId('poster')).toBeNull()
    expect(screen.getAllByText('Release decades').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('tab', { name: 'Poster' }))
    expect(within(screen.getByTestId('poster')).getByRole('heading', { name: 'Kept' })).toBeTruthy()
  })
})
