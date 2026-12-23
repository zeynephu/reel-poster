// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App'

afterEach(cleanup)

function openStats() {
  fireEvent.click(screen.getByRole('tab', { name: 'All stats' }))
}

function dropFile(file: File) {
  const zone = screen.getByRole('button', { name: /upload a letterboxd csv/i })
  fireEvent.drop(zone, { dataTransfer: { files: [file], types: ['Files'] } })
}

describe('App', () => {
  it('shows the landing screen with the privacy note and sample button', () => {
    render(<App />)
    expect(screen.getByText(/turn your letterboxd history into a poster/i)).toBeTruthy()
    expect(screen.getByText(/your data never leaves your browser/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try with Sample Data' })).toBeTruthy()
  })

  it('loads the diary sample and shows every stat', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Try with Sample Data' }))
    await screen.findByText('sample-diary.csv')
    openStats()
    for (const label of ['Films watched', 'Average rating', 'Most active year', 'Most active month', 'Top rated', 'Release decades', 'Ratings']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('hides rating stats for the watched sample', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'watched' }))
    await screen.findByText('sample-watched.csv')
    openStats()
    expect(screen.queryByText('Average rating')).toBeNull()
    expect(screen.getByText('Most recently watched')).toBeTruthy()
    expect(screen.getByText(/no ratings, so rating stats are hidden/i)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('shows a friendly error for a non-CSV file and recovers', async () => {
    render(<App />)
    dropFile(new File(['\u0089PNG'], 'poster.png', { type: 'image/png' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/isn't a CSV/i)
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('reads a dropped ratings.csv and can start over', async () => {
    render(<App />)
    dropFile(new File(['\uFEFFDate,Name,Year,Letterboxd URI,Rating\n2025-01-04,Past Lives,2023,a,5\n,,,,\n2025-01-05,,2022,b,4\n'], 'ratings.csv', { type: 'text/csv' }))
    await screen.findByText('ratings.csv')
    expect(screen.getByText(/1 row skipped/)).toBeTruthy()
    openStats()
    expect(screen.getAllByText('5.00').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Try with Sample Data' })).toBeTruthy())
  })
})
