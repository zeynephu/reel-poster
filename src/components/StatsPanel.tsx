import type { ReactNode } from 'react'
import type { LetterboxdStats } from '../lib/computeStats'
import { formatNumber, KIND_LABELS, plural, shortDate, stars } from '../lib/format'
import type { ParsedExport } from '../lib/types'
import type { DataSource } from '../lib/appState'
import { BarList, ColumnChart } from './charts'
import { Heatmap } from './Heatmap'
import { PrivacyNote } from './Landing'
import { YearFilter } from './YearFilter'
import { buildHeatmap, heatmapYear } from '../lib/heatmap'
import type { Persona } from '../lib/persona'
import type { FilmEntry } from '../lib/types'
import type { YearFilter as Year } from '../lib/yearFilter'

interface StatsPanelProps {
  fileName: string
  source: DataSource
  parsed: ParsedExport
  stats: LetterboxdStats
  notice: string | null
  onReset: () => void
  /** The workspace shows its own header, so it hides this one. */
  showHeader?: boolean
  /** Every row of the file, before the Year Filter; the heatmap uses it under All Time. */
  allEntries?: FilmEntry[]
  year?: Year
  years?: number[]
  undated?: number
  onYearChange?: (year: Year) => void
  persona?: Persona | null
}

function Card({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-card p-5 sm:p-6 ${className}`}>
      <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function StatCard({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="mt-3 font-serif text-4xl leading-none tracking-tight text-ink sm:text-5xl">{value}</p>
      {detail && <p className="mt-2 text-sm text-muted">{detail}</p>}
    </div>
  )
}

export function StatsPanel({
  fileName,
  source,
  parsed,
  stats,
  notice,
  onReset,
  showHeader = true,
  allEntries,
  year = 'all',
  years = [],
  undated = 0,
  onYearChange,
  persona = null,
}: StatsPanelProps) {
  const { rating, activity, releases, highlights } = stats
  const heatEntries = allEntries ?? parsed.entries
  const heatYear = heatmapYear(heatEntries, year)
  const heatmap = heatYear === null ? null : buildHeatmap(heatEntries, heatYear)
  const viewings = stats.kind === 'diary' || stats.kind === 'reviews'

  const filmsDetail = viewings
    ? [
        stats.totalEntries !== stats.uniqueFilms ? plural(stats.totalEntries, 'diary entry', 'diary entries') : null,
        stats.rewatchCount ? plural(stats.rewatchCount, 'rewatch', 'rewatches') : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'unique films logged'
    : 'unique films'

  const highlightTitle =
    highlights.mode === 'top-rated' ? 'Top rated' : highlights.mode === 'recent' ? 'Most recently watched' : 'Last in your file'

  const activityLabel =
    activity?.source === 'watched-date' ? 'by the date you watched' : activity?.source === 'mixed' ? 'by the date you watched or logged' : 'by the date you logged'

  return (
    <section className="space-y-6">
      {showHeader && (
      <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
            Preview · {KIND_LABELS[stats.kind]}
            {source === 'sample' && ' · sample data'}
          </p>
          <h1 className="mt-2 truncate font-serif text-3xl tracking-tight sm:text-4xl" title={fileName}>
            {fileName}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {plural(parsed.entries.length, 'row')} read
            {parsed.skippedRows > 0 && (
              <>
                {' '}
                · {plural(parsed.skippedRows, 'row')} skipped because {parsed.skippedRows === 1 ? 'it was' : 'they were'} empty or
                malformed
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="shrink-0 self-start rounded-full border border-ink px-5 py-2.5 text-sm font-medium transition hover:bg-ink hover:text-paper focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/20 sm:self-auto"
        >
          Use another file
        </button>
      </header>
      )}

      {notice && (
        <p role="status" className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-muted">
          {notice}
        </p>
      )}

      {onYearChange && years.length > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Showing</span>
          <YearFilter years={years} value={year} onChange={onYearChange} undated={undated} label="Year filter for stats" compact />
        </div>
      )}

      {parsed.merge && year === 'all' && (
        <p className="text-sm text-muted">
          Full archive from {parsed.merge.files.join(', ')}: {plural(parsed.merge.diaryEntries, 'diary entry', 'diary entries')}
          {parsed.merge.addedFromRatings > 0 && <>, {plural(parsed.merge.addedFromRatings, 'film')} only rated</>}
          {parsed.merge.addedFromWatched > 0 && <>, {plural(parsed.merge.addedFromWatched, 'film')} only marked as watched</>}
          {parsed.merge.ratingsFilled > 0 && <>; {plural(parsed.merge.ratingsFilled, 'diary film')} took {parsed.merge.ratingsFilled === 1 ? 'its' : 'their'} rating from ratings.csv</>}.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Films watched" value={formatNumber(stats.uniqueFilms)} detail={filmsDetail} />
        {rating && (
          <StatCard
            label="Average rating"
            value={
              <>
                {rating.average.toFixed(2)}
                <span className="ml-1 align-top text-2xl text-accent">★</span>
              </>
            }
            detail={`from ${plural(rating.ratedCount, 'rating')}`}
          />
        )}
        {activity && (
          <>
            <StatCard
              label="Most active year"
              value={activity.mostActiveYear.year}
              detail={plural(activity.mostActiveYear.count, 'film')}
            />
            <StatCard
              label="Most active month"
              value={<span className="text-3xl sm:text-4xl">{activity.mostActiveMonth.label}</span>}
              detail={plural(activity.mostActiveMonth.count, 'film')}
            />
          </>
        )}
        {releases && !rating && (
          <StatCard label="Favourite decade" value={releases.topDecade.label} detail={plural(releases.topDecade.count, 'film')} />
        )}
      </div>

      {persona && stats.uniqueFilms > 0 && (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5 sm:flex-row sm:items-center sm:p-6" data-testid="persona-card">
          <div
            className="inline-flex shrink-0 -rotate-3 flex-col self-start rounded-md border-[3px] border-accent px-4 py-2.5 text-accent shadow-[inset_0_0_0_5px_var(--color-card),inset_0_0_0_6.5px_var(--color-accent)] sm:self-center"
            aria-hidden="true"
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.2em]">Cinephile persona</span>
            <span className="font-serif text-3xl leading-none">{persona.name}</span>
          </div>
          <div className="min-w-0">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Your Cinephile Persona{year !== 'all' ? ` in ${year}` : ''}</h2>
            <p className="mt-1 font-serif text-2xl leading-tight text-ink">
              {persona.name} <span className="text-muted">· {persona.tagline}</span>
            </p>
            <p className="mt-1 text-sm text-muted">{persona.reason || 'No one habit stands out yet, so you get the open-minded one.'}</p>
          </div>
        </section>
      )}

      {heatmap && (
        <Card title={`Watching activity, ${heatmap.year}`}>
          <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <span>
              <span className="font-serif text-2xl text-ink">{formatNumber(heatmap.total)}</span> <span className="text-muted">{heatmap.total === 1 ? 'film' : 'films'}</span>
            </span>
            <span>
              <span className="font-serif text-2xl text-ink">{formatNumber(heatmap.activeDays)}</span>{' '}
              <span className="text-muted">{heatmap.activeDays === 1 ? 'day' : 'days'} with a film</span>
            </span>
            <span>
              <span className="font-serif text-2xl text-ink">{formatNumber(heatmap.longestStreak)}</span>{' '}
              <span className="text-muted">{heatmap.longestStreak === 1 ? 'day' : 'days'} longest streak</span>
            </span>
            {heatmap.busiestDay && heatmap.busiestDay.count > 1 && (
              <span className="text-muted">
                Busiest day: {shortDate(heatmap.busiestDay.iso)} ({heatmap.busiestDay.count} films)
              </span>
            )}
          </div>
          <Heatmap
            data={heatmap}
            caption={
              year === 'all'
                ? `${heatmap.year} is your latest year with dates. Pick a year above to see another.`
                : `Each square is a day in ${heatmap.year}, ${activityLabel}.`
            }
          />
        </Card>
      )}

      {!rating && (
        <p className="text-sm text-muted">
          {parsed.columns.rating
            ? 'This file has a Rating column but no ratings in it, so rating stats are hidden.'
            : 'This file has no ratings, so rating stats are hidden. Upload ratings.csv or diary.csv to include them.'}
        </p>
      )}
      {!activity && <p className="text-sm text-muted">This file has no dates, so activity stats are hidden.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={highlightTitle}>
          <ol className="divide-y divide-line">
            {highlights.films.slice(0, 10).map((film, i) => (
              <li key={`${film.name}-${film.year}-${i}`} className="flex items-baseline gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="w-5 shrink-0 font-mono text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-serif text-lg leading-snug text-ink">{film.name}</span>
                  {film.year && <span className="ml-2 text-sm text-muted">{film.year}</span>}
                </span>
                <span className="shrink-0 text-right text-sm">
                  {highlights.mode === 'top-rated' ? (
                    <span className="tracking-wider text-accent" aria-label={`${film.rating} stars`}>
                      {stars(film.rating)}
                    </span>
                  ) : (
                    <span className="text-muted">{shortDate(film.date)}</span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </Card>

        <Card title="Release decades">
          {releases ? (
            <div className="space-y-6">
              <BarList
                caption="Films by release decade"
                data={releases.decades.map((d) => ({
                  key: d.decade,
                  label: d.label,
                  value: d.count,
                  highlight: d.decade === releases.topDecade.decade,
                }))}
              />
              <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
                <div className="min-w-0">
                  <dt className="text-muted">Oldest</dt>
                  <dd className="mt-0.5 truncate font-serif text-base" title={releases.oldest.name}>
                    {releases.oldest.name} <span className="text-muted">{releases.oldest.year}</span>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted">Newest</dt>
                  <dd className="mt-0.5 truncate font-serif text-base" title={releases.newest.name}>
                    {releases.newest.name} <span className="text-muted">{releases.newest.year}</span>
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted">Most watched release years</dt>
                  <dd className="mt-1 flex flex-wrap gap-2">
                    {releases.topYears.map((y) => (
                      <span key={y.year} className="rounded-full border border-line px-2.5 py-0.5 font-mono text-xs">
                        {y.year} <span className="text-muted">· {y.count}</span>
                      </span>
                    ))}
                  </dd>
                </div>
              </dl>
              {releases.unknownCount > 0 && (
                <p className="text-xs text-muted">{plural(releases.unknownCount, 'film')} had no release year.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">This file has no release years, so there is no decade breakdown.</p>
          )}
        </Card>
      </div>

      {(activity || rating) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {activity && (
            <Card title={`Activity, ${activityLabel}`}>
              <div className="space-y-6">
                <ColumnChart
                  caption="Films by month of the year"
                  compactLabels
                  data={activity.byMonthOfYear.map((m) => ({
                    key: m.month,
                    label: m.label.slice(0, 3),
                    value: m.count,
                  }))}
                />
                {activity.byYear.length > 1 && (
                  <BarList
                    caption="Films by year"
                    data={activity.byYear.map((y) => ({
                      key: y.year,
                      label: String(y.year),
                      value: y.count,
                      highlight: y.year === activity.mostActiveYear.year,
                    }))}
                  />
                )}
              </div>
            </Card>
          )}
          {rating && (
            <Card title="Ratings">
              <ColumnChart
                caption="Number of films at each rating"
                data={rating.distribution.map((d) => ({
                  key: d.rating,
                  label: d.rating % 1 === 0 ? `${d.rating}★` : String(d.rating),
                  value: d.count,
                  highlight: d.count > 0 && d.count === Math.max(...rating.distribution.map((x) => x.count)),
                }))}
              />
            </Card>
          )}
        </div>
      )}

      <PrivacyNote />
    </section>
  )
}
