import { PERSONA_CHOICES, PERSONA_NAME_MAX, PERSONA_TAGLINE_MAX, type PersonaId } from './persona'
import { filmKey } from './computeStats'
import type { ChosenPersona, FilmEntry, ParsedExport } from './types'

/*
 * Quick Mode: a Top 4 typed in by hand, for people who don't want to export from Letterboxd.
 * The form's values become a small ParsedExport (kind 'quick'), so the poster, every template and the PNG
 * export work exactly as they do for a file. Nothing here touches the DOM.
 */

export const QUICK_FILM_SLOTS = 4
export const HANDLE_MAX = 30
export const QUICK_TITLE_MAX = 80
/** The first film ever shown in public was in 1888, and a film can be announced a few years ahead. */
export const MIN_FILM_YEAR = 1870
export const MAX_FILM_YEAR_AHEAD = 5

/** Half-star steps from 0.5 to 5, the same scale Letterboxd uses. */
export const RATING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]

export interface QuickFilmInput {
  title: string
  /** As typed, so a half-typed year can be shown back. Empty when left out. */
  year: string
  /** 0.5 to 5 in half steps, or null for no rating. */
  rating: number | null
}

/** 'none' for no stamp, a curated persona, or 'custom' for one written by hand. */
export type PersonaChoice = 'none' | PersonaId | 'custom'

export interface QuickInput {
  handle: string
  films: QuickFilmInput[]
  persona: PersonaChoice
  customName: string
  customTagline: string
}

export function emptyQuickInput(): QuickInput {
  return {
    handle: '',
    films: Array.from({ length: QUICK_FILM_SLOTS }, () => ({ title: '', year: '', rating: null })),
    persona: 'curious-cinephile',
    customName: '',
    customTagline: '',
  }
}

/** One line, no tabs or line breaks, within the limit. */
export function oneLine(text: string, max: number): string {
  return text.replace(/[\r\n\t]+/g, ' ').slice(0, max)
}

export interface QuickErrors {
  /** Shown above the button when no film was entered at all. */
  form: string | null
  /** One message per film slot, or null. */
  films: (string | null)[]
  /** For a custom persona with no name. */
  persona: string | null
}

export function maxFilmYear(today = new Date()): number {
  return today.getFullYear() + MAX_FILM_YEAR_AHEAD
}

/** A year as typed: null when left blank, NaN when it isn't a usable year. */
export function parseFilmYear(text: string, today = new Date()): number | null {
  const t = text.trim()
  if (!t) return null
  if (!/^\d{4}$/.test(t)) return Number.NaN
  const year = Number(t)
  return year >= MIN_FILM_YEAR && year <= maxFilmYear(today) ? year : Number.NaN
}

export function validRating(rating: number | null): boolean {
  return rating === null || RATING_STEPS.includes(rating)
}

export function validateQuick(input: QuickInput, today = new Date()): QuickErrors {
  const seen = new Map<string, number>()
  const films = input.films.map((film, i) => {
    const title = film.title.trim()
    const year = parseFilmYear(film.year, today)
    if (!title) {
      return film.year.trim() || film.rating !== null ? 'Add a title, or clear this row.' : null
    }
    if (Number.isNaN(year)) return `Year should be four digits, from ${MIN_FILM_YEAR} to ${maxFilmYear(today)}.`
    if (!validRating(film.rating)) return 'Pick a rating from ½ to 5 stars.'
    const key = filmKey({ name: title, year })
    const first = seen.get(key)
    if (first !== undefined) return `This is the same film as #${first + 1}.`
    seen.set(key, i)
    return null
  })
  const filled = input.films.filter((f) => f.title.trim()).length
  const persona = input.persona === 'custom' && !input.customName.trim() ? 'Give your persona a name, or pick one from the list.' : null
  return { form: filled === 0 ? 'Add at least one film to make a poster.' : null, films, persona }
}

export function hasErrors(errors: QuickErrors): boolean {
  return errors.form !== null || errors.persona !== null || errors.films.some((e) => e !== null)
}

/** The stamp the form asks for, or null for none. */
export function chosenPersona(input: QuickInput): ChosenPersona | null {
  if (input.persona === 'none') return null
  if (input.persona === 'custom') {
    const name = input.customName.trim().slice(0, PERSONA_NAME_MAX)
    if (!name) return null
    return { id: 'custom', name, tagline: input.customTagline.trim().slice(0, PERSONA_TAGLINE_MAX) }
  }
  const curated = PERSONA_CHOICES.find((p) => p.id === input.persona)
  return curated ? { id: curated.id, name: curated.name, tagline: curated.tagline } : null
}

/**
 * The form as a ParsedExport. Blank rows are skipped and the rest keep their order. Call validateQuick first:
 * an unusable year is dropped here rather than failing.
 */
export function buildQuickExport(input: QuickInput, today = new Date()): ParsedExport {
  const entries: FilmEntry[] = input.films
    .filter((f) => f.title.trim())
    .slice(0, QUICK_FILM_SLOTS)
    .map((film, index) => {
      const year = parseFilmYear(film.year, today)
      return {
        name: oneLine(film.title, QUICK_TITLE_MAX).trim(),
        year: year !== null && !Number.isNaN(year) ? year : null,
        uri: null,
        rating: validRating(film.rating) ? film.rating : null,
        date: null,
        watchedDate: null,
        rewatch: false,
        tags: [],
        index,
      }
    })
  return {
    kind: 'quick',
    columns: {
      name: true,
      year: entries.some((e) => e.year !== null),
      uri: false,
      rating: entries.some((e) => e.rating !== null),
      date: false,
      watchedDate: false,
      rewatch: false,
      tags: false,
    },
    entries,
    totalRows: entries.length,
    skippedRows: 0,
    quick: { handle: oneLine(input.handle, HANDLE_MAX).trim(), persona: chosenPersona(input) },
  }
}

/** "½", "★★★★", "★★★½" for the rating picker. */
export function ratingLabel(rating: number): string {
  const whole = Math.floor(rating)
  return '★'.repeat(whole) + (rating - whole >= 0.5 ? '½' : '')
}
