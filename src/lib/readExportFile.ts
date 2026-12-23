import { ERRORS, parseLetterboxdCsv, sniffBinary } from './parseLetterboxd'
import type JSZipInstance from 'jszip'
import { mergeExports, mergeNotice, type ExportPart } from './mergeExports'
import type { ParseOutcome } from './types'

export const MAX_FILE_MB = 20
/** Whole-export ZIPs are a few MB at most; this only stops something absurd. */
export const MAX_ZIP_MB = 100

const CSV_TYPES = new Set(['text/csv', 'application/csv', 'text/plain', 'application/vnd.ms-excel', 'text/x-csv', ''])
const ZIP_TYPES = new Set(['application/zip', 'application/x-zip-compressed', 'application/x-zip', 'multipart/x-zip'])

/** Which CSV to use from the whole export, best first: diary has dates, ratings and rewatches. */
export const ZIP_PREFERENCE = ['diary.csv', 'ratings.csv', 'watched.csv'] as const

/** Folders in the export that hold other things with the same file names. */
const IGNORED_FOLDERS = new Set(['__macosx', 'deleted', 'orphaned', 'likes', 'lists'])

/** Minimal shape of a browser File, so this stays testable outside the DOM. */
export interface FileLike {
  name: string
  size: number
  type: string
  text(): Promise<string>
  arrayBuffer?(): Promise<ArrayBuffer>
}

/** Set when the CSV came out of a ZIP, so the app can say which file it used. */
export interface ZipPick {
  /** The CSV's own name, e.g. diary.csv. */
  name: string
  /** Its path inside the ZIP. */
  path: string
  zipName: string
  /** Preferred files that were in the ZIP but had no films, so a later one was used. */
  skipped: string[]
}

/** Set when several export files were combined, so the app can name the source and say what it did. */
export interface MergePick {
  /** The ZIP's name, or null when the CSVs were dropped together. */
  source: string | null
}

export type ReadOutcome = ParseOutcome & { picked?: ZipPick; merged?: MergePick }

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

export function isZipFile(file: Pick<FileLike, 'name' | 'type'>): boolean {
  return extensionOf(file.name) === 'zip' || ZIP_TYPES.has(file.type)
}

/**
 * From the paths in a ZIP, the CSVs to try, best first: diary.csv, then ratings.csv, then watched.csv.
 * Files in deleted/, orphaned/, likes/, lists/ and macOS metadata are ignored. If the export was zipped
 * inside an extra folder, the copy closest to the top wins.
 */
export function pickExportCsvs(paths: string[]): string[] {
  const usable = paths.filter((path) => {
    const parts = path.split('/').filter(Boolean)
    if (parts.length === 0 || path.endsWith('/')) return false
    if (parts.some((p) => IGNORED_FOLDERS.has(p.toLowerCase()))) return false
    return !baseName(path).startsWith('._')
  })
  const picks: string[] = []
  for (const wanted of ZIP_PREFERENCE) {
    const matches = usable
      .filter((path) => baseName(path).toLowerCase() === wanted)
      .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
    if (matches.length > 0) picks.push(matches[0])
  }
  return picks
}

interface ZipEntryLike {
  async(type: 'string'): Promise<string>
  _data?: { uncompressedSize?: number }
}

/**
 * Opens a Letterboxd export ZIP in the browser. diary.csv, ratings.csv and watched.csv are all read and
 * merged into one archive (see mergeExports), so films that were only rated or ticked as watched still
 * count. When only one of them has films, that one is used as it is. Nothing is uploaded.
 */
export async function readExportZip(data: ArrayBuffer | Uint8Array, zipName: string): Promise<ReadOutcome> {
  let zip: JSZipInstance
  try {
    const JSZip = (await import('jszip')).default
    zip = await JSZip.loadAsync(data)
  } catch {
    return ERRORS.zip()
  }

  const candidates = pickExportCsvs(Object.keys(zip.files))
  if (candidates.length === 0) return ERRORS.zipNoCsv()

  let firstFailure: ReadOutcome | null = null
  const skipped: string[] = []
  const parts: (ExportPart & { path: string })[] = []
  for (const path of candidates) {
    const entry = zip.file(path) as unknown as ZipEntryLike | null
    if (!entry) continue
    const declared = entry._data?.uncompressedSize
    if (typeof declared === 'number' && declared > MAX_FILE_MB * 1024 * 1024) {
      firstFailure ??= ERRORS.tooLarge(MAX_FILE_MB)
      continue
    }
    let text: string
    try {
      text = await entry.async('string')
    } catch {
      firstFailure ??= ERRORS.zip()
      continue
    }
    if (text.length > MAX_FILE_MB * 1024 * 1024) {
      firstFailure ??= ERRORS.tooLarge(MAX_FILE_MB)
      continue
    }
    const outcome = parseLetterboxdCsv(text)
    if (outcome.ok) {
      parts.push({ name: baseName(path), path, data: outcome.data })
      continue
    }
    // An empty diary (only the header row) is common: the other files still count.
    skipped.push(baseName(path))
    firstFailure ??= outcome
  }

  if (parts.length === 1) {
    const [only] = parts
    return { ok: true, data: only.data, picked: { name: only.name, path: only.path, zipName, skipped } }
  }
  if (parts.length > 1) return { ok: true, data: mergeExports(parts), merged: { source: zipName } }
  return firstFailure ?? ERRORS.zipNoCsv()
}

async function readZipFile(file: FileLike): Promise<ReadOutcome> {
  if (file.size === 0) return ERRORS.empty()
  if (file.size > MAX_ZIP_MB * 1024 * 1024) return ERRORS.tooLarge(MAX_ZIP_MB)
  if (!file.arrayBuffer) return ERRORS.zip()
  let data: ArrayBuffer
  try {
    data = await file.arrayBuffer()
  } catch {
    return ERRORS.zip()
  }
  return readExportZip(data, file.name)
}

/**
 * Checks the file, reads it locally and parses it. Takes a CSV from the export, or the whole export
 * ZIP, from which it picks diary.csv, then ratings.csv, then watched.csv. Nothing is uploaded anywhere.
 */
export async function readExportFile(file: FileLike): Promise<ReadOutcome> {
  const ext = extensionOf(file.name)
  if (isZipFile(file)) return readZipFile(file)
  if (ext !== 'csv' && ext !== 'txt' && !(ext === '' && CSV_TYPES.has(file.type))) {
    return ERRORS.notCsv()
  }
  if (file.size === 0) return ERRORS.empty()
  if (file.size > MAX_FILE_MB * 1024 * 1024) return ERRORS.tooLarge(MAX_FILE_MB)

  let text: string
  try {
    text = await file.text()
  } catch {
    return ERRORS.notCsv()
  }
  // A ZIP that was renamed to .csv (some phones do this): open it as the export.
  if (sniffBinary(text) === 'zip' && file.arrayBuffer) return readZipFile(file)
  return parseLetterboxdCsv(text)
}

/** Export CSVs among dropped files (diary.csv, ratings.csv, watched.csv), at most one of each. */
export function exportCsvsAmong<T extends Pick<FileLike, 'name'>>(files: T[]): T[] {
  const picks: T[] = []
  for (const wanted of ZIP_PREFERENCE) {
    const match = files.find((f) => f.name.toLowerCase() === wanted)
    if (match) picks.push(match)
  }
  return picks
}

/**
 * Reads several CSVs dropped together. When two or more are diary.csv, ratings.csv or watched.csv,
 * they are merged like a whole export ZIP. Files that can't be read are left out; if none can, the
 * first error is returned.
 */
export async function readExportCsvs(files: FileLike[]): Promise<ReadOutcome> {
  const csvs = exportCsvsAmong(files)
  if (csvs.length < 2) return readExportFile(chooseDroppedFile(files))
  const parts: ExportPart[] = []
  let firstFailure: ReadOutcome | null = null
  for (const file of csvs) {
    const outcome = await readExportFile(file)
    if (outcome.ok && !outcome.merged && outcome.data.kind !== 'archive') parts.push({ name: file.name.toLowerCase(), data: outcome.data })
    else if (!outcome.ok) firstFailure ??= outcome
  }
  if (parts.length === 1) return { ok: true, data: parts[0].data }
  if (parts.length > 1) return { ok: true, data: mergeExports(parts), merged: { source: null } }
  return firstFailure ?? ERRORS.notCsv()
}

/** When several files are dropped at once, the one to use: the best export CSV, else a ZIP, else the first. */
export function chooseDroppedFile<T extends Pick<FileLike, 'name' | 'type'>>(files: T[]): T {
  for (const wanted of ZIP_PREFERENCE) {
    const match = files.find((f) => f.name.toLowerCase() === wanted)
    if (match) return match
  }
  return files.find((f) => extensionOf(f.name) === 'csv') ?? files.find((f) => isZipFile(f)) ?? files[0]
}

/** What the app tells you about files it merged. */
export function mergedNotice(outcome: ReadOutcome): string | null {
  if (!outcome.ok || !outcome.merged || !outcome.data.merge) return null
  return mergeNotice(outcome.data.merge, outcome.merged.source)
}

/** What the app tells you about a CSV it took out of a ZIP. */
export function zipNotice(picked: ZipPick): string {
  const skipped = picked.skipped.length > 0 ? ` ${picked.skipped.join(' and ')} had no films in it, so this one is used.` : ''
  return `Opened ${picked.name} from ${picked.zipName}.${skipped}`
}
