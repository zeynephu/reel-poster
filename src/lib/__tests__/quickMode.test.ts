import { describe, expect, it } from 'vitest'
import { computeStats } from '../computeStats'
import { exportFileName, slugify } from '../exportPoster'
import { computePersona } from '../persona'
import {
  filmListTitle,
  filmToggleLabel,
  FORMATS,
  initialPosterSettings,
  posterStats,
  QUICK_SUBTITLE,
  quickTitle,
  sectionAvailability,
  settingsWithDesign,
  showsRatings,
  TITLE_MAX,
} from '../poster'
import {
  buildQuickExport,
  chosenPersona,
  emptyQuickInput,
  hasErrors,
  parseFilmYear,
  ratingLabel,
  validateQuick,
  type QuickInput,
} from '../quickMode'

const TODAY = new Date(2026, 11, 23)

function input(patch: Partial<QuickInput> = {}, films: [string, string, number | null][] = []): QuickInput {
  const base = emptyQuickInput()
  films.forEach(([title, year, rating], i) => {
    base.films[i] = { title, year, rating }
  })
  return { ...base, ...patch }
}

const TOP4: [string, string, number | null][] = [
  ['Paris, Texas', '1984', 4],
  ['In the Mood for Love', '2000', 5],
  ['Spirited Away', '2001', 4.5],
  ['Stalker', '1979', 3.5],
]

describe('Quick Mode validation', () => {
  it('asks for at least one film', () => {
    const errors = validateQuick(emptyQuickInput(), TODAY)
    expect(errors.form).toMatch(/at least one film/)
    expect(hasErrors(errors)).toBe(true)
  })

  it('accepts a full Top 4, and blank rows', () => {
    expect(hasErrors(validateQuick(input({}, TOP4), TODAY))).toBe(false)
    expect(hasErrors(validateQuick(input({}, [['Stalker', '', null]]), TODAY))).toBe(false)
  })

  it('reads years: blank, valid, and out of range', () => {
    expect(parseFilmYear('', TODAY)).toBeNull()
    expect(parseFilmYear(' 1984 ', TODAY)).toBe(1984)
    expect(parseFilmYear('84', TODAY)).toBeNaN()
    expect(parseFilmYear('1700', TODAY)).toBeNaN()
    expect(parseFilmYear('2031', TODAY)).toBe(2031)
    expect(parseFilmYear('2032', TODAY)).toBeNaN()
  })

  it('flags a bad year, a row with no title, a duplicate film and an off-scale rating', () => {
    const errors = validateQuick(
      input({}, [
        ['Stalker', '79', null],
        ['', '2001', 4],
        ['stalker ', '', null],
        ['Heat', '1995', 4.2],
      ]),
      TODAY,
    )
    expect(errors.films[0]).toMatch(/four digits/)
    expect(errors.films[1]).toMatch(/Add a title/)
    expect(errors.films[3]).toMatch(/½ to 5/)
    expect(errors.form).toBeNull()

    const dupes = validateQuick(input({}, [['Stalker', '1979', null], ['STALKER', '1979', 5]]), TODAY)
    expect(dupes.films[1]).toMatch(/same film as #1/)
    // Same title, different year: two different films.
    expect(validateQuick(input({}, [['Solaris', '1972', null], ['Solaris', '2002', null]]), TODAY).films).toEqual([null, null, null, null])
  })

  it('needs a name for a custom persona', () => {
    expect(validateQuick(input({ persona: 'custom' }, TOP4), TODAY).persona).toMatch(/name/)
    expect(validateQuick(input({ persona: 'custom', customName: 'Night Owl' }, TOP4), TODAY).persona).toBeNull()
  })
})

describe('Quick Mode data', () => {
  it('keeps the order, skips blank rows and drops unusable years', () => {
    const parsed = buildQuickExport(input({ handle: '  Zeynep ' }, [['Stalker', '1979', 3.5], ['', '', null], ['Heat', '95', 4]]), TODAY)
    expect(parsed.kind).toBe('quick')
    expect(parsed.entries.map((e) => [e.name, e.year, e.rating])).toEqual([
      ['Stalker', 1979, 3.5],
      ['Heat', null, 4],
    ])
    expect(parsed.quick).toEqual({ handle: 'Zeynep', persona: { id: 'curious-cinephile', name: 'Curious Cinephile', tagline: 'Open to anything on the screen' } })
    expect(parsed.columns).toMatchObject({ name: true, year: true, rating: true, date: false, watchedDate: false })
  })

  it('turns a persona choice into a stamp, or none', () => {
    expect(chosenPersona(input({ persona: 'none' }))).toBeNull()
    expect(chosenPersona(input({ persona: 'modernist' }))?.name).toBe('Modernist')
    expect(chosenPersona(input({ persona: 'custom', customName: '  Night Owl ', customTagline: ' Lights off ' }))).toEqual({ id: 'custom', name: 'Night Owl', tagline: 'Lights off' })
    expect(chosenPersona(input({ persona: 'custom', customName: '   ' }))).toBeNull()
  })

  it('makes stats that keep the typed order instead of sorting by rating', () => {
    const stats = computeStats(buildQuickExport(input({}, TOP4), TODAY))
    expect(stats.kind).toBe('quick')
    expect(stats.highlights.mode).toBe('favourites')
    expect(stats.highlights.films.map((f) => f.name)).toEqual(['Paris, Texas', 'In the Mood for Love', 'Spirited Away', 'Stalker'])
    expect(stats.uniqueFilms).toBe(4)
    expect(stats.rating?.average).toBe(4.25)
    expect(stats.activity).toBeNull()
    expect(stats.rewatchCount).toBeNull()
    expect(stats.releases?.decades.map((d) => d.label)).toEqual(['1970s', '1980s', '1990s', '2000s'])
    expect(sectionAvailability(stats)).toEqual({ rating: true, decades: true, films: true })
  })

  it('locks the rating and decade sections when the form has neither', () => {
    const stats = computeStats(buildQuickExport(input({}, [['Stalker', '', null]]), TODAY))
    expect(sectionAvailability(stats)).toEqual({ rating: false, decades: false, films: true })
    expect(posterStats(stats, true).map((s) => [s.label, s.value])).toEqual([['Favourite', '1']])
  })

  it('wears the chosen persona, even a custom one', () => {
    const stats = computeStats(buildQuickExport(input({ persona: 'golden-era-explorer' }, TOP4), TODAY))
    expect(computePersona(stats)).toMatchObject({ id: 'golden-era-explorer', name: 'Golden Era Explorer', reason: 'Picked by you' })
    const custom = computeStats(buildQuickExport(input({ persona: 'custom', customName: 'Night Owl', customTagline: 'Lights off' }, TOP4), TODAY))
    expect(computePersona(custom)).toMatchObject({ id: 'custom', name: 'Night Owl', tagline: 'Lights off' })
  })
})

describe('Quick Mode poster settings', () => {
  it('titles the poster from the name', () => {
    expect(quickTitle('', 4)).toBe('My Top 4')
    expect(quickTitle('Zeynep', 4)).toBe('Zeynep’s Top 4')
    expect(quickTitle('James', 3)).toBe('James’ Top 3')
    expect(quickTitle('@cinezeynep', 4)).toBe('@cinezeynep’s Top 4')
    expect([...quickTitle('x'.repeat(60), 4)].length).toBeLessThanOrEqual(TITLE_MAX)
  })

  it('starts with the quick title, subtitle and stamp choice', () => {
    const stats = computeStats(buildQuickExport(input({ handle: 'Zeynep', persona: 'none' }, TOP4), TODAY))
    const settings = initialPosterSettings(stats)
    expect(settings.title).toBe('Zeynep’s Top 4')
    expect(settings.subtitle).toBe(QUICK_SUBTITLE)
    expect(settings.persona).toBe(false)
    expect(settings.sections).toEqual({ rating: true, decades: true, films: true })
  })

  it('keeps the last design but lets the form decide the stamp', () => {
    const withStamp = computeStats(buildQuickExport(input({ persona: 'modernist' }, TOP4), TODAY))
    const s = settingsWithDesign(withStamp, { format: '4:5', themeId: 'receipt', accentId: 'mint', watermark: false, persona: false })
    expect(s).toMatchObject({ format: '4:5', themeId: 'receipt', accentId: 'mint', watermark: false, persona: true })
  })

  it('labels the list and stats for favourites', () => {
    const stats = computeStats(buildQuickExport(input({}, TOP4), TODAY))
    expect(showsRatings('favourites')).toBe(true)
    expect(showsRatings('recent')).toBe(false)
    expect(filmListTitle('favourites')).toBe('The picks')
    expect(filmToggleLabel('favourites')).toBe('Your picks')
    expect(posterStats(stats, true).map((s) => s.label)).toEqual(['Favourites', 'Average rating', 'Favourite decade'])
  })

  it('names the PNG after the poster title', () => {
    expect(slugify('Zeynep’s Top 4')).toBe('zeyneps-top-4')
    expect(exportFileName('Zeynep’s Top 4', FORMATS['9:16'], 2, ['', 'ticket'])).toBe('zeyneps-top-4-ticket-story-2160x3840.png')
  })

  it('shows ratings as stars for the picker', () => {
    expect(ratingLabel(4.5)).toBe('★★★★½')
    expect(ratingLabel(0.5)).toBe('½')
  })
})
