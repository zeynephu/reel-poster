import type { LetterboxdStats } from './computeStats'

/*
 * The Cinephile Persona: one curated archetype picked from the stats, shown as a stamp on the poster.
 * Each rule says how strongly the data fits it (1 means it just qualifies); the strongest fit wins,
 * ties going to the earlier rule. When nothing fits, the persona is Curious Cinephile.
 */

export type PersonaId =
  | 'tough-critic'
  | 'generous-cinephile'
  | 'golden-era-explorer'
  | 'modernist'
  | 'comfort-rewatcher'
  | 'marathon-viewer'
  | 'decade-hopper'
  | 'curious-cinephile'

export interface Persona {
  /** 'custom' for one written by hand in Quick Mode. */
  id: PersonaId | 'custom'
  name: string
  tagline: string
  /** The fact the persona was picked from, in plain words. Empty for the fallback. */
  reason: string
}

const NAMES: Record<PersonaId, { name: string; tagline: string }> = {
  'tough-critic': { name: 'Tough Critic', tagline: 'Stars are earned, not given' },
  'generous-cinephile': { name: 'Generous Cinephile', tagline: 'Finds something to love in every reel' },
  'golden-era-explorer': { name: 'Golden Era Explorer', tagline: 'At home in black and white' },
  modernist: { name: 'Modernist', tagline: 'First in line for the new releases' },
  'comfort-rewatcher': { name: 'Comfort Rewatcher', tagline: 'Old favourites never get old' },
  'marathon-viewer': { name: 'Marathon Viewer', tagline: 'Sleep is for the end credits' },
  'decade-hopper': { name: 'Decade Hopper', tagline: 'Every era is fair game' },
  'curious-cinephile': { name: 'Curious Cinephile', tagline: 'Open to anything on the screen' },
}

/** Ratings needed before the average says anything about you. */
export const MIN_RATINGS = 5
/** Films with a release year needed before the era rules apply. */
export const MIN_DATED_FILMS = 5
/** Released before this year counts as the golden era. */
export const GOLDEN_ERA_BEFORE = 1970

const pct = (share: number) => `${Math.round(share * 100)}%`

interface Candidate {
  id: PersonaId
  score: number
  reason: string
}

export function personaCandidates(stats: LetterboxdStats): Candidate[] {
  const out: Candidate[] = []
  const { rating, releases, activity } = stats

  if (rating && rating.ratedCount >= MIN_RATINGS) {
    const avg = rating.average
    const reason = `${avg.toFixed(2)}★ average across ${rating.ratedCount.toLocaleString('en-US')} ratings`
    if (avg <= 3.1) out.push({ id: 'tough-critic', score: 1 + (3.1 - avg) * 2, reason })
    if (avg >= 3.9) out.push({ id: 'generous-cinephile', score: 1 + (avg - 3.9) * 2, reason })
  }

  if (releases && releases.datedCount >= MIN_DATED_FILMS) {
    const decades = releases.decades
    const golden = decades.filter((d) => d.decade < GOLDEN_ERA_BEFORE).reduce((n, d) => n + d.count, 0)
    const goldenShare = golden / releases.datedCount
    if (goldenShare >= 0.25) {
      out.push({ id: 'golden-era-explorer', score: 1 + (goldenShare - 0.25) * 3, reason: `${pct(goldenShare)} of your films came out before ${GOLDEN_ERA_BEFORE}` })
    }

    // "New" is measured against the newest film in the file, so an older archive still works.
    const recentFrom = releases.newest.year - 5
    const recent = countFrom(stats, recentFrom)
    const recentShare = recent / releases.datedCount
    if (recentShare >= 0.6) {
      out.push({ id: 'modernist', score: 1 + (recentShare - 0.6) * 3, reason: `${pct(recentShare)} of your films came out in ${recentFrom} or later` })
    }

    const spread = decades.filter((d) => d.count > 0).length
    if (spread >= 7) out.push({ id: 'decade-hopper', score: 1 + (spread - 7) * 0.25, reason: `Films from ${spread} different decades` })
  }

  if (stats.rewatchCount !== null && stats.rewatchCount >= 3 && stats.totalEntries > 0) {
    const share = stats.rewatchCount / stats.totalEntries
    if (share >= 0.12) out.push({ id: 'comfort-rewatcher', score: 1 + (share - 0.12) * 4, reason: `${pct(share)} of your diary entries are rewatches` })
  }

  if (activity) {
    const busiest = activity.mostActiveYear
    if (busiest.count >= 150) {
      out.push({ id: 'marathon-viewer', score: 1 + (busiest.count - 150) / 150, reason: `${busiest.count.toLocaleString('en-US')} films in ${busiest.year}` })
    }
  }

  return out
}

/** Films released in `from` or later. */
function countFrom(stats: LetterboxdStats, from: number): number {
  return (stats.releases?.yearCounts ?? []).filter((y) => y.year >= from).reduce((n, y) => n + y.count, 0)
}

export function computePersona(stats: LetterboxdStats): Persona {
  // A Quick Mode poster wears the persona picked in the form, since four films say little on their own.
  const chosen = stats.quick?.persona
  if (chosen) {
    const id = Object.hasOwn(NAMES, chosen.id) ? (chosen.id as PersonaId) : 'custom'
    return { id, name: chosen.name, tagline: chosen.tagline, reason: 'Picked by you' }
  }
  const best = personaCandidates(stats).reduce<Candidate | null>((top, c) => (!top || c.score > top.score ? c : top), null)
  if (!best) return { id: 'curious-cinephile', ...NAMES['curious-cinephile'], reason: '' }
  return { id: best.id, ...NAMES[best.id], reason: best.reason }
}

export const PERSONA_IDS = Object.keys(NAMES) as PersonaId[]

/** The curated personas, in order, for the Quick Mode picker. */
export const PERSONA_CHOICES: { id: PersonaId; name: string; tagline: string }[] = PERSONA_IDS.map((id) => ({ id, ...NAMES[id] }))

/** Longest persona name and tagline the stamp has room for. */
export const PERSONA_NAME_MAX = 24
export const PERSONA_TAGLINE_MAX = 44
