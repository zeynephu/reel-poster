import { useCallback, useReducer, useRef, useState } from 'react'
import { Landing, type LandingMode } from './components/Landing'
import { Workspace } from './components/Workspace'
import { appReducer, initialState, type DataSource } from './lib/appState'
import { computeStats } from './lib/computeStats'
import { parseLetterboxdCsv } from './lib/parseLetterboxd'
import { buildQuickExport, emptyQuickInput, type QuickInput } from './lib/quickMode'
import { quickTitle, type PosterDesign } from './lib/poster'
import { chooseDroppedFile, exportCsvsAmong, mergedNotice, readExportCsvs, readExportFile, zipNotice, type ReadOutcome } from './lib/readExportFile'
import { getSampleCsv, SAMPLE_FILE_NAMES, type SampleShape } from './lib/sampleData'


export default function App() {
  const [state, dispatch] = useReducer(appReducer, initialState)
  const requestCounter = useRef(0)
  // Format, theme, accent and watermark carry over when you swap files.
  const [design, setDesign] = useState<PosterDesign | null>(null)
  // Quick Mode: the landing shows its form, and the films typed so far survive a trip to the poster and back.
  const [landingMode, setLandingMode] = useState<LandingMode>('upload')
  const [quickDraft, setQuickDraft] = useState<QuickInput>(emptyQuickInput)

  const load = useCallback(async (fileName: string, source: DataSource, read: () => Promise<ReadOutcome>, notice: string | null = null) => {
    const requestId = ++requestCounter.current
    dispatch({ type: 'load-start', fileName, requestId })
    let outcome: ReadOutcome
    try {
      outcome = await read()
    } catch {
      outcome = parseLetterboxdCsv('') // falls back to the friendly "empty file" message
    }
    if (!outcome.ok) {
      dispatch({ type: 'load-error', requestId, error: outcome.error })
      return
    }
    const shownName = outcome.merged ? (outcome.merged.source ?? 'Letterboxd archive') : (outcome.picked?.name ?? fileName)
    const message = [outcome.picked ? zipNotice(outcome.picked) : mergedNotice(outcome), notice].filter(Boolean).join(' ') || null
    dispatch({ type: 'load-success', requestId, fileName: shownName, source, parsed: outcome.data, stats: computeStats(outcome.data), notice: message })
  }, [])

  const onFiles = useCallback(
    (files: File[]) => {
      if (files.length === 0) return
      // diary.csv, ratings.csv and watched.csv dropped together are merged, like the whole export ZIP.
      if (exportCsvsAmong(files).length > 1) {
        void load('Letterboxd archive', 'upload', () => readExportCsvs(files))
        return
      }
      // Otherwise one file is used: diary.csv, then ratings.csv, then watched.csv, then any CSV or ZIP.
      const file = chooseDroppedFile(files)
      const notice = files.length > 1 ? `You dropped ${files.length} files, so only ${file.name} is shown.` : null
      void load(file.name, 'upload', () => readExportFile(file), notice)
    },
    [load],
  )

  const onSample = useCallback(
    (shape: SampleShape) => {
      void load(SAMPLE_FILE_NAMES[shape], 'sample', async () => parseLetterboxdCsv(getSampleCsv(shape)))
    },
    [load],
  )

  const onQuickSubmit = useCallback(
    (draft: QuickInput) => {
      const parsed = buildQuickExport(draft)
      void load(quickTitle(parsed.quick?.handle ?? '', parsed.entries.length), 'quick', async () => ({ ok: true, data: parsed }))
    },
    [load],
  )

  const reset = useCallback(() => {
    requestCounter.current++
    setLandingMode('upload')
    setQuickDraft(emptyQuickInput())
    dispatch({ type: 'reset' })
  }, [])

  /** "Edit films": back to the Quick Mode form, with the films as they were typed. */
  const editQuick = useCallback(() => {
    requestCounter.current++
    setLandingMode('quick')
    dispatch({ type: 'reset' })
  }, [])

  const dismissReplaceError = useCallback(() => dispatch({ type: 'dismiss-replace-error' }), [])

  const width = state.status === 'ready' ? 'max-w-[1440px]' : 'max-w-6xl'

  return (
    <div className="flex min-h-dvh flex-col">
      <header className={`mx-auto flex w-full ${width} items-center justify-between px-5 py-5 sm:px-8`}>
        <button type="button" onClick={reset} className="font-serif text-lg tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
          Reel<span className="text-accent">/</span>Poster
        </button>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
          Runs in your browser · no uploads
        </span>
      </header>

      <main className={`mx-auto w-full ${width} flex-1 px-4 pb-16 sm:px-8 ${state.status === 'ready' ? 'pt-2' : 'pt-4 sm:pt-10'}`}>
        {state.status === 'ready' ? (
          <Workspace
            key={state.loadId}
            fileName={state.fileName}
            source={state.source}
            parsed={state.parsed}
            stats={state.stats}
            notice={state.notice}
            replacing={state.pending?.fileName ?? null}
            replaceError={state.replaceError}
            initialDesign={design}
            onDesignChange={setDesign}
            onFiles={onFiles}
            onDismissReplaceError={dismissReplaceError}
            onReset={reset}
            onEditQuick={editQuick}
          />
        ) : (
          <Landing
            busy={state.status === 'loading'}
            error={state.status === 'idle' ? state.error : null}
            notice={state.status === 'idle' ? state.notice : null}
            onFiles={onFiles}
            onSample={onSample}
            onDismissError={reset}
            mode={landingMode}
            onModeChange={setLandingMode}
            quickDraft={quickDraft}
            onQuickDraftChange={setQuickDraft}
            onQuickSubmit={onQuickSubmit}
          />
        )}
      </main>

      <footer className={`mx-auto w-full ${width} px-5 py-6 text-xs text-muted sm:px-8`}>
        Not affiliated with Letterboxd. Works with the CSV files from Letterboxd's data export.
      </footer>
    </div>
  )
}
