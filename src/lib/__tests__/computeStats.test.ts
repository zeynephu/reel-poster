import { describe, expect, it } from 'vitest'
import { computeStats } from '../computeStats'
import { parseLetterboxdCsv } from '../parseLetterboxd'
import { getSampleCsv } from '../sampleData'
import type { ParsedExport } from '../types'

function parse(text: string): ParsedExport {
  const result = parseLetterboxdCsv(text)
  if (!result.ok) throw new Error(result.error.code)
  return result.data
}

function noNaN(value: unknown) {
  expect(JSON.stringify(value)).not.toMatch(/NaN|Infinity/)
}

describe('watched.csv (no ratings)', () => {
  const stats = computeStats(
    parse(`Date,Name,Year,Letterboxd URI
2024-12-30,Vertigo,1958,a
2025-01-04,Past Lives,2023,b
2025-01-20,Aftersun,2022,c
2025-03-02,Parasite,2019,d
`),
  )

  it('hides rating stats', () => {
    expect(stats.rating).toBeNull()
  })

  it('shows the most recent films instead of top rated', () => {
    expect(stats.highlights.mode).toBe('recent')
    expect(stats.highlights.films.map((f) => f.name)).toEqual(['Parasite', 'Aftersun', 'Past Lives', 'Vertigo'])
  })

  it('counts films and activity from Date', () => {
    expect(stats.totalEntries).toBe(4)
    expect(stats.uniqueFilms).toBe(4)
    expect(stats.rewatchCount).toBeNull()
    expect(stats.activity?.source).toBe('date')
    expect(stats.activity?.mostActiveYear).toEqual({ year: 2025, count: 3 })
    expect(stats.activity?.mostActiveMonth).toMatchObject({ year: 2025, month: 1, count: 2, label: 'January 2025' })
  })

  it('groups release years into decades with no gaps', () => {
    expect(stats.releases?.decades.map((d) => d.label)).toEqual(['1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'])
    expect(stats.releases?.decades.find((d) => d.label === '1970s')?.count).toBe(0)
    expect(stats.releases?.topDecade).toMatchObject({ label: '2020s', count: 2 })
    expect(stats.releases?.oldest).toEqual({ name: 'Vertigo', year: 1958 })
    expect(stats.releases?.newest).toEqual({ name: 'Past Lives', year: 2023 })
  })

  it('never produces NaN', () => noNaN(stats))
})

describe('ratings.csv', () => {
  const stats = computeStats(
    parse(`Date,Name,Year,Letterboxd URI,Rating
2025-01-04,Past Lives,2023,a,5
2025-01-05,Barbie,2023,b,3
2025-01-06,Aftersun,2022,c,5
2025-01-07,Unrated Film,2020,d,
`),
  )

  it('averages only rated rows', () => {
    expect(stats.rating?.ratedCount).toBe(3)
    expect(stats.rating?.average).toBeCloseTo(13 / 3)
    expect(stats.rating?.distribution).toHaveLength(10)
    expect(stats.rating?.distribution.find((d) => d.rating === 5)?.count).toBe(2)
  })

  it('lists top rated films, newest first on ties', () => {
    expect(stats.highlights.mode).toBe('top-rated')
    expect(stats.highlights.films.map((f) => f.name)).toEqual(['Aftersun', 'Past Lives', 'Barbie'])
  })
})

describe('a Rating column with no ratings in it', () => {
  it('falls back as if there were no rating column', () => {
    const stats = computeStats(parse('Date,Name,Year,Letterboxd URI,Rating\n2025-01-04,Past Lives,2023,a,\n'))
    expect(stats.rating).toBeNull()
    expect(stats.highlights.mode).toBe('recent')
    noNaN(stats)
  })
})

describe('diary.csv', () => {
  const stats = computeStats(
    parse(`Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2025-03-01,Past Lives,2023,a,4,,,2025-02-27
2025-04-10,Past Lives,2023,b,5,Yes,,2025-04-09
2025-04-11,Aftersun,2022,c,4.5,,,2025-04-10
2025-05-01,Barbie,2023,d,,,,
`),
  )

  it('counts viewings, unique films and rewatches', () => {
    expect(stats.totalEntries).toBe(4)
    expect(stats.uniqueFilms).toBe(3)
    expect(stats.rewatchCount).toBe(1)
  })

  it('uses the latest rating of a rewatched film', () => {
    expect(stats.highlights.films[0]).toMatchObject({ name: 'Past Lives', rating: 5 })
    expect(stats.highlights.films.filter((f) => f.name === 'Past Lives')).toHaveLength(1)
  })

  it('prefers Watched Date for activity and falls back to Date when it is blank', () => {
    expect(stats.activity?.source).toBe('watched-date')
    expect(stats.activity?.mostActiveMonth).toMatchObject({ month: 4, count: 2 })
    // Barbie has no Watched Date, so its Date (May) is used.
    expect(stats.activity?.byMonthOfYear[4].count).toBe(1)
    expect(stats.activity?.byMonthOfYear[1].count).toBe(1)
  })

  it('counts decades by unique film, not by viewing', () => {
    expect(stats.releases?.decades).toEqual([{ decade: 2020, label: '2020s', count: 3 }])
  })
})

describe('missing data', () => {
  it('copes with only a Name column', () => {
    const stats = computeStats(parse('Name\nB Film\nA Film\nB Film\n'))
    expect(stats.uniqueFilms).toBe(2)
    expect(stats.activity).toBeNull()
    expect(stats.releases).toBeNull()
    expect(stats.rating).toBeNull()
    expect(stats.highlights.mode).toBe('file-order')
    expect(stats.highlights.films.map((f) => f.name)).toEqual(['B Film', 'A Film'])
    noNaN(stats)
  })

  it('counts films with no year as unknown', () => {
    const stats = computeStats(parse('Name,Year\nA,2001\nB,\nC,oops\n'))
    expect(stats.releases?.unknownCount).toBe(2)
    expect(stats.releases?.datedCount).toBe(1)
  })
})

describe('sample data', () => {
  for (const shape of ['diary', 'ratings', 'watched'] as const) {
    it(`${shape} sample parses cleanly through the real parser`, () => {
      const data = parse(getSampleCsv(shape))
      expect(data.kind).toBe(shape)
      expect(data.skippedRows).toBe(0)
      expect(data.entries.length).toBeGreaterThan(50)
      expect(data.entries.some((e) => e.name === 'Crouching Tiger, Hidden Dragon')).toBe(true)
      const stats = computeStats(data)
      expect(stats.activity).not.toBeNull()
      expect(stats.releases).not.toBeNull()
      expect(stats.rating === null).toBe(shape === 'watched')
      noNaN(stats)
    })
  }

  it('is the same on every call', () => {
    expect(getSampleCsv('diary')).toBe(getSampleCsv('diary'))
  })
})
