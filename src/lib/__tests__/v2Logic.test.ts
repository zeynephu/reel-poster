import { describe, expect, it } from 'vitest'
import { computeStats } from '../computeStats'
import { exportFileName } from '../exportPoster'
import { buildHeatmap, heatLevels, heatmapYear } from '../heatmap'
import { mergeExports, mergeNotice } from '../mergeExports'
import { parseLetterboxdCsv } from '../parseLetterboxd'
import { computePersona, personaCandidates } from '../persona'
import {
  barcodeBars,
  filmLimit,
  FORMATS,
  initialPosterSettings,
  posterReducer,
  posterStats,
  ratingDots,
  serialNumber,
  settingsWithDesign,
  titleFontSize,
} from '../poster'
import { readExportCsvs, type FileLike } from '../readExportFile'
import type { ParsedExport } from '../types'
import { availableYears, filterByYear, undatedCount, validYear, yearLabel } from '../yearFilter'

function parse(csv: string): ParsedExport {
  const r = parseLetterboxdCsv(csv)
  if (!r.ok) throw new Error(r.error.message)
  return r.data
}

const DIARY = parse(
  'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' +
    '2025-01-04,Past Lives,2023,a,4.5,,,2025-01-03\n' +
    '2025-02-01,Aftersun,2022,b,,,,2025-01-31\n' +
    '2025-03-01,Past Lives,2023,c,5,Yes,,2025-03-01\n' +
    '2024-12-30,Aftersun,2022,d,,,,2024-12-29\n',
)
const RATINGS = parse(
  'Date,Name,Year,Letterboxd URI,Rating\n' +
    '2025-02-01,Aftersun,2022,e,4\n' +
    '2023-05-05,Stalker,1979,f,5\n' +
    // Same title, different year: a different film.
    '2023-06-06,Solaris,1972,g,4.5\n',
)
const WATCHED = parse(
  'Date,Name,Year,Letterboxd URI\n' +
    '2025-01-04,Past Lives,2023,h\n' +
    '2023-05-05,Stalker,1979,i\n' +
    '2022-01-01,Solaris,2002,j\n' +
    '2021-07-07,Cats,2019,k\n',
)

describe('mergeExports', () => {
  const merged = mergeExports([
    { name: 'watched.csv', data: WATCHED },
    { name: 'diary.csv', data: DIARY },
    { name: 'ratings.csv', data: RATINGS },
  ])

  it('keeps every diary row and adds films only found in ratings.csv and watched.csv, once each', () => {
    expect(merged.kind).toBe('archive')
    expect(merged.entries.map((e) => `${e.name} ${e.year}`)).toEqual([
      'Past Lives 2023',
      'Aftersun 2022',
      'Past Lives 2023',
      'Aftersun 2022',
      'Stalker 1979',
      'Solaris 1972',
      'Solaris 2002',
      'Cats 2019',
    ])
    expect(merged.entries.map((e) => e.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(merged.merge).toEqual({ files: ['diary.csv', 'ratings.csv', 'watched.csv'], diaryEntries: 4, addedFromRatings: 2, addedFromWatched: 2, ratingsFilled: 1 })
  })

  it('gives a diary film that was never rated there its rating from ratings.csv, on the latest viewing', () => {
    const aftersun = merged.entries.filter((e) => e.name === 'Aftersun')
    expect(aftersun.map((e) => [e.watchedDate?.iso, e.rating])).toEqual([
      ['2025-01-31', 4],
      ['2024-12-29', null],
    ])
    // The inputs are not changed.
    expect(DIARY.entries[1].rating).toBeNull()
  })

  it('feeds the stats: unique films across all three files, rewatches from the diary', () => {
    const stats = computeStats(merged)
    expect(stats.uniqueFilms).toBe(6)
    expect(stats.rewatchCount).toBe(1)
    expect(stats.rating?.ratedCount).toBe(5)
    expect(stats.activity?.source).toBe('mixed')
    expect(stats.highlights.films[0]).toMatchObject({ name: 'Past Lives', rating: 5 })
  })

  it('returns a single part unchanged and refuses nothing', () => {
    expect(mergeExports([{ name: 'diary.csv', data: DIARY }])).toBe(DIARY)
    expect(() => mergeExports([])).toThrow()
  })

  it('explains what it did', () => {
    expect(mergeNotice(merged.merge!, 'export.zip')).toBe(
      'Combined diary.csv, ratings.csv and watched.csv from export.zip, matched by title and year. 4 films weren’t in your diary (2 only in ratings.csv and 2 only in watched.csv), so they were added.',
    )
    expect(mergeNotice({ files: ['diary.csv', 'watched.csv'], diaryEntries: 3, addedFromRatings: 0, addedFromWatched: 0, ratingsFilled: 0 }, null)).toBe(
      'Combined diary.csv and watched.csv, matched by title and year. Every film was already in your diary.',
    )
  })
})

describe('dropping several export CSVs at once', () => {
  const file = (name: string, text: string): FileLike => ({ name, type: 'text/csv', size: text.length, text: async () => text })

  it('merges diary.csv and ratings.csv like a ZIP', async () => {
    const out = await readExportCsvs([
      file('ratings.csv', 'Date,Name,Year,Letterboxd URI,Rating\n2023-05-05,Stalker,1979,f,5\n'),
      file('diary.csv', 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2025-01-04,Past Lives,2023,a,4.5,,,2025-01-03\n'),
      file('notes.txt', 'hello'),
    ])
    expect(out.ok && out.data.kind).toBe('archive')
    expect(out.merged).toEqual({ source: null })
  })

  it('uses the one good file when the other is empty', async () => {
    const out = await readExportCsvs([file('diary.csv', ''), file('watched.csv', 'Name,Year\nStalker,1979\n')])
    expect(out.ok && out.data.kind).toBe('watched')
    expect(out.merged).toBeUndefined()
  })
})

describe('Year Filter', () => {
  const merged = mergeExports([
    { name: 'diary.csv', data: DIARY },
    { name: 'watched.csv', data: parse('Name,Year\nUndated Film,1999\n') },
  ])

  it('lists the years with dates, newest first, and filters rows by watch year', () => {
    expect(availableYears(merged)).toEqual([2025, 2024])
    expect(filterByYear(merged, 2024).entries.map((e) => e.name)).toEqual(['Aftersun'])
    expect(filterByYear(merged, 'all')).toBe(merged)
    expect(undatedCount(merged)).toBe(1)
    expect(validYear(2019, [2025, 2024])).toBe('all')
    expect(validYear(2024, [2025, 2024])).toBe(2024)
    expect(yearLabel('all')).toBe('All Time')
  })

  it('updates the stats for one year', () => {
    const stats = computeStats(filterByYear(merged, 2025))
    expect(stats.uniqueFilms).toBe(2)
    expect(stats.totalEntries).toBe(3)
    expect(stats.activity?.byYear).toEqual([{ year: 2025, count: 3 }])
    // Within one year the band shows the busiest month instead of the busiest year.
    expect(posterStats(stats, false).map((s) => s.id)).toEqual(['films', 'decade', 'month'])
    expect(posterStats(stats, false)[2]).toMatchObject({ value: 'Jan', label: 'Busiest month' })
  })

  it('moves a suggested subtitle with the year but keeps a typed one', () => {
    const base = initialPosterSettings(computeStats(merged))
    expect(base.year).toBe('all')
    expect(base.subtitle).toBe('2024 – 2025')
    let s = posterReducer(base, { type: 'set-year', year: 2025, allTimeSubtitle: '2024 – 2025' })
    expect(s).toMatchObject({ year: 2025, subtitle: '2025' })
    s = posterReducer(s, { type: 'set-year', year: 'all', allTimeSubtitle: '2024 – 2025' })
    expect(s.subtitle).toBe('2024 – 2025')
    s = posterReducer(s, { type: 'set-subtitle', subtitle: '@zeynep' })
    s = posterReducer(s, { type: 'set-year', year: 2024, allTimeSubtitle: '2024 – 2025' })
    expect(s).toMatchObject({ year: 2024, subtitle: '@zeynep' })
    expect(posterReducer(s, { type: 'set-year', year: 20.5, allTimeSubtitle: '' })).toBe(s)
  })
})

describe('Cinephile Persona', () => {
  const rows = (lines: string[]) => computeStats(parse('Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' + lines.join('\n') + '\n'))
  const row = (i: number, year: number, rating: number | '', rewatch = false, date = '2025-01-01') => `${date},Film ${i},${year},u${i},${rating},${rewatch ? 'Yes' : ''},,${date}`

  it('calls a low average a Tough Critic and a high one a Generous Cinephile', () => {
    expect(computePersona(rows([1, 2, 3, 4, 5, 6].map((i) => row(i, 2000 + i, 2)))).id).toBe('tough-critic')
    expect(computePersona(rows([1, 2, 3, 4, 5, 6].map((i) => row(i, 2000 + i, 4.5)))).id).toBe('generous-cinephile')
  })

  it('spots the Golden Era Explorer, the Modernist and the Decade Hopper', () => {
    expect(computePersona(rows([1, 2, 3, 4, 5, 6].map((i) => row(i, 1940 + i, 3.5)))).id).toBe('golden-era-explorer')
    expect(computePersona(rows([1, 2, 3, 4, 5, 6].map((i) => row(i, 2020 + (i % 4), 3.5)))).id).toBe('modernist')
    const decades = computePersona(rows([1938, 1952, 1965, 1971, 1985, 1999, 2004, 2016, 2020, 2021, 2022, 2023].map((y, i) => row(i, y, 3.5))))
    expect(decades.id).toBe('decade-hopper')
    expect(decades.reason).toBe('Films from 9 different decades')
  })

  it('spots the Comfort Rewatcher and the Marathon Viewer', () => {
    expect(computePersona(rows([1, 2, 3, 4, 5, 6].map((i) => row(i % 3, 2010, 3.5, i > 3)))).id).toBe('comfort-rewatcher')
    const many = Array.from({ length: 200 }, (_, i) => row(i, 1975 + (i % 40), '', false, `2025-${String((i % 12) + 1).padStart(2, '0')}-10`))
    expect(computePersona(rows(many))).toMatchObject({ id: 'marathon-viewer', reason: '200 films in 2025' })
  })

  it('falls back to Curious Cinephile when nothing stands out or there is little data', () => {
    expect(computePersona(rows([row(1, 2005, 3.5), row(2, 1995, 3.5), row(3, 2015, 3)]))).toMatchObject({ id: 'curious-cinephile', reason: '' })
    expect(personaCandidates(computeStats(parse('Name\nOnly a title\n')))).toEqual([])
  })
})

describe('heatmap', () => {
  const entries = parse(
    'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' +
      ['2024-01-01', '2024-01-02', '2024-01-03', '2024-01-03', '2024-02-29', '2024-12-31', '2023-06-01'].map((d, i) => `${d},F${i},2000,u,,,,${d}`).join('\n'),
  ).entries

  it('lays out every day of a leap year, Monday first, with month labels', () => {
    const map = buildHeatmap(entries, 2024)
    const days = map.weeks.flat().filter(Boolean)
    expect(days).toHaveLength(366)
    // 1 January 2024 was a Monday, so the first week starts on it.
    expect(map.weeks[0][0]).toMatchObject({ iso: '2024-01-01', weekday: 0 })
    expect(map.weeks.every((w) => w.length === 7)).toBe(true)
    expect(map.months.map((m) => m.label)).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
    expect(map.months[0].week).toBe(0)
  })

  it('counts films, active days, the busiest day and the longest streak', () => {
    const map = buildHeatmap(entries, 2024)
    expect(map).toMatchObject({ total: 6, activeDays: 5, longestStreak: 3, busiestDay: { iso: '2024-01-03', count: 2 } })
    const jan3 = map.weeks.flat().find((d) => d?.iso === '2024-01-03')
    expect(jan3?.level).toBe(2)
  })

  it('pads a year that starts mid-week and picks the latest year under All Time', () => {
    const map = buildHeatmap(entries, 2023)
    expect(map.weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]) // 1 Jan 2023 was a Sunday
    expect(map.total).toBe(1)
    expect(heatmapYear(entries, 'all')).toBe(2024)
    expect(heatmapYear(entries, 2023)).toBe(2023)
    expect(heatmapYear([], 'all')).toBeNull()
  })

  it('scales the colour levels to the busiest day', () => {
    expect(heatLevels(3)).toEqual([1, 2, 3, 4])
    expect(heatLevels(12)).toEqual([1, 3, 6, 9])
  })
})

describe('templates', () => {
  it('draws a stable barcode that fits its width and starts and ends with a bar', () => {
    const a = barcodeBars('My Film Archive|66|all')
    expect(barcodeBars('My Film Archive|66|all')).toEqual(a)
    expect(barcodeBars('My Film Archive|66|2025')).not.toEqual(a)
    expect(a[0].x).toBe(0)
    expect(a[a.length - 1]).toEqual({ x: 119, w: 1 })
    expect(a.every((b) => b.x >= 0 && b.w >= 1 && b.x + b.w <= 120)).toBe(true)
    for (let i = 1; i < a.length; i++) expect(a[i].x).toBeGreaterThan(a[i - 1].x + a[i - 1].w - 1)
  })

  it('formats ticket numbers and rating dots', () => {
    expect(serialNumber(66)).toBe('000066')
    expect(serialNumber(12345678)).toBe('999999')
    expect(ratingDots(3.5)).toBe('●●●◐○')
    expect(ratingDots(null)).toBe('○○○○○')
  })

  it('fits more films on a receipt than on a ticket, and fewer when the decade chart is on', () => {
    const both = { rating: true, decades: true, films: true }
    const listOnly = { rating: true, decades: false, films: true }
    for (const format of ['9:16', '4:5'] as const) {
      expect(filmLimit(format, both, 'receipt')).toBeGreaterThan(filmLimit(format, both, 'classic'))
      expect(filmLimit(format, listOnly, 'ticket')).toBeGreaterThan(filmLimit(format, both, 'ticket'))
      expect(filmLimit(format, listOnly, 'receipt')).toBeLessThanOrEqual(20)
    }
  })

  it('sets smaller title type when the persona stamp shares the title block', () => {
    for (const format of ['9:16', '4:5'] as const) {
      for (const title of ['Mine', 'My Film Archive', 'x'.repeat(48)]) {
        expect(titleFontSize(title, format, 'stamp')).toBeLessThanOrEqual(titleFontSize(title, format, 'classic'))
      }
    }
    expect(titleFontSize('My Film Archive', '9:16', 'receipt')).toBeLessThan(titleFontSize('My Film Archive', '9:16', 'ticket'))
  })

  it('names exports by year and template', () => {
    expect(exportFileName('My Film Archive', FORMATS['9:16'], 1, ['2025', 'ticket'])).toBe('my-film-archive-2025-ticket-story-1080x1920.png')
    expect(exportFileName('My Film Archive', FORMATS['4:5'], 2, ['', ''])).toBe('my-film-archive-feed-2160x2700.png')
  })

  it('carries the persona switch over with the design', () => {
    const stats = computeStats(DIARY)
    expect(settingsWithDesign(stats, { format: '9:16', themeId: 'receipt', accentId: 'mint', watermark: true, persona: false })).toMatchObject({
      themeId: 'receipt',
      accentId: 'mint',
      persona: false,
      year: 'all',
    })
    expect(settingsWithDesign(stats, { format: '9:16', themeId: 'ticket', accentId: 'nope', watermark: true }).accentId).toBe('box-office-red')
  })
})
