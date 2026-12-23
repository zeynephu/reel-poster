import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react'
import type { DataSource } from '../lib/appState'
import { computeStats, type LetterboxdStats } from '../lib/computeStats'
import { KIND_LABELS, plural } from '../lib/format'
import { computePersona } from '../lib/persona'
import { defaultSubtitle, FORMATS, posterReducer, sectionAvailability, settingsWithDesign, type PosterDesign } from '../lib/poster'
import { availableYears, filterByYear, undatedCount, validYear, type YearFilter } from '../lib/yearFilter'
import type { ParsedExport, ParseErrorInfo } from '../lib/types'
import { ExportPanel } from './poster/ExportPanel'
import { PosterControls } from './poster/PosterControls'
import { PosterPreview } from './poster/PosterPreview'
import { StatsPanel } from './StatsPanel'
import { UPLOAD_ACCEPT } from './UploadZone'

interface WorkspaceProps {
  fileName: string
  source: DataSource
  parsed: ParsedExport
  stats: LetterboxdStats
  notice: string | null
  /** Name of a file being read to replace this one, if any. */
  replacing?: string | null
  replaceError?: ParseErrorInfo | null
  initialDesign?: PosterDesign | null
  onDesignChange?: (design: PosterDesign) => void
  onFiles?: (files: File[]) => void
  onDismissReplaceError?: () => void
  onReset: () => void
  /** Quick Mode: back to the form, with the films as they were typed. */
  onEditQuick?: () => void
}

/** "Upload Different CSV": picks a new CSV or ZIP without leaving the poster. */
function UploadDifferentButton({ busy, onFiles, label = 'Upload Different CSV' }: { busy: boolean; onFiles: (files: File[]) => void; label?: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={UPLOAD_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="replace-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = '' // the same file can be picked again
          if (files.length > 0) onFiles(files)
        }}
      />
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 rounded-full border border-ink px-4 py-2 text-sm font-medium transition hover:bg-ink hover:text-paper focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/20 disabled:cursor-wait disabled:opacity-60"
      >
        {busy && <span aria-hidden="true" className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
        {label}
      </button>
    </>
  )
}

type View = 'poster' | 'stats'

/** Split screen once data is loaded: controls on the left, the live poster on the right. */
export function Workspace({
  fileName,
  source,
  parsed,
  stats,
  notice,
  replacing = null,
  replaceError = null,
  initialDesign = null,
  onDesignChange,
  onFiles,
  onDismissReplaceError,
  onReset,
  onEditQuick,
}: WorkspaceProps) {
  const quick = stats.kind === 'quick'
  const [view, setView] = useState<View>('poster')
  const [settings, dispatch] = useReducer(posterReducer, null, () => settingsWithDesign(stats, initialDesign))
  const posterRef = useRef<HTMLDivElement>(null)

  const { format: dFormat, themeId, accentId, watermark, persona: personaOn } = settings
  // Remembered so the next file you load keeps this look.
  useEffect(() => {
    onDesignChange?.({ format: dFormat, themeId, accentId, watermark, persona: personaOn })
  }, [dFormat, themeId, accentId, watermark, personaOn, onDesignChange])

  // The Year Filter: the poster and All stats both show the chosen year.
  const years = useMemo(() => availableYears(parsed), [parsed])
  const undated = useMemo(() => undatedCount(parsed), [parsed])
  const year = validYear(settings.year, years)
  const viewParsed = useMemo(() => filterByYear(parsed, year), [parsed, year])
  const viewStats = useMemo(() => (year === 'all' ? stats : computeStats(viewParsed)), [year, stats, viewParsed])
  const viewSettings = year === settings.year ? settings : { ...settings, year }
  const allTimeSubtitle = defaultSubtitle(stats)
  const persona = useMemo(() => computePersona(viewStats), [viewStats])
  const setYear = (next: YearFilter) => dispatch({ type: 'set-year', year: next, allTimeSubtitle })

  const availability = sectionAvailability(viewStats)
  const format = FORMATS[settings.format]

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-serif text-2xl tracking-tight sm:text-3xl" title={fileName}>
            {fileName}
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            <span className="text-accent">
              {KIND_LABELS[stats.kind]}
              {source === 'sample' && ' · sample data'}
            </span>{' '}
            {quick ? (
              <>· {plural(stats.uniqueFilms, 'film')} picked by hand, no export needed</>
            ) : (
              <>
                · {plural(stats.uniqueFilms, 'film')} from {plural(parsed.entries.length, 'row')}
                {parsed.skippedRows > 0 && <> · {plural(parsed.skippedRows, 'row')} skipped</>}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Four films make no stats page, so Quick Mode has the poster only. */}
          {!quick && (
            <div role="tablist" aria-label="View" className="inline-flex rounded-full border border-line bg-card p-1">
              {(['poster', 'stats'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  aria-controls={`view-${v}`}
                  id={`tab-${v}`}
                  onClick={() => setView(v)}
                  className="rounded-full px-4 py-1.5 text-sm text-muted transition aria-selected:bg-ink aria-selected:text-paper focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/25"
                >
                  {v === 'poster' ? 'Poster' : 'All stats'}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {quick && onEditQuick && (
              <button
                type="button"
                onClick={onEditQuick}
                className="inline-flex items-center gap-2 rounded-full border border-ink px-4 py-2 text-sm font-medium transition hover:bg-ink hover:text-paper focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/20"
              >
                Edit films
              </button>
            )}
            {onFiles && <UploadDifferentButton busy={replacing !== null} onFiles={onFiles} label={quick ? 'Upload a CSV instead' : undefined} />}
            <button
              type="button"
              onClick={onReset}
              className="rounded-full px-2 py-2 text-sm text-muted underline decoration-line underline-offset-4 transition hover:text-ink hover:decoration-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              Start over
            </button>
          </div>
        </div>
      </header>

      {replacing && (
        <p role="status" className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-muted">
          Reading {replacing}… Your current poster stays here until it's ready.
        </p>
      )}

      {replaceError && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm">
          <span aria-hidden="true" className="mt-0.5 font-serif text-lg leading-none text-accent">
            !
          </span>
          <div className="flex-1">
            <p className="font-medium text-ink">{replaceError.title}</p>
            <p className="mt-0.5 text-ink/75">{replaceError.message} Your current poster is unchanged.</p>
          </div>
          {onDismissReplaceError && (
            <button
              type="button"
              onClick={onDismissReplaceError}
              className="rounded px-1 text-ink/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              aria-label="Dismiss message"
            >
              ×
            </button>
          )}
        </div>
      )}

      {notice && (
        <p role="status" className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-muted">
          {notice}
        </p>
      )}

      {view === 'poster' || quick ? (
        <div id="view-poster" role={quick ? undefined : 'tabpanel'} aria-labelledby={quick ? undefined : 'tab-poster'} className="grid gap-5 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] lg:items-start lg:gap-8">
          <div
            className="order-1 h-[min(72svh,calc((100vw_-_2rem)_*_var(--hr)))] w-full rounded-2xl bg-stage p-4 sm:p-6 lg:sticky lg:top-4 lg:order-2 lg:h-[calc(100dvh-12rem)] lg:min-h-[560px] lg:p-8"
            // Phones: as tall as the poster needs at full width (plus room for the caption), up to 72% of the screen.
            style={{ '--hr': String((format.height + 160) / format.width) } as CSSProperties}
          >
            <PosterPreview stats={viewStats} settings={viewSettings} posterRef={posterRef} />
          </div>
          <aside
            aria-label="Poster settings"
            className="order-2 flex min-w-0 flex-col rounded-2xl border border-line bg-card lg:sticky lg:top-4 lg:order-1 lg:h-[calc(100dvh-12rem)] lg:min-h-[560px]"
          >
            <div className="p-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
              <h2 className="mb-5 font-serif text-2xl tracking-tight">Design your poster</h2>
              <PosterControls
                settings={viewSettings}
                dispatch={dispatch}
                availability={availability}
                filmMode={viewStats.highlights.mode}
                years={years}
                undated={undated}
                allTimeSubtitle={allTimeSubtitle}
                persona={persona}
                quick={quick}
              />
            </div>
            {/* Phones: right under the preview. Larger screens: pinned to the bottom of the settings. */}
            <div className="order-first border-b border-line p-5 lg:order-none lg:border-b-0 lg:border-t">
              <ExportPanel settings={viewSettings} posterRef={posterRef} />
            </div>
          </aside>
        </div>
      ) : (
        <div id="view-stats" role="tabpanel" aria-labelledby="tab-stats">
          <StatsPanel
            fileName={fileName}
            source={source}
            parsed={viewParsed}
            stats={viewStats}
            notice={null}
            onReset={onReset}
            showHeader={false}
            allEntries={parsed.entries}
            year={year}
            years={years}
            undated={undated}
            onYearChange={setYear}
            persona={persona}
          />
        </div>
      )}
    </section>
  )
}
