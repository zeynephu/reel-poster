import { activityDate } from './computeStats'
import type { ParsedExport } from './types'

/*
 * The Year Filter: "All Time", or one year of watching. A film belongs to the year of its
 * Watched Date, or of its Date when the file has no Watched Date (ratings.csv, watched.csv).
 */

export type YearFilter = 'all' | number

/** Years that have at least one dated row, newest first. */
export function availableYears(data: ParsedExport): number[] {
  const years = new Set<number>()
  for (const entry of data.entries) {
    const date = activityDate(entry)
    if (date) years.add(date.year)
  }
  return [...years].sort((a, b) => b - a)
}

/** A copy of the data with only the rows watched in that year. "all" returns the data unchanged. */
export function filterByYear(data: ParsedExport, year: YearFilter): ParsedExport {
  if (year === 'all') return data
  const entries = data.entries.filter((entry) => activityDate(entry)?.year === year)
  return { ...data, entries, totalRows: entries.length, skippedRows: 0 }
}

/** Rows that have no date, so they only show under All Time. */
export function undatedCount(data: ParsedExport): number {
  return data.entries.filter((entry) => activityDate(entry) === null).length
}

/** A year that isn't in the data falls back to All Time. */
export function validYear(year: YearFilter, years: number[]): YearFilter {
  return year === 'all' || years.includes(year) ? year : 'all'
}

export function yearLabel(year: YearFilter): string {
  return year === 'all' ? 'All Time' : String(year)
}
