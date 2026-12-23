import { describe, expect, it } from 'vitest'
import { readExportFile, type FileLike } from '../readExportFile'

function fakeFile(name: string, content: string, type = ''): FileLike {
  return { name, type, size: content.length, text: async () => content }
}

async function code(file: FileLike) {
  const result = await readExportFile(file)
  return result.ok ? 'ok' : result.error.code
}

describe('readExportFile', () => {
  const csv = 'Date,Name,Year,Letterboxd URI\n2025-01-04,Past Lives,2023,a\n'

  it('accepts a .csv file', async () => {
    expect(await code(fakeFile('watched.csv', csv, 'text/csv'))).toBe('ok')
  })

  it('accepts upper-case extensions and files with no type', async () => {
    expect(await code(fakeFile('WATCHED.CSV', csv))).toBe('ok')
  })

  it('rejects other file types before reading them', async () => {
    expect(await code(fakeFile('poster.png', csv, 'image/png'))).toBe('not-csv')
    expect(await code(fakeFile('notes.pdf', csv, 'application/pdf'))).toBe('not-csv')
    expect(await code(fakeFile('export.xlsx', csv))).toBe('not-csv')
  })

  it('points out the whole export ZIP', async () => {
    expect(await code(fakeFile('letterboxd-export.zip', 'PK'))).toBe('zip')
  })

  it('rejects empty and oversized files', async () => {
    expect(await code(fakeFile('watched.csv', ''))).toBe('empty')
    expect(await code({ ...fakeFile('watched.csv', csv), size: 21 * 1024 * 1024 })).toBe('too-large')
  })

  it('rejects a renamed binary file', async () => {
    expect(await code(fakeFile('watched.csv', 'PK\u0003\u0004rest'))).toBe('zip')
  })

  it('handles a read failure', async () => {
    const broken: FileLike = { name: 'a.csv', type: 'text/csv', size: 10, text: () => Promise.reject(new Error('nope')) }
    expect(await code(broken)).toBe('not-csv')
  })
})
