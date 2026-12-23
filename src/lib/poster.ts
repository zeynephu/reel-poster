import type { LetterboxdStats } from './computeStats'
import { MONTH_NAMES } from './computeStats'
import type { YearFilter } from './yearFilter'

/*
 * Poster settings and the pure helpers the poster and its controls share.
 * Nothing here touches the DOM, so every rule is covered by unit tests.
 */

// ---------- Formats ----------

export type PosterFormat = '9:16' | '4:5'

export interface FormatSpec {
  id: PosterFormat
  label: string
  description: string
  /** Fixed internal size in CSS pixels. The preview scales it; export will render it 1:1. */
  width: number
  height: number
  /** Safe for a data attribute and a CSS selector. */
  key: 'story' | 'feed'
}

export const FORMATS: Record<PosterFormat, FormatSpec> = {
  '9:16': { id: '9:16', label: '9:16', description: 'Story', width: 1080, height: 1920, key: 'story' },
  '4:5': { id: '4:5', label: '4:5', description: 'Poster / feed', width: 1080, height: 1350, key: 'feed' },
}

export const FORMAT_ORDER: PosterFormat[] = ['9:16', '4:5']

// ---------- Themes ----------

export type ThemeId = 'editorial' | 'midnight' | 'vintage' | 'ticket' | 'receipt'

/** How the poster is laid out. The three original themes share one layout; the templates have their own. */
export type PosterLayout = 'classic' | 'ticket' | 'receipt'

export interface AccentSpec {
  id: string
  name: string
  value: string
}

export interface ThemeSpec {
  id: ThemeId
  name: string
  blurb: string
  layout: PosterLayout
  colors: {
    /** The sheet (classic), the ticket card or the receipt paper. */
    background: string
    /** Main text. */
    ink: string
    /** Secondary text. */
    muted: string
    /** Hairlines and empty bar tracks. */
    line: string
    /** Bars that aren't the highlighted one. */
    bar: string
  }
  /** In the ticket and receipt templates the accent is also the backdrop around the paper. */
  accents: AccentSpec[]
  /** Film grain and a soft vignette over the whole sheet. */
  grain: boolean
  /** A thin inset frame around the sheet. */
  frame: boolean
  /** Title set in italic. */
  italicTitle: boolean
}

export const THEMES: Record<ThemeId, ThemeSpec> = {
  editorial: {
    id: 'editorial',
    layout: 'classic',
    name: 'Editorial Light',
    blurb: 'Warm paper, black ink, serif headlines',
    colors: { background: '#f4f0e8', ink: '#141311', muted: '#6b655b', line: '#d8d1c3', bar: '#2a2824' },
    accents: [
      { id: 'ink-red', name: 'Ink red', value: '#c8102e' },
      { id: 'cobalt', name: 'Cobalt', value: '#1f4fd8' },
      { id: 'forest', name: 'Forest', value: '#2f5d3a' },
      { id: 'ochre', name: 'Ochre', value: '#b7791f' },
    ],
    grain: false,
    frame: false,
    italicTitle: false,
  },
  midnight: {
    id: 'midnight',
    layout: 'classic',
    name: 'Midnight Cinema',
    blurb: 'Obsidian, silver and cream, a muted glow',
    colors: { background: '#0e0f12', ink: '#ede6d6', muted: '#9a9da4', line: '#2b2e35', bar: '#5c6069' },
    accents: [
      { id: 'brass', name: 'Brass', value: '#c2a36b' },
      { id: 'dusty-rose', name: 'Dusty rose', value: '#c48e8a' },
      { id: 'slate-teal', name: 'Slate teal', value: '#79a3a1' },
      { id: 'silver-screen', name: 'Silver screen', value: '#c3c7cf' },
    ],
    grain: false,
    frame: true,
    italicTitle: false,
  },
  vintage: {
    id: 'vintage',
    layout: 'classic',
    name: 'Vintage Film',
    blurb: 'Soft beige, film grain, warm earth tones',
    colors: { background: '#e8dcc4', ink: '#3a2e24', muted: '#7a6a57', line: '#cbbb9e', bar: '#6e5d4b' },
    accents: [
      { id: 'terracotta', name: 'Terracotta', value: '#b5562f' },
      { id: 'olive', name: 'Olive', value: '#6b6b2e' },
      { id: 'mustard', name: 'Mustard', value: '#bf8a2b' },
      { id: 'faded-teal', name: 'Faded teal', value: '#4e7c78' },
    ],
    grain: true,
    frame: false,
    italicTitle: true,
  },
  ticket: {
    id: 'ticket',
    layout: 'ticket',
    name: 'Cinema Ticket',
    blurb: 'A perforated stub, numbered, with a barcode',
    colors: { background: '#f3e8d0', ink: '#1f1b16', muted: '#6c6152', line: '#d5c7a9', bar: '#3b342b' },
    accents: [
      { id: 'box-office-red', name: 'Box office red', value: '#a3312a' },
      { id: 'marquee-navy', name: 'Marquee navy', value: '#1f3557' },
      { id: 'velvet-green', name: 'Velvet green', value: '#2d5a47' },
      { id: 'plum', name: 'Plum', value: '#5b2d4e' },
    ],
    grain: false,
    frame: false,
    italicTitle: false,
  },
  receipt: {
    id: 'receipt',
    layout: 'receipt',
    name: 'Receipt',
    blurb: 'A thermal till receipt of your films',
    colors: { background: '#fbfaf6', ink: '#151515', muted: '#5c5c5c', line: '#cfcdc6', bar: '#151515' },
    accents: [
      { id: 'blush', name: 'Blush', value: '#f1c5cc' },
      { id: 'mint', name: 'Mint', value: '#bfe1cf' },
      { id: 'butter', name: 'Butter', value: '#f2e0a0' },
      { id: 'night', name: 'Night', value: '#1c1c1e' },
    ],
    grain: false,
    frame: false,
    italicTitle: false,
  },
}

export const THEME_ORDER: ThemeId[] = ['editorial', 'midnight', 'vintage', 'ticket', 'receipt']

/** The two templates with layouts of their own, marked "New" in the controls. */
export const TEMPLATE_IDS: ThemeId[] = ['ticket', 'receipt']

export function accentFor(themeId: ThemeId, accentId: string): AccentSpec {
  const theme = THEMES[themeId]
  return theme.accents.find((a) => a.id === accentId) ?? theme.accents[0]
}

// ---------- Settings ----------

export type PosterSection = 'rating' | 'decades' | 'films'

export interface PosterSettings {
  format: PosterFormat
  themeId: ThemeId
  accentId: string
  title: string
  subtitle: string
  sections: Record<PosterSection, boolean>
  watermark: boolean
  /** The Cinephile Persona stamp. */
  persona: boolean
  /** All Time, or one year of watching. */
  year: YearFilter
}

export const DEFAULT_TITLE = 'My Film Archive'
export const TITLE_MAX = 48
export const SUBTITLE_MAX = 60

/** Which sections the data can fill. A section with no data can't be switched on. */
export type SectionAvailability = Record<PosterSection, boolean>

export function sectionAvailability(stats: LetterboxdStats): SectionAvailability {
  return {
    rating: stats.rating !== null,
    decades: stats.releases !== null && stats.releases.decades.length > 0,
    films: stats.highlights.films.length > 0,
  }
}

/** "2025", "2019 – 2025", or "" when the file has no dates. */
export function defaultSubtitle(stats: LetterboxdStats): string {
  const years = stats.activity?.byYear
  if (!years || years.length === 0) return ''
  const first = years[0].year
  const last = years[years.length - 1].year
  return first === last ? String(first) : `${first} – ${last}`
}

/** "My Top 4", or "Zeynep's Top 4" when Quick Mode has a name. */
export function quickTitle(handle: string, count: number): string {
  const name = handle.trim()
  const top = `Top ${count}`
  if (!name) return `My ${top}`
  // A name ending in s takes a bare apostrophe ("James' Top 4").
  const owner = /s$/i.test(name) ? `${name}’` : `${name}’s`
  return cleanText(`${owner} ${top}`, TITLE_MAX)
}

export const QUICK_SUBTITLE = 'All-time favourites'

export function initialPosterSettings(stats: LetterboxdStats): PosterSettings {
  const quick = stats.quick
  return {
    format: '9:16',
    themeId: 'editorial',
    accentId: THEMES.editorial.accents[0].id,
    title: quick ? quickTitle(quick.handle, stats.uniqueFilms) : DEFAULT_TITLE,
    subtitle: quick ? QUICK_SUBTITLE : defaultSubtitle(stats),
    // Everything the data can fill starts switched on.
    sections: sectionAvailability(stats),
    watermark: true,
    // In Quick Mode the stamp is on when a persona was picked in the form.
    persona: quick ? quick.persona !== null : true,
    year: 'all',
  }
}

/** The subtitle a year suggests: the years in the file for All Time, else the year itself. */
export function yearSubtitle(year: YearFilter, allTimeSubtitle: string): string {
  return year === 'all' ? allTimeSubtitle : String(year)
}

/** The look of a poster, kept when you swap to a different file. Text and sections follow the new data. */
export type PosterDesign = Pick<PosterSettings, 'format' | 'themeId' | 'accentId' | 'watermark'> & { persona?: boolean }

export function designOf(settings: PosterSettings): PosterDesign {
  return { format: settings.format, themeId: settings.themeId, accentId: settings.accentId, watermark: settings.watermark, persona: settings.persona }
}

/** Fresh settings for new data, wearing a previous design where it is still valid. */
export function settingsWithDesign(stats: LetterboxdStats, design: PosterDesign | null): PosterSettings {
  const base = initialPosterSettings(stats)
  if (!design) return base
  const format = FORMATS[design.format] ? design.format : base.format
  const themeId = THEMES[design.themeId] ? design.themeId : base.themeId
  const accentId = THEMES[themeId].accents.some((a) => a.id === design.accentId) ? design.accentId : THEMES[themeId].accents[0].id
  // A persona picked (or left out) in the Quick Mode form wins over the last poster's stamp switch.
  const persona = stats.quick ? base.persona : design.persona !== false
  return { ...base, format, themeId, accentId, watermark: design.watermark !== false, persona }
}

export type PosterAction =
  | { type: 'set-format'; format: PosterFormat }
  | { type: 'set-theme'; themeId: ThemeId }
  | { type: 'set-accent'; accentId: string }
  | { type: 'set-title'; title: string }
  | { type: 'set-subtitle'; subtitle: string }
  | { type: 'set-section'; section: PosterSection; on: boolean; availability: SectionAvailability }
  | { type: 'set-watermark'; on: boolean }
  | { type: 'set-persona'; on: boolean }
  /** allTimeSubtitle: the default subtitle for All Time, so an untouched subtitle can follow the year. */
  | { type: 'set-year'; year: YearFilter; allTimeSubtitle: string }

/** Keeps typed text on one line and within the limit. Spaces are kept so typing feels normal. */
function cleanText(text: string, max: number): string {
  return text.replace(/[\r\n\t]+/g, ' ').slice(0, max)
}

export function posterReducer(state: PosterSettings, action: PosterAction): PosterSettings {
  switch (action.type) {
    case 'set-format':
      return FORMATS[action.format] ? { ...state, format: action.format } : state
    case 'set-theme': {
      const theme = THEMES[action.themeId]
      if (!theme || action.themeId === state.themeId) return state
      // Keep the same accent position, so "second accent" stays second across themes.
      const index = Math.max(0, THEMES[state.themeId].accents.findIndex((a) => a.id === state.accentId))
      return { ...state, themeId: action.themeId, accentId: theme.accents[Math.min(index, theme.accents.length - 1)].id }
    }
    case 'set-accent':
      return THEMES[state.themeId].accents.some((a) => a.id === action.accentId) ? { ...state, accentId: action.accentId } : state
    case 'set-title':
      return { ...state, title: cleanText(action.title, TITLE_MAX) }
    case 'set-subtitle':
      return { ...state, subtitle: cleanText(action.subtitle, SUBTITLE_MAX) }
    case 'set-section':
      if (action.on && !action.availability[action.section]) return state
      return { ...state, sections: { ...state.sections, [action.section]: action.on } }
    case 'set-watermark':
      return { ...state, watermark: action.on }
    case 'set-persona':
      return { ...state, persona: action.on }
    case 'set-year': {
      if (action.year === state.year) return state
      if (action.year !== 'all' && !Number.isInteger(action.year)) return state
      // A subtitle you typed stays; the suggested one follows the year.
      const untouched = state.subtitle.trim() === yearSubtitle(state.year, action.allTimeSubtitle)
      return { ...state, year: action.year, subtitle: untouched ? yearSubtitle(action.year, action.allTimeSubtitle) : state.subtitle }
    }
  }
}

/** What the poster actually draws: a section shows only when it's on and has data. */
export function visibleSections(settings: PosterSettings, availability: SectionAvailability): SectionAvailability {
  return {
    rating: settings.sections.rating && availability.rating,
    decades: settings.sections.decades && availability.decades,
    films: settings.sections.films && availability.films,
  }
}

/** The title shown on the poster: blank input falls back to the default. */
export function displayTitle(title: string): string {
  return title.trim() || DEFAULT_TITLE
}

// ---------- Layout helpers ----------

/** Scale that fits the poster inside the box without overflowing, never above 1. */
export function fitScale(boxWidth: number, boxHeight: number, posterWidth: number, posterHeight: number): number {
  if (!(boxWidth > 0) || !(boxHeight > 0) || !(posterWidth > 0) || !(posterHeight > 0)) return 0
  return Math.min(1, boxWidth / posterWidth, boxHeight / posterHeight)
}

/**
 * Title sizing per layout. "stamp" is the classic layout with the persona stamp in the top corner of the
 * title block: smaller type, so the title leaves the top of the block free for the stamp.
 */
export type TitleProfile = 'classic' | 'stamp' | 'ticket' | 'receipt'

const TITLE_SIZES: Record<TitleProfile, Record<PosterFormat, { twoLines: number; threeLines: number; threeLineMax: number; min: number; max: number }>> = {
  classic: {
    '9:16': { twoLines: 2700, threeLines: 5000, threeLineMax: 112, min: 84, max: 176 },
    '4:5': { twoLines: 2600, threeLines: 4600, threeLineMax: 88, min: 68, max: 140 },
  },
  stamp: {
    '9:16': { twoLines: 2300, threeLines: 4000, threeLineMax: 84, min: 72, max: 128 },
    '4:5': { twoLines: 1900, threeLines: 3300, threeLineMax: 64, min: 56, max: 100 },
  },
  ticket: {
    '9:16': { twoLines: 2100, threeLines: 3600, threeLineMax: 76, min: 62, max: 118 },
    '4:5': { twoLines: 1500, threeLines: 2700, threeLineMax: 54, min: 46, max: 82 },
  },
  receipt: {
    '9:16': { twoLines: 1100, threeLines: 1900, threeLineMax: 44, min: 34, max: 64 },
    '4:5': { twoLines: 900, threeLines: 1500, threeLineMax: 36, min: 28, max: 52 },
  },
}

/**
 * Title size in poster pixels: shorter titles get bigger type. Short titles are sized to wrap to
 * two lines at most; longer ones may use three lines at a size that still fits the fixed title block.
 */
export function titleFontSize(title: string, format: PosterFormat, profile: TitleProfile = 'classic'): number {
  const length = Math.max(1, [...displayTitle(title)].length)
  const { twoLines, threeLines, threeLineMax, min, max } = TITLE_SIZES[profile][format]
  const size = Math.max(twoLines / length, Math.min(threeLineMax, threeLines / length))
  return Math.min(max, Math.max(min, Math.floor(size)))
}

/** How many films the list shows, so it always fits its fixed space. */
export function filmLimit(format: PosterFormat, visible: SectionAvailability, layout: PosterLayout = 'classic'): number {
  if (layout === 'ticket') {
    if (format === '9:16') return visible.decades ? 9 : 12
    return visible.decades ? 9 : 12
  }
  if (layout === 'receipt') {
    if (format === '9:16') return visible.decades ? 14 : 18
    return visible.decades ? 10 : 14
  }
  if (format === '9:16') return visible.decades ? 6 : 10
  // 4:5 puts the list beside the chart, or alone at full width.
  return visible.decades ? 5 : 6
}

export type FilmListMode = LetterboxdStats['highlights']['mode']

/** Whether the film list shows ratings (stars, dots) rather than dates. */
export function showsRatings(mode: FilmListMode): boolean {
  return mode === 'top-rated' || mode === 'favourites'
}

export function filmListTitle(mode: FilmListMode): string {
  if (mode === 'top-rated') return 'Top rated'
  if (mode === 'favourites') return 'The picks'
  if (mode === 'recent') return 'Recently watched'
  return 'From the archive'
}

/** The label for the films toggle in the controls. */
export function filmToggleLabel(mode: FilmListMode): string {
  if (mode === 'favourites') return 'Your picks'
  return mode === 'top-rated' ? 'Top films' : 'Recent films'
}

/** "1970s", or "’70s" when there are many decades and space is tight. */
export function decadeLabel(decade: number, decadeCount: number, format: PosterFormat): string {
  const tight = format === '9:16' ? decadeCount > 9 : decadeCount > 6
  return tight ? `’${String(decade % 100).padStart(2, '0')}s` : `${decade}s`
}

export type PosterStat =
  | { kind: 'number'; id: 'films' | 'decade' | 'year' | 'month'; value: string; label: string }
  | { kind: 'rating'; id: 'rating'; value: string; label: string; detail: string }

/** Up to three stats for the band under the title, most important first. */
export function posterStats(stats: LetterboxdStats, showRating: boolean): PosterStat[] {
  const items: PosterStat[] = [
    {
      kind: 'number',
      id: 'films',
      value: stats.uniqueFilms.toLocaleString('en-US'),
      label: stats.quick ? (stats.uniqueFilms === 1 ? 'Favourite' : 'Favourites') : stats.uniqueFilms === 1 ? 'Film watched' : 'Films watched',
    },
  ]
  if (showRating && stats.rating) {
    items.push({
      kind: 'rating',
      id: 'rating',
      value: stats.rating.average.toFixed(2),
      label: 'Average rating',
      detail: `${stats.rating.ratedCount.toLocaleString('en-US')} ${stats.rating.ratedCount === 1 ? 'rating' : 'ratings'}`,
    })
  }
  if (stats.releases) items.push({ kind: 'number', id: 'decade', value: stats.releases.topDecade.label, label: 'Favourite decade' })
  if (stats.activity) {
    // Within a single year, "busiest year" says nothing, so the busiest month takes its place.
    const activity = stats.activity
    items.push(
      activity.byYear.length === 1
        ? { kind: 'number', id: 'month', value: MONTH_NAMES[activity.mostActiveMonth.month - 1].slice(0, 3), label: 'Busiest month' }
        : { kind: 'number', id: 'year', value: String(activity.mostActiveYear.year), label: 'Busiest year' },
    )
  }
  return items.slice(0, 3)
}

/** Stars as five slots, each full, half or empty. */
export function starSlots(rating: number | null): ('full' | 'half' | 'empty')[] {
  const r = rating !== null && Number.isFinite(rating) ? Math.max(0, Math.min(5, Math.round(rating * 2) / 2)) : 0
  return Array.from({ length: 5 }, (_, i) => (r >= i + 1 ? 'full' : r >= i + 0.5 ? 'half' : 'empty'))
}

// ---------- Colour ----------

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return 0
  const n = parseInt(m[1], 16)
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Of the two candidates, the one that reads better on the given fill. */
export function readableOn(fill: string, first: string, second: string): string {
  return contrastRatio(fill, first) >= contrastRatio(fill, second) ? first : second
}

// ---------- Ticket and receipt details ----------

/** Rating as five dots for the receipt: full, half or empty. */
export function ratingDots(rating: number | null): string {
  return starSlots(rating)
    .map((slot) => (slot === 'full' ? '●' : slot === 'half' ? '◐' : '○'))
    .join('')
}

/** A small string hash (FNV-1a), stable across runs, for the barcode and serial numbers. */
export function hashString(text: string): number {
  let h = 0x811c9dc5
  for (const ch of text) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * A decorative barcode: bars and gaps of 1 to 4 units, from a seed, always filling `units` exactly
 * and always starting and ending with a bar. It encodes nothing; it only looks the part.
 */
export function barcodeBars(seed: string, units = 120): { x: number; w: number }[] {
  let state = hashString(seed) || 1
  const next = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  const bars: { x: number; w: number }[] = []
  // Guard bars at both ends, like a real barcode.
  bars.push({ x: 0, w: 1 }, { x: 2, w: 1 })
  let x = 4
  const end = units - 4
  while (x < end) {
    const w = Math.min(end - x, 1 + Math.floor(next() * 3.2))
    bars.push({ x, w })
    x += w + 1 + Math.floor(next() * 2.4)
  }
  bars.push({ x: units - 3, w: 1 }, { x: units - 1, w: 1 })
  return bars.filter((b) => b.x + b.w <= units)
}

/** "No. 000066": the ticket and receipt number, from the film count. */
export function serialNumber(count: number): string {
  return String(Math.max(0, Math.min(999999, Math.floor(count)))).padStart(6, '0')
}
