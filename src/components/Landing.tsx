import type { ParseErrorInfo } from '../lib/types'
import type { SampleShape } from '../lib/sampleData'
import { HelpButton } from './HelpModal'
import { UploadZone } from './UploadZone'

interface LandingProps {
  busy: boolean
  error: ParseErrorInfo | null
  notice: string | null
  onFiles: (files: File[]) => void
  onSample: (shape: SampleShape) => void
  onDismissError: () => void
}

export function Landing({ busy, error, notice, onFiles, onSample, onDismissError }: LandingProps) {
  return (
    <section className="grid items-start gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
      <div className="pt-2 lg:pt-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">Your year in film</p>
        <h1 className="mt-4 font-serif text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-6xl">
          Turn your Letterboxd history into a poster.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
          Upload your Letterboxd export, as a CSV or the whole .zip, then design a story or poster print from what you watched, how
          you rated it and which decades you love.
        </p>

        <ol className="mt-8 hidden max-w-md space-y-3 text-sm text-muted sm:block">
          {[
            'On Letterboxd, open Settings, then Data, then Export your data.',
            'Drop the .zip you get straight here. No need to unzip it.',
            'Or unzip it and drop diary.csv, which gives the richest poster.',
          ].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="font-mono text-xs text-ink/60">{String(i + 1).padStart(2, '0')}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-4">
        <UploadZone onFiles={onFiles} busy={busy} />
        <div className="-mt-1 flex justify-center sm:justify-start">
          <HelpButton />
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm">
            <span aria-hidden="true" className="mt-0.5 font-serif text-lg leading-none text-accent">!</span>
            <div className="flex-1">
              <p className="font-medium text-ink">{error.title}</p>
              <p className="mt-0.5 text-ink/75">{error.message}</p>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="rounded px-1 text-ink/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}
        {notice && !error && (
          <p role="status" className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-muted">
            {notice}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={busy}
            onClick={() => onSample('diary')}
            className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/20 disabled:opacity-50"
          >
            Try with Sample Data
          </button>
          <p className="text-center text-xs text-muted sm:text-right">
            Other shapes:{' '}
            <button type="button" disabled={busy} onClick={() => onSample('ratings')} className="underline underline-offset-4 hover:text-ink">
              ratings
            </button>{' '}
            ·{' '}
            <button type="button" disabled={busy} onClick={() => onSample('watched')} className="underline underline-offset-4 hover:text-ink">
              watched
            </button>
          </p>
        </div>

        <PrivacyNote />
      </div>
    </section>
  )
}

export function PrivacyNote() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line px-4 py-3">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />
      </svg>
      <p className="text-sm text-muted">
        <span className="font-medium text-ink">Your data never leaves your browser.</span> Files are read on this
        device only. Nothing is uploaded, stored or tracked.
      </p>
    </div>
  )
}
