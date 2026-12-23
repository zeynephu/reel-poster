import { activityDate, filmKey } from './computeStats'
import type { ColumnPresence, FilmEntry, MergeSummary, ParsedExport } from './types'

/*
 * Merges the files of one Letterboxd export into a single archive.
 *
 * Many people don't log every film in their diary: they tick films as watched, or only rate them.
 * diary.csv alone then misses part of their history, so the archive is built like this:
 *   1. Every diary row is kept (one row per viewing, rewatches included).
 *   2. A film from ratings.csv that the diary doesn't have is added once, with its rating.
 *      A diary film that was never rated in the diary takes its rating from ratings.csv.
 *   3. A film from watched.csv that neither file has is added once, unrated.
 * Films are matched by Name + Year, the same key the stats use.
 */

export interface ExportPart {
  /** The file's name, e.g. diary.csv. */
  name: string
  data: ParsedExport
}

/** Diary (or reviews) first, then ratings, then watched. */
// A Quick Mode Top 4 is never merged with export files; it only appears here so every kind has a place.
const ROLE_ORDER: Record<ParsedExport['kind'], number> = { diary: 0, reviews: 0, archive: 0, ratings: 1, watched: 2, quick: 3 }

function orColumns(parts: ExportPart[]): ColumnPresence {
  const columns = { ...parts[0].data.columns }
  for (const part of parts.slice(1)) {
    for (const key of Object.keys(columns) as (keyof ColumnPresence)[]) columns[key] = columns[key] || part.data.columns[key]
  }
  return columns
}

/** The latest viewing of a film: latest date first, then the later row in the file. */
function isLater(a: FilmEntry, b: FilmEntry): boolean {
  const da = activityDate(a)?.iso ?? ''
  const db = activityDate(b)?.iso ?? ''
  return da > db || (da === db && a.index > b.index)
}

export function mergeExports(input: ExportPart[]): ParsedExport {
  if (input.length === 0) throw new Error('Nothing to merge')
  const parts = [...input].sort((a, b) => ROLE_ORDER[a.data.kind] - ROLE_ORDER[b.data.kind])
  if (parts.length === 1) return parts[0].data

  const diaryParts = parts.filter((p) => ROLE_ORDER[p.data.kind] === 0)
  const ratingsParts = parts.filter((p) => p.data.kind === 'ratings')
  const watchedParts = parts.filter((p) => p.data.kind === 'watched')

  const entries: FilmEntry[] = []
  const known = new Set<string>()
  const add = (entry: FilmEntry) => {
    entries.push({ ...entry, tags: [...entry.tags], index: entries.length })
    known.add(filmKey(entry))
  }

  for (const part of diaryParts) for (const entry of part.data.entries) add(entry)
  const diaryEntries = entries.length

  // ratings.csv holds each film's current rating; the last row for a film wins.
  const currentRating = new Map<string, FilmEntry>()
  for (const part of ratingsParts) for (const entry of part.data.entries) if (entry.rating !== null) currentRating.set(filmKey(entry), entry)

  // Diary films that were never rated in the diary get their rating on their latest viewing.
  let ratingsFilled = 0
  const latestUnrated = new Map<string, FilmEntry | null>()
  for (const entry of entries) {
    const key = filmKey(entry)
    if (entry.rating !== null) latestUnrated.set(key, null)
    else if (latestUnrated.get(key) !== null) {
      const current = latestUnrated.get(key)
      if (!current || isLater(entry, current)) latestUnrated.set(key, entry)
    }
  }
  for (const [key, entry] of latestUnrated) {
    const rated = currentRating.get(key)
    if (entry && rated) {
      entry.rating = rated.rating
      ratingsFilled++
    }
  }

  let addedFromRatings = 0
  for (const part of ratingsParts) {
    for (const entry of part.data.entries) {
      if (known.has(filmKey(entry))) continue
      add({ ...entry, rating: currentRating.get(filmKey(entry))?.rating ?? entry.rating, rewatch: false })
      addedFromRatings++
    }
  }

  let addedFromWatched = 0
  for (const part of watchedParts) {
    for (const entry of part.data.entries) {
      if (known.has(filmKey(entry))) continue
      add({ ...entry, rewatch: false })
      addedFromWatched++
    }
  }

  const merge: MergeSummary = {
    files: parts.map((p) => p.name),
    diaryEntries,
    addedFromRatings,
    addedFromWatched,
    ratingsFilled,
  }

  return {
    kind: 'archive',
    columns: orColumns(parts),
    entries,
    totalRows: parts.reduce((n, p) => n + p.data.totalRows, 0),
    skippedRows: parts.reduce((n, p) => n + p.data.skippedRows, 0),
    merge,
  }
}

function list(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** What the app says after merging, e.g. "Combined diary.csv, ratings.csv and watched.csv from export.zip …". */
export function mergeNotice(merge: MergeSummary, source: string | null): string {
  const from = source ? ` from ${source}` : ''
  const added: string[] = []
  if (merge.addedFromRatings > 0) added.push(`${merge.addedFromRatings} only in ratings.csv`)
  if (merge.addedFromWatched > 0) added.push(`${merge.addedFromWatched} only in watched.csv`)
  const total = merge.addedFromRatings + merge.addedFromWatched
  const extra =
    total > 0
      ? ` ${total === 1 ? 'One film wasn’t' : `${total.toLocaleString('en-US')} films weren’t`} in your diary (${list(added)}), so ${total === 1 ? 'it was' : 'they were'} added.`
      : ' Every film was already in your diary.'
  return `Combined ${list(merge.files)}${from}, matched by title and year.${extra}`
}
