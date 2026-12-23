import Papa from 'papaparse'
import type {
  ColumnPresence,
  ExportKind,
  FilmEntry,
  ParseErrorInfo,
  ParseOutcome,
  SimpleDate,
} from './types'

type Field = keyof ColumnPresence

/** Header names we accept for each field, after normalising case and spacing. */
const HEADER_ALIASES: Record<Field, string[]> = {
  name: ['name', 'title', 'film', 'film name', 'film title'],
  year: ['year', 'release year'],
  uri: ['letterboxd uri', 'letterboxd url', 'uri', 'url'],
  rating: ['rating', 'stars'],
  date: ['date', 'date added', 'logged date', 'date logged'],
  watchedDate: ['watched date', 'date watched'],
  rewatch: ['rewatch'],
  tags: ['tags'],
}

const MIN_YEAR = 1870
const MAX_YEAR = 2100

export function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
}

function error(code: ParseErrorInfo['code'], title: string, message: string): ParseOutcome {
  return { ok: false, error: { code, title, message } }
}

export const ERRORS = {
  empty: () => error('empty', 'This file is empty', 'Choose watched.csv, ratings.csv or diary.csv from your Letterboxd export.'),
  zip: () =>
    error(
      'zip',
      "We couldn't open this ZIP",
      'It may be damaged or still downloading. Download your export from Letterboxd again, or unzip it and upload diary.csv.',
    ),
  zipNoCsv: () =>
    error(
      'zip-no-csv',
      'No diary, ratings or watched file in this ZIP',
      "This doesn't look like a Letterboxd export. On Letterboxd, open Settings, then Data, then Export your data, and drop that ZIP here.",
    ),
  binary: () =>
    error('binary', "That file isn't a CSV", 'It looks like an image, document or other binary file. Upload a .csv file from your Letterboxd export, or the whole export .zip.'),
  notCsv: () =>
    error('not-csv', "That file isn't a CSV", 'Upload diary.csv, ratings.csv or watched.csv from your Letterboxd export, or the whole export .zip.'),
  missingName: () =>
    error(
      'missing-name',
      "This doesn't look like a Letterboxd export",
      'We couldn\'t find a "Name" column. Upload watched.csv, ratings.csv or diary.csv from your Letterboxd export.',
    ),
  noRows: () =>
    error('no-rows', 'No films found', 'The file has the right columns but no rows with a film title in them.'),
  tooLarge: (limitMb: number) =>
    error('too-large', 'This file is too large', `Files up to ${limitMb} MB are supported. Letterboxd exports are usually far smaller.`),
}

/** True when the text looks like a ZIP archive or other binary data. */
export function sniffBinary(text: string): 'zip' | 'binary' | null {
  if (text.startsWith('PK\u0003\u0004') || text.startsWith('PK\u0005\u0006')) return 'zip'
  const sample = text.slice(0, 4096)
  if (sample.includes('\u0000')) return 'binary'
  let suspicious = 0
  for (const ch of sample) {
    const code = ch.charCodeAt(0)
    if (ch === '\uFFFD' || (code < 32 && ch !== '\n' && ch !== '\r' && ch !== '\t')) suspicious++
  }
  return sample.length > 0 && suspicious / sample.length > 0.05 ? 'binary' : null
}

export function parseSimpleDate(raw: string | undefined): SimpleDate | null {
  if (!raw) return null
  const match = raw.trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[T\s])/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return null
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (day < 1 || day > daysInMonth) return null
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return { year, month, day, iso }
}

export function parseYear(raw: string | undefined): number | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!/^\d{4}$/.test(trimmed)) return null
  const year = Number(trimmed)
  return year >= MIN_YEAR && year <= MAX_YEAR ? year : null
}

/** Letterboxd ratings run from 0.5 to 5 in half-star steps. Anything else is treated as unrated. */
export function parseRating(raw: string | undefined): number | null {
  if (!raw) return null
  const trimmed = raw.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value <= 0 || value > 5) return null
  return Math.round(value * 2) / 2
}

function parseRewatch(raw: string | undefined): boolean {
  const value = raw?.trim().toLowerCase()
  return value === 'yes' || value === 'true' || value === '1'
}

function parseTags(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

function detectKind(columns: ColumnPresence, headers: string[]): ExportKind {
  if (headers.includes('review')) return 'reviews'
  if (columns.watchedDate || columns.rewatch) return 'diary'
  if (columns.rating) return 'ratings'
  return 'watched'
}

/**
 * Parses the text of a Letterboxd CSV export (watched, ratings, diary or reviews).
 * Pure: never throws, never touches the DOM or network.
 */
export function parseLetterboxdCsv(input: string): ParseOutcome {
  if (typeof input !== 'string') return ERRORS.notCsv()

  const sniff = sniffBinary(input)
  if (sniff === 'zip') return ERRORS.zip()
  if (sniff === 'binary') return ERRORS.binary()

  const text = input.replace(/^\uFEFF/, '')
  if (text.trim() === '') return ERRORS.empty()

  const firstChar = text.trimStart()[0]
  if (firstChar === '{' || firstChar === '[' || firstChar === '<') return ERRORS.notCsv()

  let rows: string[][]
  try {
    const result = Papa.parse<string[]>(text, {
      header: false,
      skipEmptyLines: 'greedy',
      delimitersToGuess: [',', ';', '\t'],
    })
    rows = result.data.filter((row): row is string[] => Array.isArray(row))
  } catch {
    return ERRORS.notCsv()
  }

  if (rows.length === 0) return ERRORS.empty()

  const headers = rows[0].map((h) => normalizeHeader(String(h ?? '')))
  const columnIndex = {} as Record<Field, number>
  for (const field of Object.keys(HEADER_ALIASES) as Field[]) {
    columnIndex[field] = headers.findIndex((h) => HEADER_ALIASES[field].includes(h))
  }
  if (columnIndex.name === -1) return ERRORS.missingName()

  const has = (field: Field) => columnIndex[field] !== -1
  const columns: ColumnPresence = {
    name: has('name'),
    year: has('year'),
    uri: has('uri'),
    rating: has('rating'),
    date: has('date'),
    watchedDate: has('watchedDate'),
    rewatch: has('rewatch'),
    tags: has('tags'),
  }

  const cell = (row: string[], field: Field): string | undefined => {
    const i = columnIndex[field]
    if (i === -1 || i >= row.length) return undefined
    const value = row[i]
    return typeof value === 'string' ? value : value == null ? undefined : String(value)
  }

  const entries: FilmEntry[] = []
  let skippedRows = 0
  const dataRows = rows.slice(1)

  let blankRows = 0

  for (const row of dataRows) {
    // Rows of nothing but separators are layout noise, not malformed data.
    if (row.every((v) => String(v ?? '').trim() === '')) {
      blankRows++
      continue
    }
    // Extra fields that hold data mean the row is misaligned (for example an unquoted comma).
    if (row.length > headers.length && row.slice(headers.length).some((v) => String(v ?? '').trim() !== '')) {
      skippedRows++
      continue
    }
    const name = cell(row, 'name')?.trim()
    if (!name) {
      skippedRows++
      continue
    }
    entries.push({
      name,
      year: parseYear(cell(row, 'year')),
      uri: cell(row, 'uri')?.trim() || null,
      rating: parseRating(cell(row, 'rating')),
      date: parseSimpleDate(cell(row, 'date')),
      watchedDate: parseSimpleDate(cell(row, 'watchedDate')),
      rewatch: parseRewatch(cell(row, 'rewatch')),
      tags: parseTags(cell(row, 'tags')),
      index: entries.length,
    })
  }

  if (entries.length === 0) return ERRORS.noRows()

  return {
    ok: true,
    data: {
      kind: detectKind(columns, headers),
      columns,
      entries,
      totalRows: dataRows.length - blankRows,
      skippedRows,
    },
  }
}
