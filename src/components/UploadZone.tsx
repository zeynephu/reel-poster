import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { ExportShortcut } from './ExportShortcut'

/** File types the pickers offer: CSVs and the whole export ZIP. */
export const UPLOAD_ACCEPT = '.csv,.zip,text/csv,application/zip,application/x-zip-compressed'

interface UploadZoneProps {
  onFiles: (files: File[]) => void
  busy: boolean
}

export function UploadZone({ onFiles, busy }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)

  const openPicker = () => {
    if (!busy) inputRef.current?.click()
  }

  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

  const onDragEnter = (e: DragEvent) => {
    if (!hasFiles(e)) return
    e.preventDefault()
    dragDepth.current++
    setDragging(true)
  }

  const onDragLeave = (e: DragEvent) => {
    if (!hasFiles(e)) return
    e.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragging(false)
  }

  const onDragOver = (e: DragEvent) => {
    if (!hasFiles(e)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = busy ? 'none' : 'copy'
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    if (busy) return
    const files = Array.from(e.dataTransfer?.files ?? [])
    if (files.length > 0) onFiles(files)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openPicker()
    }
  }

  return (
    // The dashed area takes drops anywhere inside it; the part that opens the file picker is its own button,
    // so the Letterboxd link below it is never nested inside a button.
    <div
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
      data-testid="upload-area"
      className={[
        'group relative rounded-2xl border-2 border-dashed transition',
        dragging ? 'border-accent bg-accent-soft/70' : 'border-line bg-card hover:border-ink/40',
      ].join(' ')}
    >
      <div
        role="button"
        tabIndex={busy ? -1 : 0}
        aria-disabled={busy}
        aria-label="Upload a Letterboxd CSV file or the whole export ZIP. Drop it here or press Enter to browse."
        onClick={openPicker}
        onKeyDown={onKeyDown}
        className={[
          'relative flex min-h-52 cursor-pointer flex-col items-center justify-center gap-4 rounded-t-2xl px-6 pb-6 pt-10 text-center transition',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/25',
          busy ? 'cursor-wait opacity-70' : '',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept={UPLOAD_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            e.target.value = '' // let the same file be chosen again
            if (files.length > 0) onFiles(files)
          }}
        />

        <div
          className={[
            'flex h-14 w-14 items-center justify-center rounded-full border transition',
            dragging ? 'border-accent text-accent' : 'border-line text-muted group-hover:text-ink',
          ].join(' ')}
          aria-hidden="true"
        >
          {busy ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" strokeLinecap="round" />
            </svg>
          )}
        </div>

        <div className="space-y-1.5">
          <p className="font-serif text-xl text-ink sm:text-2xl">
            {busy ? 'Reading your file…' : dragging ? 'Drop it here' : 'Drop your Letterboxd CSV or .zip'}
          </p>
          <p className="text-sm text-muted">
            or <span className="font-medium text-ink underline decoration-line underline-offset-4 group-hover:decoration-ink">browse your files</span>
          </p>
        </div>

        <p className="max-w-xs text-xs text-muted">
          Drop diary.csv, ratings.csv or watched.csv, or the whole export .zip straight from Letterboxd. We'll find the right file.
        </p>
      </div>

      <div className="mx-4 flex justify-center border-t border-dashed border-line px-2 pb-5 pt-4">
        <ExportShortcut centered />
      </div>
    </div>
  )
}
