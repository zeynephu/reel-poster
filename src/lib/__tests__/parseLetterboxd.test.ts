import { describe, expect, it } from 'vitest'
import { parseLetterboxdCsv, parseRating, parseSimpleDate, parseYear } from '../parseLetterboxd'
import type { ParsedExport } from '../types'

const WATCHED = `Date,Name,Year,Letterboxd URI
2025-01-04,Past Lives,2023,https://boxd.it/aaaa
2025-02-10,Aftersun,2022,https://boxd.it/bbbb
2025-02-11,Parasite,2019,https://boxd.it/cccc
`

const RATINGS = `Date,Name,Year,Letterboxd URI,Rating
2025-01-04,Past Lives,2023,https://boxd.it/aaaa,5
2025-02-10,Aftersun,2022,https://boxd.it/bbbb,4.5
2025-02-11,Parasite,2019,https://boxd.it/cccc,4
`

const DIARY = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2025-01-05,Past Lives,2023,https://boxd.it/d1,5,,cried,2025-01-04
2025-03-01,Past Lives,2023,https://boxd.it/d2,4.5,Yes,"rewatch, cinema",2025-02-28
2025-02-10,Aftersun,2022,https://boxd.it/d3,,,,2025-02-09
`

function ok(text: string): ParsedExport {
  const result = parseLetterboxdCsv(text)
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}`)
  return result.data
}

function errCode(text: string): string {
  const result = parseLetterboxdCsv(text)
  if (result.ok) throw new Error('Expected an error')
  return result.error.code
}

describe('file shapes', () => {
  it('reads watched.csv with no rating column', () => {
    const data = ok(WATCHED)
    expect(data.kind).toBe('watched')
    expect(data.columns.rating).toBe(false)
    expect(data.entries).toHaveLength(3)
    expect(data.entries[0]).toMatchObject({ name: 'Past Lives', year: 2023, rating: null, uri: 'https://boxd.it/aaaa' })
    expect(data.entries[0].date?.iso).toBe('2025-01-04')
    expect(data.skippedRows).toBe(0)
  })

  it('reads ratings.csv', () => {
    const data = ok(RATINGS)
    expect(data.kind).toBe('ratings')
    expect(data.entries.map((e) => e.rating)).toEqual([5, 4.5, 4])
  })

  it('reads diary.csv with rewatch, tags and watched date', () => {
    const data = ok(DIARY)
    expect(data.kind).toBe('diary')
    expect(data.entries).toHaveLength(3)
    expect(data.entries[1]).toMatchObject({ rewatch: true, tags: ['rewatch', 'cinema'], rating: 4.5 })
    expect(data.entries[1].watchedDate?.iso).toBe('2025-02-28')
    expect(data.entries[1].date?.iso).toBe('2025-03-01')
    expect(data.entries[2].rating).toBeNull()
  })

  it('recognises reviews.csv', () => {
    const data = ok(`Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date
2025-01-05,Past Lives,2023,https://boxd.it/r1,5,,"So good, so sad.",,2025-01-04
`)
    expect(data.kind).toBe('reviews')
    expect(data.entries[0].watchedDate?.iso).toBe('2025-01-04')
  })
})

describe('header handling', () => {
  it('matches headers regardless of case, spacing and order', () => {
    const data = ok(` year , NAME ,  rating,date ,letterboxd   uri
2023,Past Lives,5,2025-01-04,https://boxd.it/a
`)
    expect(data.entries[0]).toMatchObject({ name: 'Past Lives', year: 2023, rating: 5, uri: 'https://boxd.it/a' })
    expect(data.entries[0].date?.iso).toBe('2025-01-04')
  })

  it('strips a byte order mark before the first header', () => {
    const data = ok(`\uFEFF${WATCHED}`)
    expect(data.columns.date).toBe(true)
    expect(data.entries[0].date?.iso).toBe('2025-01-04')
  })

  it('works with only a Name column', () => {
    const data = ok('Name\nPast Lives\nAftersun\n')
    expect(data.kind).toBe('watched')
    expect(data.entries.map((e) => e.name)).toEqual(['Past Lives', 'Aftersun'])
    expect(data.entries[0]).toMatchObject({ year: null, date: null, rating: null })
  })

  it('accepts semicolon-separated files re-saved by spreadsheet apps', () => {
    const data = ok('Date;Name;Year;Letterboxd URI;Rating\n2025-01-04;Past Lives;2023;https://boxd.it/a;4,5\n')
    expect(data.entries[0]).toMatchObject({ name: 'Past Lives', rating: 4.5 })
  })

  it('handles Windows line endings', () => {
    const data = ok(RATINGS.replace(/\n/g, '\r\n'))
    expect(data.entries).toHaveLength(3)
    expect(data.entries[2].rating).toBe(4)
  })
})

describe('quoting', () => {
  it('keeps commas and quotes inside quoted titles', () => {
    const data = ok(`Date,Name,Year,Letterboxd URI,Rating
2025-01-04,"Crouching Tiger, Hidden Dragon",2000,https://boxd.it/a,4
2025-01-05,"The ""Best"" Film, Part 2",2001,https://boxd.it/b,3.5
2025-01-06,"Line
Break",2002,https://boxd.it/c,3
`)
    expect(data.entries.map((e) => e.name)).toEqual(['Crouching Tiger, Hidden Dragon', 'The "Best" Film, Part 2', 'Line\nBreak'])
    expect(data.entries.map((e) => e.year)).toEqual([2000, 2001, 2002])
    expect(data.skippedRows).toBe(0)
  })
})

describe('blank and malformed rows', () => {
  it('skips blank lines and separator-only rows without counting them', () => {
    const data = ok(`Date,Name,Year,Letterboxd URI

2025-01-04,Past Lives,2023,https://boxd.it/a
,,,
   
2025-01-05,Aftersun,2022,https://boxd.it/b
`)
    expect(data.entries).toHaveLength(2)
    expect(data.skippedRows).toBe(0)
    expect(data.totalRows).toBe(2)
  })

  it('skips rows with no title and rows misaligned by an unquoted comma', () => {
    const data = ok(`Date,Name,Year,Letterboxd URI,Rating
2025-01-04,,2023,https://boxd.it/a,5
2025-01-05,Crouching Tiger, Hidden Dragon,2000,https://boxd.it/b,4
2025-01-06,Aftersun,2022,https://boxd.it/c,4.5
`)
    expect(data.entries.map((e) => e.name)).toEqual(['Aftersun'])
    expect(data.skippedRows).toBe(2)
  })

  it('keeps short rows and treats missing cells as blank', () => {
    const data = ok(`Date,Name,Year,Letterboxd URI,Rating
2025-01-04,Past Lives
`)
    expect(data.entries[0]).toMatchObject({ name: 'Past Lives', year: null, rating: null, uri: null })
  })

  it('turns bad values into null instead of NaN', () => {
    const data = ok(`Date,Name,Year,Letterboxd URI,Rating
not a date,Film A,abcd,,five
2025-02-30,Film B,99,,7
2025-13-01,Film C,20234,,-1
,Film D,,,0
`)
    for (const entry of data.entries) {
      expect(entry.year).toBeNull()
      expect(entry.rating).toBeNull()
      expect(entry.date).toBeNull()
    }
    expect(JSON.stringify(data)).not.toContain('NaN')
  })

  it('fails gently when every row is unusable', () => {
    expect(errCode('Date,Name,Year\n2025-01-01,,2020\n')).toBe('no-rows')
    expect(errCode('Date,Name,Year,Letterboxd URI\n')).toBe('no-rows')
  })
})

describe('files that are not Letterboxd CSVs', () => {
  it('rejects empty input', () => {
    expect(errCode('')).toBe('empty')
    expect(errCode('  \n\n ')).toBe('empty')
    expect(errCode('\uFEFF')).toBe('empty')
  })

  it('rejects a CSV without a Name column', () => {
    expect(errCode('id,email\n1,a@example.com\n')).toBe('missing-name')
    expect(errCode('hello world\nthis is just text\n')).toBe('missing-name')
  })

  it('rejects JSON and HTML', () => {
    expect(errCode('{"films": []}')).toBe('not-csv')
    expect(errCode('<!doctype html><html></html>')).toBe('not-csv')
  })

  it('rejects binary data and spots ZIP archives', () => {
    expect(errCode('PK\u0003\u0004\u0014\u0000\u0000\u0000binary')).toBe('zip')
    expect(errCode('\u0089PNG\r\n\u001a\n\u0000\u0000\u0000\rIHDR')).toBe('binary')
    expect(errCode('\uFFFD\uFFFD\uFFFDJFIF\uFFFD\uFFFD\u0001\u0002')).toBe('binary')
  })

  it('every error has a friendly title and message', () => {
    const result = parseLetterboxdCsv('id,email\n1,2\n')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.title.length).toBeGreaterThan(0)
      expect(result.error.message).toMatch(/watched\.csv/)
    }
  })
})

describe('value parsers', () => {
  it('parses dates without time zone drift', () => {
    expect(parseSimpleDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29, iso: '2024-02-29' })
    expect(parseSimpleDate('2023-02-29')).toBeNull()
    expect(parseSimpleDate('2025/1/5')?.iso).toBe('2025-01-05')
    expect(parseSimpleDate('2025-01-05T10:00:00Z')?.iso).toBe('2025-01-05')
    expect(parseSimpleDate('05/01/2025')).toBeNull()
    expect(parseSimpleDate(undefined)).toBeNull()
  })

  it('parses years in a sane range', () => {
    expect(parseYear(' 1999 ')).toBe(1999)
    expect(parseYear('1800')).toBeNull()
    expect(parseYear('')).toBeNull()
  })

  it('parses ratings as half stars from 0.5 to 5', () => {
    expect(parseRating('0.5')).toBe(0.5)
    expect(parseRating('3,5')).toBe(3.5)
    expect(parseRating('4.4')).toBe(4.5)
    expect(parseRating('0')).toBeNull()
    expect(parseRating('5.5')).toBeNull()
    expect(parseRating('NaN')).toBeNull()
    expect(parseRating('Infinity')).toBeNull()
  })
})
