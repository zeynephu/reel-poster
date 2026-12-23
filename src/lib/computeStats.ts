import type { ExportKind, FilmEntry, ParsedExport, QuickMeta, SimpleDate } from './types'

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export interface HighlightFilm {
  name: string
  year: number | null
  rating: number | null
  date: string | null
}

export interface RatingStats {
  average: number
  ratedCount: number
  /** Counts for every half-star step from 0.5 to 5, zeros included. */
  distribution: { rating: number; count: number }[]
}

export interface ActivityStats {
  /** Which column the dates came from. 'mixed': a merged archive, Watched Date where the diary has it, else Date. */
  source: 'watched-date' | 'date' | 'mixed'
  datedCount: number
  byYear: { year: number; count: number }[]
  mostActiveYear: { year: number; count: number }
  mostActiveMonth: { year: number; month: number; label: string; count: number }
  /** Counts for January to December across all years. */
  byMonthOfYear: { month: number; label: string; count: number }[]
}

export interface ReleaseStats {
  datedCount: number
  unknownCount: number
  /** Every decade from the oldest to the newest, zeros included so the chart has no gaps. */
  decades: { decade: number; label: string; count: number }[]
  topDecade: { decade: number; label: string; count: number }
  topYears: { year: number; count: number }[]
  /** Films per release year, oldest first. */
  yearCounts: { year: number; count: number }[]
  oldest: { name: string; year: number }
  newest: { name: string; year: number }
}

export interface LetterboxdStats {
  kind: ExportKind
  totalEntries: number
  uniqueFilms: number
  /** Only for diary and reviews files, which record rewatches. */
  rewatchCount: number | null
  rating: RatingStats | null
  /** 'favourites': a Quick Mode Top 4, kept in the order it was typed. */
  highlights: { mode: 'top-rated' | 'recent' | 'file-order' | 'favourites'; films: HighlightFilm[] }
  activity: ActivityStats | null
  releases: ReleaseStats | null
  /** Set for a Quick Mode Top 4: the name and persona typed in with the films. */
  quick?: QuickMeta
}

/** Enough for the longest list a poster shows (the receipt). The stats view shows the first ten. */
export const HIGHLIGHT_COUNT = 20

export function filmKey(entry: Pick<FilmEntry, 'name' | 'year'>): string {
  return `${entry.name.trim().toLowerCase()}|${entry.year ?? ''}`
}

/** The date that best says when the film was watched: Watched Date first, then Date. */
export function activityDate(entry: FilmEntry): SimpleDate | null {
  return entry.watchedDate ?? entry.date
}

function compareIsoDesc(a: SimpleDate | null, b: SimpleDate | null): number {
  if (a && b) return a.iso < b.iso ? 1 : a.iso > b.iso ? -1 : 0
  if (a) return -1
  if (b) return 1
  return 0
}

function toHighlight(entry: FilmEntry): HighlightFilm {
  return {
    name: entry.name,
    year: entry.year,
    rating: entry.rating,
    date: activityDate(entry)?.iso ?? null,
  }
}

/** Picks the larger count; on a tie, the later key wins so the most recent period is shown. */
function pickMax<T extends { count: number }>(items: T[], laterThan: (a: T, b: T) => boolean): T {
  return items.reduce((best, item) =>
    item.count > best.count || (item.count === best.count && laterThan(item, best)) ? item : best,
  )
}

function computeRating(entries: FilmEntry[], hasRatingColumn: boolean): RatingStats | null {
  if (!hasRatingColumn) return null
  const rated = entries.filter((e): e is FilmEntry & { rating: number } => e.rating !== null)
  if (rated.length === 0) return null
  const sum = rated.reduce((total, e) => total + e.rating, 0)
  const distribution = Array.from({ length: 10 }, (_, i) => {
    const rating = (i + 1) / 2
    return { rating, count: rated.filter((e) => e.rating === rating).length }
  })
  return { average: sum / rated.length, ratedCount: rated.length, distribution }
}

function computeHighlights(entries: FilmEntry[], rating: RatingStats | null): LetterboxdStats['highlights'] {
  if (rating) {
    // For each film keep its most recent rating, so a rewatch that changed your mind wins.
    const latestRated = new Map<string, FilmEntry>()
    for (const entry of entries) {
      if (entry.rating === null) continue
      const key = filmKey(entry)
      const current = latestRated.get(key)
      if (!current) {
        latestRated.set(key, entry)
        continue
      }
      const order = compareIsoDesc(activityDate(entry), activityDate(current))
      if (order < 0 || (order === 0 && entry.index > current.index)) latestRated.set(key, entry)
    }
    const films = [...latestRated.values()]
      .sort(
        (a, b) =>
          (b.rating ?? 0) - (a.rating ?? 0) ||
          compareIsoDesc(activityDate(a), activityDate(b)) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, HIGHLIGHT_COUNT)
      .map(toHighlight)
    return { mode: 'top-rated', films }
  }

  const hasDates = entries.some((e) => activityDate(e) !== null)
  const ordered = hasDates
    ? [...entries].sort((a, b) => compareIsoDesc(activityDate(a), activityDate(b)) || b.index - a.index)
    : [...entries].reverse()

  const seen = new Set<string>()
  const films: HighlightFilm[] = []
  for (const entry of ordered) {
    const key = filmKey(entry)
    if (seen.has(key)) continue
    seen.add(key)
    films.push(toHighlight(entry))
    if (films.length === HIGHLIGHT_COUNT) break
  }
  return { mode: hasDates ? 'recent' : 'file-order', films }
}

function computeActivity(entries: FilmEntry[], hasWatchedDate: boolean, merged: boolean): ActivityStats | null {
  const dated = entries.map(activityDate).filter((d): d is SimpleDate => d !== null)
  if (dated.length === 0) return null

  const years = new Map<number, number>()
  const months = new Map<string, { year: number; month: number; count: number }>()
  const monthOfYear = Array.from({ length: 12 }, () => 0)

  for (const d of dated) {
    years.set(d.year, (years.get(d.year) ?? 0) + 1)
    const key = `${d.year}-${d.month}`
    const m = months.get(key) ?? { year: d.year, month: d.month, count: 0 }
    m.count++
    months.set(key, m)
    monthOfYear[d.month - 1]++
  }

  const byYear = [...years.entries()].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year)
  const mostActiveYear = pickMax(byYear, (a, b) => a.year > b.year)
  const topMonth = pickMax([...months.values()], (a, b) => a.year * 12 + a.month > b.year * 12 + b.month)

  // Diary dates come from Watched Date when any row has one; otherwise from Date.
  const usedWatchedDate = hasWatchedDate && entries.some((e) => e.watchedDate !== null)

  const mixed = merged && usedWatchedDate && entries.some((e) => e.watchedDate === null && e.date !== null)

  return {
    source: mixed ? 'mixed' : usedWatchedDate ? 'watched-date' : 'date',
    datedCount: dated.length,
    byYear,
    mostActiveYear,
    mostActiveMonth: { ...topMonth, label: `${MONTH_NAMES[topMonth.month - 1]} ${topMonth.year}` },
    byMonthOfYear: monthOfYear.map((count, i) => ({ month: i + 1, label: MONTH_NAMES[i], count })),
  }
}

function computeReleases(films: FilmEntry[]): ReleaseStats | null {
  const withYear = films.filter((f): f is FilmEntry & { year: number } => f.year !== null)
  if (withYear.length === 0) return null

  const years = new Map<number, number>()
  const decadeCounts = new Map<number, number>()
  for (const film of withYear) {
    years.set(film.year, (years.get(film.year) ?? 0) + 1)
    const decade = Math.floor(film.year / 10) * 10
    decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1)
  }

  const firstDecade = Math.min(...decadeCounts.keys())
  const lastDecade = Math.max(...decadeCounts.keys())
  const decades: ReleaseStats['decades'] = []
  for (let decade = firstDecade; decade <= lastDecade; decade += 10) {
    decades.push({ decade, label: `${decade}s`, count: decadeCounts.get(decade) ?? 0 })
  }

  const topYears = [...years.entries()]
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.count - a.count || b.year - a.year)
    .slice(0, 5)

  const byYearAsc = [...withYear].sort((a, b) => a.year - b.year || a.index - b.index)
  const oldest = byYearAsc[0]
  const newest = byYearAsc[byYearAsc.length - 1]

  return {
    datedCount: withYear.length,
    unknownCount: films.length - withYear.length,
    decades,
    topDecade: pickMax(decades, (a, b) => a.decade > b.decade),
    topYears,
    yearCounts: [...years.entries()].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year),
    oldest: { name: oldest.name, year: oldest.year },
    newest: { name: newest.name, year: newest.year },
  }
}

/** Pure: turns parsed rows into the numbers the preview and poster show. */
export function computeStats(data: ParsedExport): LetterboxdStats {
  const { entries, columns, kind } = data

  // One entry per film for anything about films rather than viewings.
  const uniqueMap = new Map<string, FilmEntry>()
  for (const entry of entries) {
    if (!uniqueMap.has(filmKey(entry))) uniqueMap.set(filmKey(entry), entry)
  }
  const uniqueFilms = [...uniqueMap.values()]

  const rating = computeRating(entries, columns.rating)
  const recordsRewatches = kind === 'diary' || kind === 'reviews' || (kind === 'archive' && columns.rewatch)

  if (kind === 'quick') {
    // A hand-picked Top 4: the films stay in the order they were typed, not sorted by rating.
    return {
      kind,
      totalEntries: entries.length,
      uniqueFilms: uniqueFilms.length,
      rewatchCount: null,
      rating,
      highlights: { mode: 'favourites', films: uniqueFilms.map(toHighlight) },
      activity: null,
      releases: computeReleases(uniqueFilms),
      quick: data.quick ?? { handle: '', persona: null },
    }
  }

  return {
    kind,
    totalEntries: entries.length,
    uniqueFilms: uniqueFilms.length,
    rewatchCount: recordsRewatches ? entries.filter((e) => e.rewatch).length : null,
    rating,
    highlights: computeHighlights(entries, rating),
    activity: computeActivity(entries, columns.watchedDate, kind === 'archive'),
    releases: computeReleases(uniqueFilms),
  }
}
