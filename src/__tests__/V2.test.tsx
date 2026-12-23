// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { ExportPanel } from '../components/poster/ExportPanel'
import { computeStats } from '../lib/computeStats'
import { parseLetterboxdCsv } from '../lib/parseLetterboxd'
import { initialPosterSettings, THEMES, type PosterSettings } from '../lib/poster'

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:poster')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

async function loadSample() {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Try with Sample Data' }))
  await screen.findByTestId('poster')
}

const poster = () => within(screen.getByTestId('poster'))
const settingsPanel = () => within(screen.getByRole('complementary', { name: 'Poster settings' }))

describe('Year Filter', () => {
  it('offers All Time and each year, and updates the poster and its subtitle', async () => {
    await loadSample()
    const group = settingsPanel().getByRole('radiogroup', { name: 'Year filter' })
    expect(within(group).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['All Time', '2025', '2024'])
    expect(poster().getByText('Since 2024')).toBeTruthy()
    const allFilms = poster().getByText('Films watched').previousSibling?.textContent

    fireEvent.click(within(group).getByRole('radio', { name: '2024' }))
    expect(poster().getByText('In 2024')).toBeTruthy()
    expect(poster().getByText('2024', { selector: '.pp-subtitle' })).toBeTruthy()
    const yearFilms = poster().getByText('Films watched').previousSibling?.textContent
    expect(Number(yearFilms)).toBeLessThan(Number(allFilms))
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('keeps the year when you switch to All stats, and the stats follow it', async () => {
    await loadSample()
    fireEvent.click(settingsPanel().getByRole('radio', { name: '2025' }))
    fireEvent.click(screen.getByRole('tab', { name: 'All stats' }))
    const statsGroup = screen.getByRole('radiogroup', { name: 'Year filter for stats' })
    expect((within(statsGroup).getByRole('radio', { name: '2025' }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getByText('Watching activity, 2025')).toBeTruthy()
    fireEvent.click(within(statsGroup).getByRole('radio', { name: '2024' }))
    expect(screen.getByText('Watching activity, 2024')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Poster' }))
    expect(poster().getByText('In 2024')).toBeTruthy()
  })

  it('explains when a file has no dates', async () => {
    render(<App />)
    const zone = screen.getByRole('button', { name: /upload a letterboxd csv/i })
    fireEvent.drop(zone, { dataTransfer: { files: [new File(['Name,Year\nStalker,1979\nVertigo,1958\n'], 'watched.csv', { type: 'text/csv' })], types: ['Files'] } })
    await screen.findByTestId('poster')
    expect(settingsPanel().getByText(/no watch dates/i)).toBeTruthy()
    expect(settingsPanel().queryByRole('radiogroup', { name: 'Year filter' })).toBeNull()
  })
})

describe('Cinephile Persona', () => {
  it('shows a stamp on the poster and hides it with its switch', async () => {
    await loadSample()
    const stamp = poster().getByTestId('persona-stamp')
    expect(stamp.textContent).toMatch(/Cinephile persona/i)
    const name = stamp.querySelector('.pp-persona-name')?.textContent
    expect(name).toBeTruthy()
    const toggle = screen.getByRole('switch', { name: 'Cinephile Persona stamp' })
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(toggle)
    expect(poster().queryByTestId('persona-stamp')).toBeNull()
    // The template stamps follow the same switch.
    fireEvent.click(screen.getByRole('radio', { name: 'Receipt' }))
    expect(poster().queryByTestId('persona-stamp')).toBeNull()
    fireEvent.click(toggle)
    expect(poster().getByTestId('persona-stamp')).toBeTruthy()
  })

  it('appears in All stats with its reason', async () => {
    await loadSample()
    fireEvent.click(screen.getByRole('tab', { name: 'All stats' }))
    const card = screen.getByTestId('persona-card')
    expect(card.textContent).toMatch(/Your Cinephile Persona/)
    expect(card.textContent).toMatch(/decades|average|rewatch|before|later|films in/i)
  })
})

describe('new templates', () => {
  it.each([
    ['Cinema Ticket', 'ticket'],
    ['Receipt', 'receipt'],
  ])('%s draws every section in both formats, and the switches still work', async (name, layout) => {
    await loadSample()
    fireEvent.click(screen.getByRole('radio', { name }))
    for (const format of [/9:16/, /4:5/]) {
      fireEvent.click(screen.getByRole('radio', { name: format }))
      const node = screen.getByTestId('poster')
      expect(node.getAttribute('data-layout')).toBe(layout)
      for (const id of ['rating-badge', 'decade-chart', 'film-list', 'watermark', 'barcode', 'persona-stamp']) {
        expect(within(node).getAllByTestId(id).length).toBeGreaterThan(0)
      }
      expect(within(node).getByRole('heading', { name: 'My Film Archive' })).toBeTruthy()
      expect(node.textContent).toMatch(/000066/)
    }
    fireEvent.click(screen.getByRole('switch', { name: 'Average rating badge' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Release decade chart' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Footer watermark' }))
    const node = within(screen.getByTestId('poster'))
    expect(node.queryByTestId('rating-badge')).toBeNull()
    expect(node.queryByTestId('decade-chart')).toBeNull()
    expect(node.queryByTestId('watermark')).toBeNull()
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('uses its own colours and lists recent films when there are no ratings', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'watched' }))
    await screen.findByTestId('poster')
    fireEvent.click(screen.getByRole('radio', { name: 'Receipt' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Mint' }))
    const node = screen.getByTestId('poster')
    expect(node.style.getPropertyValue('--p-accent')).toBe(THEMES.receipt.accents[1].value)
    expect(within(node).getByText('Date')).toBeTruthy()
    expect(within(node).queryByTestId('rating-badge')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Cinema Ticket' }))
    expect(within(screen.getByTestId('poster')).getByText('Now showing')).toBeTruthy()
  })
})

describe('activity heatmap', () => {
  it('shows a calendar for the latest year under All Time', async () => {
    await loadSample()
    fireEvent.click(screen.getByRole('tab', { name: 'All stats' }))
    expect(screen.getByText('Watching activity, 2025')).toBeTruthy()
    expect(screen.getAllByTestId('heat-cell')).toHaveLength(365)
    expect(screen.getAllByTestId('heat-cell').some((c) => c.getAttribute('data-level') !== '0')).toBe(true)
    expect(screen.getByText(/latest year with dates/)).toBeTruthy()
  })
})

describe('exporting the templates', () => {
  const stats = computeStats((() => {
    const r = parseLetterboxdCsv('Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2025-01-04,Past Lives,2023,a,4.5,,,2025-01-03\n')
    if (!r.ok) throw new Error('fixture')
    return r.data
  })())

  it.each([
    ['ticket', 'box-office-red', '#a3312a', 'my-film-archive-2025-ticket-story-2160x3840.png'],
    ['receipt', 'night', '#1c1c1e', 'my-film-archive-2025-receipt-story-2160x3840.png'],
  ] as const)('renders %s on its accent backdrop and names the file', async (themeId, accentId, background, fileName) => {
    const settings: PosterSettings = { ...initialPosterSettings(stats), themeId, accentId, year: 2025 }
    const renderImpl = vi.fn(async () => new Blob(['png']))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const ref = createRef<HTMLDivElement>()
    ;(ref as { current: HTMLDivElement | null }).current = document.createElement('div')
    render(<ExportPanel settings={settings} posterRef={ref} render={renderImpl} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Download Poster (PNG)' })))
    expect((renderImpl.mock.calls[0] as unknown[])[1]).toMatchObject({ scale: 2, background })
    expect((await screen.findByRole('status')).textContent).toContain(fileName)
  })
})
