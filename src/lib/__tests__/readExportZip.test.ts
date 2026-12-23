import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { chooseDroppedFile, pickExportCsvs, readExportFile, zipNotice, type FileLike } from '../readExportFile'

const DIARY = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2025-01-04,Past Lives,2023,a,4.5,,,2025-01-03\n'
const EMPTY_DIARY = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n'
const RATINGS = 'Date,Name,Year,Letterboxd URI,Rating\n2025-01-04,Aftersun,2022,b,5\n2025-01-05,Kış Uykusu,2014,c,4\n'
const WATCHED = 'Date,Name,Year,Letterboxd URI\n2025-01-04,Stalker,1979,d\n'

async function zipOf(files: Record<string, string>): Promise<ArrayBuffer> {
  const zip = new JSZip()
  for (const [path, content] of Object.entries(files)) zip.file(path, content)
  return zip.generateAsync({ type: 'arraybuffer' })
}

function zipFile(name: string, data: ArrayBuffer, type = 'application/zip'): FileLike {
  return { name, type, size: data.byteLength, text: async () => new TextDecoder('latin1').decode(data), arrayBuffer: async () => data }
}

async function read(files: Record<string, string>, name = 'letterboxd-zeynep-2026-12-23-utc.zip') {
  return readExportFile(zipFile(name, await zipOf(files)))
}

describe('pickExportCsvs', () => {
  it('orders diary, ratings, watched and ignores other folders', () => {
    expect(
      pickExportCsvs(['watched.csv', 'profile.csv', 'deleted/diary.csv', 'likes/films.csv', 'ratings.csv', 'orphaned/ratings.csv', 'diary.csv', 'lists/x.csv']),
    ).toEqual(['diary.csv', 'ratings.csv', 'watched.csv'])
  })

  it('prefers the copy nearest the top and skips macOS metadata', () => {
    expect(pickExportCsvs(['__MACOSX/export/._diary.csv', 'export/deep/diary.csv', 'export/diary.csv', 'export/._watched.csv'])).toEqual(['export/diary.csv'])
  })

  it('returns nothing when no export file is inside', () => {
    expect(pickExportCsvs(['notes.txt', 'reviews.csv', 'deleted/diary.csv'])).toEqual([])
  })
})

describe('reading the whole export ZIP', () => {
  it('merges diary.csv, ratings.csv and watched.csv into one archive', async () => {
    const result = await read({ 'diary.csv': DIARY, 'ratings.csv': RATINGS, 'watched.csv': WATCHED, 'profile.csv': 'Username\nzeynep\n' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.kind).toBe('archive')
    expect(result.picked).toBeUndefined()
    expect(result.merged).toEqual({ source: 'letterboxd-zeynep-2026-12-23-utc.zip' })
    expect(result.data.entries.map((e) => e.name)).toEqual(['Past Lives', 'Aftersun', 'Kış Uykusu', 'Stalker'])
    expect(result.data.merge).toMatchObject({ files: ['diary.csv', 'ratings.csv', 'watched.csv'], diaryEntries: 1, addedFromRatings: 2, addedFromWatched: 1 })
  })

  it('merges ratings.csv and watched.csv when the diary has no films', async () => {
    const result = await read({ 'diary.csv': EMPTY_DIARY, 'ratings.csv': RATINGS, 'watched.csv': WATCHED })
    expect(result.ok && result.data.kind).toBe('archive')
    expect(result.ok && result.data.merge?.files).toEqual(['ratings.csv', 'watched.csv'])
  })

  it('uses the one file that has films, as before, when the others are empty', async () => {
    const result = await read({ 'diary.csv': EMPTY_DIARY, 'ratings.csv': RATINGS })
    expect(result.ok && result.data.kind).toBe('ratings')
    expect(result.picked).toMatchObject({ name: 'ratings.csv', skipped: ['diary.csv'] })
    expect(zipNotice(result.picked!)).toBe('Opened ratings.csv from letterboxd-zeynep-2026-12-23-utc.zip. diary.csv had no films in it, so this one is used.')
  })

  it('uses watched.csv when that is all there is, inside a folder', async () => {
    const result = await read({ 'letterboxd-export/watched.csv': WATCHED, 'letterboxd-export/deleted/diary.csv': DIARY })
    expect(result.ok && result.data.kind).toBe('watched')
    expect(result.picked?.path).toBe('letterboxd-export/watched.csv')
  })

  it('keeps non-ASCII titles intact', async () => {
    const result = await read({ 'ratings.csv': RATINGS })
    expect(result.ok && result.data.entries.map((e) => e.name)).toEqual(['Aftersun', 'Kış Uykusu'])
  })

  it('explains a ZIP with no export files', async () => {
    const result = await read({ 'photos/cat.jpg': 'x', 'reviews.csv': 'Name\nx\n' })
    expect(!result.ok && result.error.code).toBe('zip-no-csv')
  })

  it('reports the first problem when no file has films', async () => {
    const result = await read({ 'diary.csv': EMPTY_DIARY, 'watched.csv': 'nope' })
    expect(!result.ok && result.error.code).toBe('no-rows')
  })

  it('handles a damaged ZIP', async () => {
    const junk = new TextEncoder().encode('PK\u0003\u0004 this is not really a zip').buffer as ArrayBuffer
    const result = await readExportFile(zipFile('export.zip', junk))
    expect(!result.ok && result.error.code).toBe('zip')
  })

  it('opens a ZIP that was renamed to .csv', async () => {
    const data = await zipOf({ 'diary.csv': DIARY })
    const result = await readExportFile(zipFile('diary.csv', data, 'text/csv'))
    expect(result.ok && result.data.kind).toBe('diary')
  })

  it('recognises a ZIP by its type when the name has no extension', async () => {
    const result = await readExportFile(zipFile('export', await zipOf({ 'watched.csv': WATCHED }), 'application/x-zip-compressed'))
    expect(result.ok).toBe(true)
  })
})

describe('chooseDroppedFile', () => {
  const f = (name: string, type = '') => ({ name, type })
  it('takes diary.csv over other dropped files', () => {
    expect(chooseDroppedFile([f('watched.csv'), f('ratings.csv'), f('diary.csv')]).name).toBe('diary.csv')
  })
  it('takes any CSV, then a ZIP, then the first file', () => {
    expect(chooseDroppedFile([f('a.png'), f('x.csv')]).name).toBe('x.csv')
    expect(chooseDroppedFile([f('a.png'), f('export.zip')]).name).toBe('export.zip')
    expect(chooseDroppedFile([f('a.png'), f('b.pdf')]).name).toBe('a.png')
  })
})
