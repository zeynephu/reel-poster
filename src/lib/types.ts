/**
 * Which Letterboxd export a file looks like, judged from its headers.
 * 'archive' is several files of the export merged into one (diary, ratings and watched).
 */
export type ExportKind = 'diary' | 'reviews' | 'ratings' | 'watched' | 'archive'

/** A calendar date with no time zone, so it never shifts by a day. */
export interface SimpleDate {
  year: number
  month: number // 1-12
  day: number
  iso: string // YYYY-MM-DD
}

export interface FilmEntry {
  name: string
  year: number | null
  uri: string | null
  rating: number | null
  /** The "Date" column: when the film was logged, rated or added. */
  date: SimpleDate | null
  /** The "Watched Date" column (diary and reviews only). */
  watchedDate: SimpleDate | null
  rewatch: boolean
  tags: string[]
  /** Position in the file, used to keep sorting stable. */
  index: number
}

export interface ColumnPresence {
  name: boolean
  year: boolean
  uri: boolean
  rating: boolean
  date: boolean
  watchedDate: boolean
  rewatch: boolean
  tags: boolean
}

export interface ParsedExport {
  kind: ExportKind
  columns: ColumnPresence
  entries: FilmEntry[]
  /** Data rows in the file, not counting the header or blank lines. */
  totalRows: number
  /** Rows that were dropped because they had no title or were misaligned. */
  skippedRows: number
  /** Set when several export files were merged into this one. */
  merge?: MergeSummary
}

/** What merging diary.csv, ratings.csv and watched.csv did, for the notice and the stats view. */
export interface MergeSummary {
  /** The files that had films in them, in the order they were merged. */
  files: string[]
  /** Diary rows kept as they are (one per viewing). */
  diaryEntries: number
  /** Films that were only in ratings.csv. */
  addedFromRatings: number
  /** Films that were only in watched.csv. */
  addedFromWatched: number
  /** Diary films logged without a rating that got their rating from ratings.csv. */
  ratingsFilled: number
}

export type ParseErrorCode =
  | 'empty'
  | 'too-large'
  | 'zip'
  | 'zip-no-csv'
  | 'binary'
  | 'not-csv'
  | 'missing-name'
  | 'no-rows'

export interface ParseErrorInfo {
  code: ParseErrorCode
  title: string
  message: string
}

export type ParseOutcome =
  | { ok: true; data: ParsedExport }
  | { ok: false; error: ParseErrorInfo }
