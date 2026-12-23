import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import {
  canShareImage,
  DEFAULT_EXPORT_SCALE,
  EXPORT_SCALES,
  exportErrorMessage,
  exportFileName,
  exportPosterPng,
  exportSize,
  type ExportScale,
} from '../../lib/exportPoster'
import { accentFor, displayTitle, FORMATS, THEMES, type PosterSettings } from '../../lib/poster'
import { getHostDownloads, saveBlob } from '../../lib/saveFile'
import { Modal } from '../Modal'

interface ExportPanelProps {
  settings: PosterSettings
  posterRef: RefObject<HTMLDivElement | null>
  /** Swappable for tests. */
  render?: typeof exportPosterPng
}

type Result =
  | { kind: 'idle' }
  | { kind: 'done'; url: string; file: File; shareable: boolean; declined: boolean }
  | { kind: 'error'; message: string }

function Spinner() {
  return <span aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
}

/** "Download Poster (PNG)" with its size choice, busy state, result toast and a fallback image viewer. */
export function ExportPanel({ settings, posterRef, render = exportPosterPng }: ExportPanelProps) {
  const [scale, setScale] = useState<ExportScale>(DEFAULT_EXPORT_SCALE)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result>({ kind: 'idle' })
  const [viewerOpen, setViewerOpen] = useState(false)
  const running = useRef(false)
  const mounted = useRef(true)
  const urlRef = useRef<string | null>(null)
  const groupId = useId()
  const format = FORMATS[settings.format]

  useEffect(() => {
    mounted.current = true
    void getHostDownloads() // inside claude.ai, ask for the save capability early
    return () => {
      mounted.current = false
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  // A finished toast goes away by itself; an error stays until it's dismissed or retried.
  useEffect(() => {
    if (result.kind !== 'done' || viewerOpen) return
    const timer = setTimeout(() => setResult((r) => (r.kind === 'done' ? { kind: 'idle' } : r)), 12000)
    return () => clearTimeout(timer)
  }, [result, viewerOpen])

  const run = async () => {
    const node = posterRef.current
    if (running.current || !node) return
    running.current = true
    setBusy(true)
    setResult({ kind: 'idle' })
    // Settings at the moment of the click name the file, even if they change while it renders.
    const theme = THEMES[settings.themeId]
    const tags = [settings.year === 'all' ? '' : String(settings.year), theme.layout === 'classic' ? '' : theme.layout]
    const fileName = exportFileName(displayTitle(settings.title), format, scale, tags)
    try {
      // The templates sit on their accent colour; the classic themes on their paper.
      const background = theme.layout === 'classic' ? theme.colors.background : accentFor(settings.themeId, settings.accentId).value
      const blob = await render(node, { format, scale, background })
      if (!mounted.current) return
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      const { outcome, url } = await saveBlob(blob, fileName)
      if (!mounted.current) {
        URL.revokeObjectURL(url)
        return
      }
      urlRef.current = url
      const file = new File([blob], fileName, { type: 'image/png' })
      setResult({ kind: 'done', url, file, shareable: canShareImage(file), declined: outcome === 'declined' })
    } catch (error) {
      if (!mounted.current) return
      // Kept in the console for anyone debugging; the user gets the plain-words message.
      console.warn('Poster export failed', error)
      setResult({ kind: 'error', message: exportErrorMessage(error) })
    } finally {
      running.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const share = async (file: File) => {
    try {
      await navigator.share({ files: [file], title: displayTitle(settings.title) })
    } catch {
      // Closing the share sheet is not an error worth showing.
    }
  }

  const size = exportSize(format, scale)

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-labelledby={`${groupId}-label`} className="space-y-2">
        <p id={`${groupId}-label`} className="text-sm font-semibold text-ink">
          Image size
        </p>
        <div className="grid grid-cols-2 gap-2">
          {EXPORT_SCALES.map((option) => {
            const s = exportSize(format, option.scale)
            return (
              <label
                key={option.scale}
                title={option.hint}
                className="flex cursor-pointer flex-col rounded-xl border border-line bg-card px-3 py-2 transition hover:border-ink/40 has-[:checked]:border-ink has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-ink)] has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/25"
              >
                <input
                  type="radio"
                  name={`${groupId}-scale`}
                  className="sr-only"
                  checked={scale === option.scale}
                  disabled={busy}
                  onChange={() => setScale(option.scale)}
                />
                <span className="text-sm text-ink">{option.label}</span>
                <span className="font-mono text-[11px] text-muted">
                  {s.width} × {s.height}
                </span>
              </label>
            )
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        aria-busy={busy}
        className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/20 disabled:cursor-wait disabled:opacity-70"
      >
        {busy ? (
          <>
            <Spinner />
            Making your PNG…
          </>
        ) : (
          <>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 17v1.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V17" strokeLinecap="round" />
            </svg>
            Download Poster (PNG)
          </>
        )}
      </button>
      <p className="text-center font-mono text-[11px] text-muted">
        {format.label} · {size.width} × {size.height} px · fonts embedded
      </p>

      {result.kind !== 'idle' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4" data-testid="export-toast">
          {result.kind === 'done' ? (
            <div role="status" className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm shadow-xl">
              <span aria-hidden="true" className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{result.declined ? 'Download cancelled' : 'Your poster is ready'}</p>
                <p className="mt-0.5 break-all text-muted">{result.file.name}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  {result.shareable && (
                    <button type="button" onClick={() => void share(result.file)} className="font-medium text-ink underline underline-offset-4">
                      Save to Photos
                    </button>
                  )}
                  <button type="button" onClick={() => setViewerOpen(true)} className="text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                    {result.declined ? 'View image' : "Didn't download? View image"}
                  </button>
                </div>
              </div>
              <button type="button" aria-label="Dismiss" onClick={() => setResult({ kind: 'idle' })} className="rounded px-1 text-lg leading-none text-ink/60 hover:text-ink">
                ×
              </button>
            </div>
          ) : (
            <div role="alert" className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm shadow-xl">
              <span aria-hidden="true" className="mt-0.5 font-serif text-lg leading-none text-accent">
                !
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">Couldn't make the PNG</p>
                <p className="mt-0.5 text-ink/75">{result.message}</p>
                <button type="button" onClick={() => void run()} disabled={busy} className="mt-2 font-medium text-ink underline underline-offset-4">
                  Try again
                </button>
              </div>
              <button type="button" aria-label="Dismiss" onClick={() => setResult({ kind: 'idle' })} className="rounded px-1 text-lg leading-none text-ink/60 hover:text-ink">
                ×
              </button>
            </div>
          )}
        </div>
      )}

      <Modal open={viewerOpen && result.kind === 'done'} title="Save your poster" size="lg" onClose={() => setViewerOpen(false)}>
        {result.kind === 'done' && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Some browsers and in-app browsers block downloads. Press and hold the image (phone) or right-click it (computer) and
              choose to save it.
            </p>
            <img src={result.url} alt="Your exported poster" className="mx-auto max-h-[62dvh] w-auto rounded border border-line" />
          </div>
        )}
      </Modal>
    </div>
  )
}
