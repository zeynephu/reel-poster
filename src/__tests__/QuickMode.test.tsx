// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { HelpModal } from '../components/HelpModal'
import { LETTERBOXD_EXPORT_URL } from '../components/ExportShortcut'
import { THEME_ORDER, THEMES } from '../lib/poster'

// jsdom can't draw a PNG; the real export is checked in a browser. Here the flow must reach it with the right file name.
vi.mock('../lib/exportPoster', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/exportPoster')>()
  return { ...actual, exportPosterPng: vi.fn(async () => new Blob(['png'], { type: 'image/png' })) }
})

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:poster')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const poster = () => within(screen.getByTestId('poster'))
const settingsPanel = () => within(screen.getByRole('complementary', { name: 'Poster settings' }))

function openQuickMode() {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /Don't want to export\? Build a Top 4 poster manually/ }))
  return within(screen.getByTestId('quick-form'))
}

function fillFilm(form: ReturnType<typeof openQuickMode>, n: number, title: string, year = '', rating = '') {
  fireEvent.change(form.getByRole('textbox', { name: `Film ${n} title` }), { target: { value: title } })
  if (year) fireEvent.change(form.getByRole('textbox', { name: `Film ${n} year (optional)` }), { target: { value: year } })
  if (rating) fireEvent.change(form.getByRole('combobox', { name: `Film ${n} rating` }), { target: { value: rating } })
}

async function generate(form: ReturnType<typeof openQuickMode>) {
  fireEvent.click(form.getByRole('button', { name: 'Generate Poster' }))
  await screen.findByTestId('poster')
}

function expectExportLink(link: HTMLElement) {
  expect(link.getAttribute('href')).toBe('https://letterboxd.com/settings/data/')
  expect(link.getAttribute('target')).toBe('_blank')
  expect(link.getAttribute('rel')).toBe('noopener noreferrer')
}

describe('Letterboxd export shortcut', () => {
  it('sits inside the upload area with a reassuring note, outside the upload button', () => {
    render(<App />)
    const area = screen.getByTestId('upload-area')
    const link = within(area).getByRole('link', { name: /Open Letterboxd Export Page/ })
    expectExportLink(link)
    expect(LETTERBOXD_EXPORT_URL).toBe('https://letterboxd.com/settings/data/')
    expect(within(area).getByText(/even on your phone/)).toBeTruthy()
    // Not nested in the button that opens the file picker.
    expect(screen.getByRole('button', { name: /upload a letterboxd csv/i }).contains(link)).toBe(false)
  })

  it('is in the help dialog too', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'How do I get my CSV?' }))
    const dialog = within(screen.getByRole('dialog'))
    expectExportLink(dialog.getByRole('link', { name: /Open Letterboxd Export Page/ }))
    expect(dialog.getByText(/opens your Letterboxd settings in a new tab/i)).toBeTruthy()
  })
})

describe('mobile walkthrough in the help dialog', () => {
  it('shows three steps and a drawn phone when there is no recording', () => {
    render(<HelpModal open onClose={() => {}} />)
    const guide = within(screen.getByTestId('mobile-guide'))
    expect(guide.getByText('On your phone: three taps')).toBeTruthy()
    expect(guide.getAllByRole('listitem')).toHaveLength(3)
    expect(guide.getByTestId('phone-mockup')).toBeTruthy()
    expect(guide.queryByRole('img')).toBeNull()
  })

  it('shows the recording once guide-mobile.gif loads, and never a broken image when it fails', async () => {
    const probes: { onload: (() => void) | null; onerror: (() => void) | null; src: string; naturalWidth: number }[] = []
    class FakeImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      src = ''
      naturalWidth = 0
      constructor() {
        probes.push(this)
      }
    }
    vi.stubGlobal('Image', FakeImage)

    render(<HelpModal open onClose={() => {}} />)
    expect(probes[0].src).toMatch(/guide-mobile\.gif$/)
    expect(screen.getByTestId('mobile-guide-media').getAttribute('data-state')).toBe('checking')
    expect(screen.getByTestId('phone-mockup')).toBeTruthy()
    await act(async () => {
      probes[0].naturalWidth = 360
      probes[0].onload?.()
    })
    const img = within(screen.getByTestId('mobile-guide-media')).getByRole('img')
    expect(img.getAttribute('src')).toMatch(/guide-mobile\.gif$/)
    expect(screen.queryByTestId('phone-mockup')).toBeNull()
    cleanup()

    render(<HelpModal open onClose={() => {}} />)
    await act(async () => probes[1].onerror?.())
    expect(screen.getByTestId('mobile-guide-media').getAttribute('data-state')).toBe('missing')
    expect(screen.getByTestId('phone-mockup')).toBeTruthy()
    expect(within(screen.getByTestId('mobile-guide-media')).queryByRole('img')).toBeNull()
  })
})

describe('Quick Mode', () => {
  it('builds a Top 4 poster from the form, in the typed order, with the chosen persona', async () => {
    const form = openQuickMode()
    fireEvent.change(form.getByRole('textbox', { name: /Display name or handle/ }), { target: { value: 'Zeynep' } })
    fillFilm(form, 1, 'Paris, Texas', '1984', '4')
    fillFilm(form, 2, 'In the Mood for Love', '2000', '5')
    fillFilm(form, 3, 'Spirited Away', '2001', '4.5')
    fillFilm(form, 4, 'Stalker', '1979', '3.5')
    fireEvent.change(form.getByRole('combobox', { name: /Persona stamp/ }), { target: { value: 'golden-era-explorer' } })
    await generate(form)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Zeynep’s Top 4')
    expect(screen.getByText(/picked by hand, no export needed/)).toBeTruthy()
    expect(poster().getByText('Zeynep’s Top 4')).toBeTruthy()
    expect(poster().getByText('All-time favourites')).toBeTruthy()
    expect(poster().getByText('Hand-picked')).toBeTruthy()
    expect(poster().getByText('Favourites')).toBeTruthy()
    expect(poster().getByTestId('persona-stamp').textContent).toContain('Golden Era Explorer')
    const names = [...screen.getByTestId('film-list').querySelectorAll('.pp-film-name')].map((n) => n.textContent)
    expect(names).toEqual(['Paris, Texas', 'In the Mood for Love', 'Spirited Away', 'Stalker'])
    expect(poster().getByTestId('rating-badge').textContent).toContain('4.25')
    expect(poster().getByTestId('decade-chart')).toBeTruthy()
    // Four films make no stats page or year filter.
    expect(screen.queryByRole('tab', { name: 'All stats' })).toBeNull()
    expect(settingsPanel().queryByRole('radiogroup', { name: 'Year filter' })).toBeNull()
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('works in all five templates and exports a PNG named after the poster', async () => {
    const form = openQuickMode()
    fireEvent.change(form.getByRole('textbox', { name: /Display name or handle/ }), { target: { value: '@cinezeynep' } })
    fillFilm(form, 1, 'Kış Uykusu', '2014', '4.5')
    fillFilm(form, 2, 'Persona', '1966', '5')
    fillFilm(form, 3, 'Past Lives', '2023', '4')
    await generate(form)

    expect(THEME_ORDER).toHaveLength(5)
    for (const id of THEME_ORDER) {
      fireEvent.click(settingsPanel().getByRole('radio', { name: THEMES[id].name }))
      const node = screen.getByTestId('poster')
      expect(node.getAttribute('data-theme')).toBe(id)
      expect(node.textContent).toContain('Kış Uykusu')
      expect(node.textContent).toContain('Past Lives')
      for (const testId of ['film-list', 'rating-badge', 'decade-chart', 'persona-stamp', 'watermark']) {
        expect(poster().getAllByTestId(testId).length).toBeGreaterThan(0)
      }
      expect(node.textContent).not.toMatch(/NaN|undefined|Infinity|Undated/)
      for (const format of ['9:16', '4:5']) {
        fireEvent.click(settingsPanel().getByRole('radio', { name: new RegExp(format) }))
        expect(screen.getByTestId('poster').textContent).toContain('Persona')
      }
    }
    // Receipt: the name is the cashier.
    fireEvent.click(settingsPanel().getByRole('radio', { name: 'Receipt' }))
    expect(poster().getByText('Cashier: @cinezeynep')).toBeTruthy()
    expect(poster().getByText(/Top 3 receipt/)).toBeTruthy()

    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Download Poster (PNG)' })))
    expect((await screen.findByRole('status')).textContent).toContain('cinezeyneps-top-3-receipt-feed-2160x2700.png')
  })

  it('explains what to fix and moves focus there', async () => {
    const form = openQuickMode()
    fireEvent.click(form.getByRole('button', { name: 'Generate Poster' }))
    expect(form.getByRole('alert').textContent).toMatch(/at least one film/)
    expect(screen.queryByTestId('poster')).toBeNull()

    fillFilm(form, 1, 'Stalker', '79')
    fireEvent.click(form.getByRole('button', { name: 'Generate Poster' }))
    expect(form.getByText(/four digits/)).toBeTruthy()
    expect(document.activeElement).toBe(form.getByRole('textbox', { name: 'Film 1 title' }))

    // Letters can't be typed into the year.
    fireEvent.change(form.getByRole('textbox', { name: 'Film 1 year (optional)' }), { target: { value: '19a79' } })
    expect((form.getByRole('textbox', { name: 'Film 1 year (optional)' }) as HTMLInputElement).value).toBe('1979')
    fillFilm(form, 2, 'stalker', '1979')
    expect(form.getByText(/same film as #1/)).toBeTruthy()
    fillFilm(form, 2, 'Solaris', '1972')

    fireEvent.change(form.getByRole('combobox', { name: /Persona stamp/ }), { target: { value: 'custom' } })
    fireEvent.click(form.getByRole('button', { name: 'Generate Poster' }))
    expect(form.getByText(/Give your persona a name/)).toBeTruthy()
    fireEvent.change(form.getByRole('textbox', { name: 'Persona name' }), { target: { value: 'Slow Cinema Devotee' } })
    fireEvent.change(form.getByRole('textbox', { name: /Tagline/ }), { target: { value: 'Long takes only' } })
    await generate(form)
    const stamp = poster().getByTestId('persona-stamp')
    expect(stamp.getAttribute('data-persona')).toBe('custom')
    expect(stamp.textContent).toContain('Slow Cinema Devotee')
    expect(poster().getByText('My Top 2')).toBeTruthy()
  })

  it('leaves the stamp off with No stamp, and handles films with no year or rating', async () => {
    const form = openQuickMode()
    fillFilm(form, 1, 'Stalker')
    fireEvent.change(form.getByRole('combobox', { name: /Persona stamp/ }), { target: { value: 'none' } })
    await generate(form)
    expect(poster().queryByTestId('persona-stamp')).toBeNull()
    expect(poster().queryByTestId('rating-badge')).toBeNull()
    expect(poster().queryByTestId('decade-chart')).toBeNull()
    expect(poster().getByTestId('film-list').textContent).toContain('Stalker')
    expect(settingsPanel().getByText('Rate a film in the form to show this')).toBeTruthy()
    // The switch can still put a stamp on.
    fireEvent.click(settingsPanel().getByRole('switch', { name: /Cinephile Persona stamp/ }))
    expect(poster().getByTestId('persona-stamp')).toBeTruthy()
  })

  it('goes back to the form with the films kept, and Start over clears them', async () => {
    let form = openQuickMode()
    fillFilm(form, 1, 'Paris, Texas', '1984', '4')
    await generate(form)
    fireEvent.click(screen.getByRole('button', { name: 'Edit films' }))
    form = within(screen.getByTestId('quick-form'))
    expect((form.getByRole('textbox', { name: 'Film 1 title' }) as HTMLInputElement).value).toBe('Paris, Texas')
    expect((form.getByRole('combobox', { name: 'Film 1 rating' }) as HTMLSelectElement).value).toBe('4')
    fillFilm(form, 2, 'Heat', '1995', '4.5')
    await generate(form)
    expect(poster().getByText('My Top 2')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(screen.getByTestId('upload-area')).toBeTruthy()
    form = openQuickModeAgain()
    expect((form.getByRole('textbox', { name: 'Film 1 title' }) as HTMLInputElement).value).toBe('')
  })

  it('goes back to the upload area from the form', () => {
    const form = openQuickMode()
    fireEvent.click(form.getByRole('button', { name: /Upload instead/ }))
    expect(screen.getByRole('button', { name: /upload a letterboxd csv/i })).toBeTruthy()
  })
})

function openQuickModeAgain() {
  fireEvent.click(screen.getByRole('button', { name: /Don't want to export\? Build a Top 4 poster manually/ }))
  return within(screen.getByTestId('quick-form'))
}
