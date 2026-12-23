// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import JSZip from 'jszip'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { ExportPanel } from '../components/poster/ExportPanel'
import { computeStats } from '../lib/computeStats'
import { ExportError } from '../lib/exportPoster'
import { parseLetterboxdCsv } from '../lib/parseLetterboxd'
import { initialPosterSettings } from '../lib/poster'

const DIARY = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2025-01-04,Past Lives,2023,a,4.5,,,2025-01-03\n2025-02-01,Aftersun,2022,b,5,,,2025-01-31\n'
const RATINGS = 'Date,Name,Year,Letterboxd URI,Rating\n2025-01-04,Stalker,1979,c,5\n'

async function exportZip(files: Record<string, string>, name = 'letterboxd-zeynep-2026-12-23-utc.zip') {
  const zip = new JSZip()
  for (const [path, content] of Object.entries(files)) zip.file(path, content)
  const data = await zip.generateAsync({ type: 'arraybuffer' })
  return new File([data], name, { type: 'application/zip' })
}

function dropOnLanding(file: File) {
  const zone = screen.getByRole('button', { name: /upload a letterboxd csv/i })
  fireEvent.drop(zone, { dataTransfer: { files: [file], types: ['Files'] } })
}

function pickReplacement(file: File) {
  fireEvent.change(screen.getByTestId('replace-input'), { target: { files: [file] } })
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:poster')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('whole export ZIP', () => {
  it('merges the files of a dropped ZIP and says so', async () => {
    render(<App />)
    expect(screen.getByText(/drop your letterboxd csv or \.zip/i)).toBeTruthy()
    dropOnLanding(await exportZip({ 'diary.csv': DIARY, 'ratings.csv': RATINGS, 'watched.csv': 'Name\nx\n' }))
    await screen.findByRole('heading', { name: 'letterboxd-zeynep-2026-12-23-utc.zip' })
    expect(screen.getByText(/^Combined diary\.csv, ratings\.csv and watched\.csv from letterboxd-zeynep-2026-12-23-utc\.zip, matched by title and year\./)).toBeTruthy()
    const poster = within(screen.getByTestId('poster'))
    expect(poster.getByText('Past Lives')).toBeTruthy()
    // Stalker is only in ratings.csv, and still makes the top films.
    expect(poster.getByText('Stalker')).toBeTruthy()
  })

  it('shows a friendly error for a ZIP without export files', async () => {
    render(<App />)
    dropOnLanding(await exportZip({ 'holiday.jpg': 'x' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/no diary, ratings or watched file/i)
  })
})

describe('Upload Different CSV', () => {
  it('swaps files without leaving the poster and keeps the design', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Try with Sample Data' }))
    await screen.findByTestId('poster')
    fireEvent.click(screen.getByRole('radio', { name: 'Midnight Cinema' }))
    fireEvent.click(screen.getByRole('radio', { name: /4:5/ }))

    pickReplacement(new File([RATINGS], 'ratings.csv', { type: 'text/csv' }))
    await screen.findByRole('heading', { name: 'ratings.csv' })
    const poster = screen.getByTestId('poster')
    expect(within(poster).getByText('Stalker')).toBeTruthy()
    expect(poster.getAttribute('data-theme')).toBe('midnight')
    expect(poster.getAttribute('data-format')).toBe('feed')
  })

  it('takes a ZIP too', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'watched' }))
    await screen.findByTestId('poster')
    pickReplacement(await exportZip({ 'export/diary.csv': DIARY }))
    await screen.findByRole('heading', { name: 'diary.csv' })
  })

  it('keeps the current poster when the new file is unusable', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Try with Sample Data' }))
    await screen.findByTestId('poster')
    pickReplacement(new File(['\u0089PNG'], 'cat.png', { type: 'image/png' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/isn't a CSV.*current poster is unchanged/i)
    expect(screen.getByRole('heading', { name: 'sample-diary.csv' })).toBeTruthy()
    fireEvent.click(within(alert).getByRole('button', { name: /dismiss/i }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('switches rapidly between sample and uploaded data without stale results', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Try with Sample Data' }))
    await screen.findByTestId('poster')
    pickReplacement(new File([DIARY], 'first.csv', { type: 'text/csv' }))
    pickReplacement(new File([RATINGS], 'second.csv', { type: 'text/csv' }))
    await screen.findByRole('heading', { name: 'second.csv' })
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: 'ratings' }))
    await screen.findByRole('heading', { name: 'sample-ratings.csv' })
    await act(async () => {})
    expect(screen.getAllByTestId('poster')).toHaveLength(1)
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })
})

describe('help modal', () => {
  it('opens, recommends diary.csv and closes with Escape', async () => {
    render(<App />)
    const opener = screen.getByRole('button', { name: 'How do I get my CSV?' })
    fireEvent.click(opener)
    const dialog = screen.getByRole('dialog', { name: 'How do I get my CSV?' })
    expect(within(dialog).getByText(/diary\.csv gives the best results/i)).toBeTruthy()
    expect(within(dialog).getByText(/drop the whole \.zip here/i)).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('closes from the button and the backdrop', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'How do I get my CSV?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'How do I get my CSV?' }))
    fireEvent.click(screen.getByTestId('modal-backdrop'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('ExportPanel', () => {
  const stats = computeStats((() => {
    const r = parseLetterboxdCsv(DIARY)
    if (!r.ok) throw new Error('fixture')
    return r.data
  })())
  const settings = initialPosterSettings(stats)

  function setup(renderImpl: Parameters<typeof ExportPanel>[0]['render']) {
    const ref = createRef<HTMLDivElement>()
    const node = document.createElement('div')
    ;(ref as { current: HTMLDivElement | null }).current = node
    render(<ExportPanel settings={settings} posterRef={ref} render={renderImpl} />)
    return node
  }

  it('shows a busy, disabled button while it works, then a ready toast and downloads', async () => {
    let finish: (b: Blob) => void = () => {}
    const renderImpl = vi.fn(() => new Promise<Blob>((resolve) => (finish = resolve)))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const node = setup(renderImpl)

    const button = screen.getByRole('button', { name: 'Download Poster (PNG)' })
    fireEvent.click(button)
    const busy = screen.getByRole('button', { name: /making your png/i })
    expect((busy as HTMLButtonElement).disabled).toBe(true)
    expect(busy.getAttribute('aria-busy')).toBe('true')
    fireEvent.click(busy) // a second click while busy does nothing
    expect(renderImpl).toHaveBeenCalledTimes(1)
    expect(renderImpl.mock.calls[0]).toEqual([node, { format: expect.objectContaining({ width: 1080, height: 1920 }), scale: 2, background: '#f4f0e8' }])

    await act(async () => finish(new Blob(['png'], { type: 'image/png' })))
    const toast = await screen.findByRole('status')
    expect(toast.textContent).toMatch(/my-film-archive-story-2160x3840\.png/)
    expect(click).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Download Poster (PNG)' })).toBeTruthy()

    fireEvent.click(within(toast).getByRole('button', { name: /view image/i }))
    expect(within(screen.getByRole('dialog')).getByRole('img').getAttribute('src')).toBe('blob:poster')
  })

  it('exports the standard size when chosen', async () => {
    const renderImpl = vi.fn(async () => new Blob(['png']))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    setup(renderImpl)
    fireEvent.click(screen.getByRole('radio', { name: /standard/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Download Poster (PNG)' }))
    expect((await screen.findByRole('status')).textContent).toMatch(/1080x1920\.png/)
    expect((renderImpl.mock.calls[0] as unknown[])[1]).toMatchObject({ scale: 1 })
  })

  it('shows an error toast and can try again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const renderImpl = vi.fn().mockRejectedValueOnce(new ExportError('encode', 'x')).mockResolvedValueOnce(new Blob(['png']))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    setup(renderImpl)
    fireEvent.click(screen.getByRole('button', { name: 'Download Poster (PNG)' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/couldn't make the png.*memory/i)
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy())
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
