import type { LetterboxdStats } from '../../lib/computeStats'
import { computePersona } from '../../lib/persona'
import {
  displayTitle,
  filmLimit,
  FORMATS,
  posterStats,
  sectionAvailability,
  THEMES,
  visibleSections,
  type PosterSettings,
} from '../../lib/poster'
import type { ExportKind } from '../../lib/types'

export const KIND_WORD: Record<ExportKind, string> = {
  diary: 'Diary',
  reviews: 'Reviews',
  ratings: 'Ratings',
  watched: 'Watched',
  archive: 'Archive',
}

export type PosterData = ReturnType<typeof posterData>

/** Everything the three layouts draw, worked out once from the stats and settings. */
export function posterData(stats: LetterboxdStats, settings: PosterSettings) {
  const theme = THEMES[settings.themeId]
  const visible = visibleSections(settings, sectionAvailability(stats))
  const decades = stats.releases?.decades ?? []
  return {
    theme,
    format: FORMATS[settings.format],
    visible,
    items: posterStats(stats, visible.rating),
    title: displayTitle(settings.title),
    subtitle: settings.subtitle.trim(),
    persona: settings.persona ? computePersona(stats) : null,
    decades,
    maxDecade: Math.max(1, ...decades.map((d) => d.count)),
    films: stats.highlights.films.slice(0, filmLimit(settings.format, visible, theme.layout)),
    /** "Since 2019", "In 2025", or the number of entries when there are no dates. */
    period:
      settings.year !== 'all'
        ? `In ${settings.year}`
        : stats.activity?.byYear[0]
          ? `Since ${stats.activity.byYear[0].year}`
          : `${stats.totalEntries.toLocaleString('en-US')} entries`,
    kindWord: KIND_WORD[stats.kind],
  }
}

export interface LayoutProps {
  stats: LetterboxdStats
  settings: PosterSettings
  data: PosterData
}


