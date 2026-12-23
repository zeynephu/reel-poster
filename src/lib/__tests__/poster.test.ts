import { describe, expect, it } from 'vitest'
import { computeStats } from '../computeStats'
import { parseLetterboxdCsv } from '../parseLetterboxd'
import {
  contrastRatio,
  decadeLabel,
  DEFAULT_TITLE,
  defaultSubtitle,
  displayTitle,
  filmLimit,
  filmListTitle,
  filmToggleLabel,
  fitScale,
  FORMATS,
  initialPosterSettings,
  posterReducer,
  posterStats,
  readableOn,
  sectionAvailability,
  settingsWithDesign,
  starSlots,
  SUBTITLE_MAX,
  THEME_ORDER,
  THEMES,
  TITLE_MAX,
  titleFontSize,
  visibleSections,
  type PosterSettings,
} from '../poster'

function statsFrom(csv: string) {
  const r = parseLetterboxdCsv(csv)
  if (!r.ok) throw new Error(r.error.message)
  return computeStats(r.data)
}

const diary = statsFrom(
  'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' +
    '2024-03-01,Past Lives,2023,a,5,,,2024-03-01\n' +
    '2025-01-04,Paris Texas,1984,b,4.5,,,2025-01-04\n' +
    '2025-02-10,Aftersun,2022,c,4,,,2025-02-10\n',
)
const watchedOnly = statsFrom('Date,Name,Year,Letterboxd URI\n2025-01-04,Past Lives,2023,a\n2025-02-01,Aftersun,2022,b\n')
const noYears = statsFrom('Name\nPast Lives\nAftersun\n')

describe('initial settings', () => {
  it('starts on 9:16, Editorial Light, default title, watermark on and every available section on', () => {
    const s = initialPosterSettings(diary)
    expect(s).toMatchObject({ format: '9:16', themeId: 'editorial', accentId: THEMES.editorial.accents[0].id, title: DEFAULT_TITLE, watermark: true })
    expect(s.sections).toEqual({ rating: true, decades: true, films: true })
  })

  it('starts the rating badge off when the file has no ratings', () => {
    expect(initialPosterSettings(watchedOnly).sections).toEqual({ rating: false, decades: true, films: true })
    expect(initialPosterSettings(noYears).sections).toEqual({ rating: false, decades: false, films: true })
  })

  it('suggests a subtitle from the years in the file', () => {
    expect(defaultSubtitle(diary)).toBe('2024 – 2025')
    expect(defaultSubtitle(watchedOnly)).toBe('2025')
    expect(defaultSubtitle(noYears)).toBe('')
  })
})

describe('posterReducer', () => {
  const base = initialPosterSettings(diary)
  const availability = sectionAvailability(diary)

  it('switches format', () => {
    expect(posterReducer(base, { type: 'set-format', format: '4:5' }).format).toBe('4:5')
    expect(posterReducer(base, { type: 'set-format', format: '1:1' as never })).toBe(base)
  })

  it('keeps the accent position when the theme changes', () => {
    const second = posterReducer(base, { type: 'set-accent', accentId: THEMES.editorial.accents[1].id })
    const midnight = posterReducer(second, { type: 'set-theme', themeId: 'midnight' })
    expect(midnight.themeId).toBe('midnight')
    expect(midnight.accentId).toBe(THEMES.midnight.accents[1].id)
  })

  it('ignores an accent from another theme', () => {
    expect(posterReducer(base, { type: 'set-accent', accentId: THEMES.midnight.accents[0].id })).toBe(base)
  })

  it('caps title and subtitle length and keeps them on one line', () => {
    const long = 'x'.repeat(200)
    expect(posterReducer(base, { type: 'set-title', title: long }).title).toHaveLength(TITLE_MAX)
    expect(posterReducer(base, { type: 'set-subtitle', subtitle: long }).subtitle).toHaveLength(SUBTITLE_MAX)
    expect(posterReducer(base, { type: 'set-title', title: 'Two\nlines' }).title).toBe('Two lines')
  })

  it('will not switch on a section the data cannot fill', () => {
    const noRatings = initialPosterSettings(watchedOnly)
    const tried = posterReducer(noRatings, { type: 'set-section', section: 'rating', on: true, availability: sectionAvailability(watchedOnly) })
    expect(tried).toBe(noRatings)
  })

  it('toggles sections and the watermark', () => {
    const off = posterReducer(base, { type: 'set-section', section: 'decades', on: false, availability })
    expect(off.sections.decades).toBe(false)
    expect(posterReducer(off, { type: 'set-section', section: 'decades', on: true, availability }).sections.decades).toBe(true)
    expect(posterReducer(base, { type: 'set-watermark', on: false }).watermark).toBe(false)
  })
})

describe('visibleSections', () => {
  it('shows a section only when it is on and has data', () => {
    const settings: PosterSettings = { ...initialPosterSettings(diary), sections: { rating: true, decades: true, films: false } }
    expect(visibleSections(settings, sectionAvailability(watchedOnly))).toEqual({ rating: false, decades: true, films: false })
  })
})

describe('layout helpers', () => {
  it('fits the poster inside the box without upscaling', () => {
    expect(fitScale(540, 2000, 1080, 1920)).toBeCloseTo(0.5)
    expect(fitScale(2000, 960, 1080, 1920)).toBeCloseTo(0.5)
    expect(fitScale(5000, 5000, 1080, 1350)).toBe(1)
    expect(fitScale(0, 500, 1080, 1350)).toBe(0)
    expect(fitScale(Number.NaN, 500, 1080, 1350)).toBe(0)
  })

  it('formats have exact pixel sizes for 9:16 and 4:5', () => {
    expect(FORMATS['9:16'].width / FORMATS['9:16'].height).toBeCloseTo(9 / 16)
    expect(FORMATS['4:5'].width / FORMATS['4:5'].height).toBeCloseTo(4 / 5)
  })

  it('shrinks the title as it gets longer, within limits', () => {
    const sizes = [5, 15, 22, 30, 40, 48].map((n) => titleFontSize('a'.repeat(n), '9:16'))
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThanOrEqual(sizes[i - 1])
    expect(sizes[0]).toBe(176)
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(84)
    // A long title uses three lines, which must fit the 9:16 title block (420px minus the subtitle).
    expect(sizes[sizes.length - 1] * 0.95 * 3).toBeLessThan(420 - 80)
    expect(titleFontSize('', '4:5')).toBe(titleFontSize(DEFAULT_TITLE, '4:5'))
    expect(titleFontSize('a'.repeat(48), '4:5') * 0.95 * 3).toBeLessThan(330 - 66)
    expect(titleFontSize('a'.repeat(48), '4:5')).toBeGreaterThanOrEqual(68)
  })

  it('shows fewer films when the decade chart shares the space', () => {
    const both = { rating: true, decades: true, films: true }
    const filmsOnly = { rating: true, decades: false, films: true }
    expect(filmLimit('9:16', both)).toBeLessThan(filmLimit('9:16', filmsOnly))
    expect(filmLimit('4:5', both)).toBeLessThanOrEqual(filmLimit('4:5', filmsOnly))
  })

  it('shortens decade labels when there are many decades', () => {
    expect(decadeLabel(1970, 6, '9:16')).toBe('1970s')
    expect(decadeLabel(1970, 11, '9:16')).toBe('’70s')
    expect(decadeLabel(2000, 8, '4:5')).toBe('’00s')
  })

  it('names the film list by what it holds', () => {
    expect(filmListTitle('top-rated')).toBe('Top rated')
    expect(filmListTitle('recent')).toBe('Recently watched')
    expect(filmToggleLabel('top-rated')).toBe('Top films')
    expect(filmToggleLabel('recent')).toBe('Recent films')
    expect(filmToggleLabel('file-order')).toBe('Recent films')
  })

  it('falls back to the default title when blank', () => {
    expect(displayTitle('  ')).toBe(DEFAULT_TITLE)
    expect(displayTitle(' Mine ')).toBe('Mine')
  })
})

describe('posterStats', () => {
  it('puts films first, then the rating badge when shown', () => {
    expect(posterStats(diary, true).map((s) => s.id)).toEqual(['films', 'rating', 'decade'])
    expect(posterStats(diary, false).map((s) => s.id)).toEqual(['films', 'decade', 'year'])
    const rating = posterStats(diary, true)[1]
    expect(rating).toMatchObject({ kind: 'rating', value: '4.50', detail: '3 ratings' })
  })

  it('never shows a rating without rating data', () => {
    expect(posterStats(watchedOnly, true).some((s) => s.id === 'rating')).toBe(false)
    expect(posterStats(noYears, true).map((s) => s.id)).toEqual(['films'])
  })
})

describe('starSlots', () => {
  it('splits a rating into full, half and empty stars', () => {
    expect(starSlots(3.5)).toEqual(['full', 'full', 'full', 'half', 'empty'])
    expect(starSlots(5)).toEqual(['full', 'full', 'full', 'full', 'full'])
    expect(starSlots(null)).toEqual(['empty', 'empty', 'empty', 'empty', 'empty'])
    expect(starSlots(9)).toHaveLength(5)
  })
})

describe('themes', () => {
  it('has three classic themes and two templates, with three or four accents each', () => {
    expect(THEME_ORDER).toHaveLength(5)
    expect(THEME_ORDER.map((id) => THEMES[id].layout)).toEqual(['classic', 'classic', 'classic', 'ticket', 'receipt'])
    for (const id of THEME_ORDER) {
      expect(THEMES[id].accents.length).toBeGreaterThanOrEqual(3)
      expect(THEMES[id].accents.length).toBeLessThanOrEqual(4)
    }
  })

  it('keeps body text readable on every theme', () => {
    for (const id of THEME_ORDER) {
      const { background, ink, muted } = THEMES[id].colors
      expect(contrastRatio(background, ink)).toBeGreaterThan(7)
      expect(contrastRatio(background, muted)).toBeGreaterThan(3)
    }
  })

  it('picks readable text for the rating badge on every accent', () => {
    for (const id of THEME_ORDER) {
      const { background, ink } = THEMES[id].colors
      for (const accent of THEMES[id].accents) {
        expect(contrastRatio(accent.value, readableOn(accent.value, background, ink))).toBeGreaterThan(2.9)
      }
    }
  })
})

describe('settingsWithDesign', () => {
  const statsForDesign = computeStats((() => {
    const r = parseLetterboxdCsv('Name,Year,Rating\nPast Lives,2023,4\n')
    if (!r.ok) throw new Error('fixture')
    return r.data
  })())

  it('keeps format, theme, accent and watermark for new data', () => {
    const s = settingsWithDesign(statsForDesign, { format: '4:5', themeId: 'midnight', accentId: THEMES.midnight.accents[2].id, watermark: false })
    expect(s).toMatchObject({ format: '4:5', themeId: 'midnight', accentId: THEMES.midnight.accents[2].id, watermark: false, title: 'My Film Archive' })
  })

  it('falls back when a saved value is no longer valid', () => {
    const s = settingsWithDesign(statsForDesign, { format: '1:1' as never, themeId: 'editorial', accentId: 'gone', watermark: true })
    expect(s.format).toBe('9:16')
    expect(s.accentId).toBe(THEMES.editorial.accents[0].id)
  })

  it('is the default without a saved design', () => {
    expect(settingsWithDesign(statsForDesign, null)).toEqual(initialPosterSettings(statsForDesign))
  })
})
