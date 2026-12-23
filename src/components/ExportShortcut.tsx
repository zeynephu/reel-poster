/** Letterboxd's own data export page. Opening it sends nothing from this app; it is a plain link. */
export const LETTERBOXD_EXPORT_URL = 'https://letterboxd.com/settings/data/'

export const EXPORT_SHORTCUT_NOTE =
  'Opens your Letterboxd settings in a new tab. Sign in if asked, tap Export your data, and the .zip downloads in one tap, even on your phone. Then come back here and drop it in.'

/** "Open Letterboxd Export Page →", a prominent external link, with an optional reassuring note under it. */
export function ExportShortcut({ note = true, centered = false, className = '' }: { note?: boolean; centered?: boolean; className?: string }) {
  const align = centered ? 'items-center text-center' : 'items-start text-left'
  return (
    <div className={`flex flex-col gap-2 ${align} ${className}`}>
      <a
        href={LETTERBOXD_EXPORT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30"
      >
        Open Letterboxd Export Page <span aria-hidden="true">→</span>
        <span className="sr-only"> (opens letterboxd.com in a new tab)</span>
      </a>
      {note && <p className="max-w-sm text-xs leading-relaxed text-muted">{EXPORT_SHORTCUT_NOTE}</p>}
    </div>
  )
}
