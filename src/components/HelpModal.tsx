import { useRef, useState, type RefObject } from 'react'
import { ExportShortcut } from './ExportShortcut'
import { MobileGuide } from './guide/MobileGuide'
import { Modal } from './Modal'

const FILES: { name: string; gives: string }[] = [
  { name: 'diary.csv', gives: 'Watch dates, ratings and rewatches. Every section of the poster fills in.' },
  { name: 'ratings.csv', gives: 'Your star ratings, but no watch dates.' },
  { name: 'watched.csv', gives: 'Every film you marked as watched, with no ratings.' },
]

/** The "How do I get my CSV?" link and its dialog. */
export function HelpButton({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-1.5 text-sm text-ink underline decoration-line underline-offset-4 hover:decoration-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${className}`}
      >
        <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-semibold no-underline">
          ?
        </span>
        How do I get my CSV?
      </button>
      <HelpModal open={open} onClose={() => setOpen(false)} returnFocusRef={buttonRef} />
    </>
  )
}

export function HelpModal({ open, onClose, returnFocusRef }: { open: boolean; onClose: () => void; returnFocusRef?: RefObject<HTMLElement | null> }) {
  return (
    <Modal open={open} title="How do I get my CSV?" onClose={onClose} returnFocusRef={returnFocusRef}>
      <div className="space-y-5 text-sm leading-relaxed text-ink/85">
        <ExportShortcut />

        <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-ink">
          <span className="font-semibold">Tip: diary.csv gives the best results.</span> It has the date you watched each film, your
          rating and your rewatches, so every chart on the poster fills in.
        </p>

        <ol className="space-y-3">
          {[
            <>
              Sign in on the Letterboxd website (a phone browser works too), then open <b>Settings</b>, then <b>Data</b>, then{' '}
              <b>Export your data</b>.
            </>,
            <>Letterboxd downloads a .zip file named after your username and the date.</>,
            <>
              <b>Drop the whole .zip here.</b> We open it in your browser and pick diary.csv for you. You can also unzip it yourself and
              drop diary.csv.
            </>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="font-mono text-xs leading-6 text-ink/60">{String(i + 1).padStart(2, '0')}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <MobileGuide />

        <div>
          <p className="mb-2 font-semibold text-ink">Which file does what</p>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {FILES.map((f) => (
              <li key={f.name} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-4">
                <span className="w-24 shrink-0 font-mono text-xs leading-6 text-ink">{f.name}</span>
                <span className="text-muted">{f.gives}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">If your diary is empty, we fall back to ratings.csv, then watched.csv.</p>
        </div>

        <p className="text-xs text-muted">
          On an iPhone, the export lands in the Files app under Downloads. Tap the upload area and choose it from there.
        </p>

        <p className="text-xs text-muted">Your file is read on this device only. Nothing is uploaded.</p>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/20"
        >
          Got it
        </button>
      </div>
    </Modal>
  )
}
