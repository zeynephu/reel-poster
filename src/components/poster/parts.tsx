import { useId } from 'react'
import type { Persona } from '../../lib/persona'
import { barcodeBars, starSlots } from '../../lib/poster'

const STAR_PATH = 'M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z'

export function Stars({ rating }: { rating: number | null }) {
  const clipId = `half-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <span className="pp-stars" role="img" aria-label={rating === null ? 'Not rated' : `${rating} out of 5 stars`}>
      {starSlots(rating).map((slot, i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true">
          {slot === 'half' && (
            <defs>
              <clipPath id={clipId}>
                <rect x="0" y="0" width="12" height="24" />
              </clipPath>
            </defs>
          )}
          <path d={STAR_PATH} fill="currentColor" opacity={0.22} />
          {slot !== 'empty' && <path d={STAR_PATH} fill="currentColor" clipPath={slot === 'half' ? `url(#${clipId})` : undefined} />}
        </svg>
      ))}
    </span>
  )
}

/** The Cinephile Persona as a rubber stamp. Its size and colours come from the layout's CSS. */
export function PersonaStamp({ persona, className = '' }: { persona: Persona; className?: string }) {
  return (
    <div className={`pp-persona ${className}`} data-testid="persona-stamp" data-persona={persona.id} aria-label={`Cinephile persona: ${persona.name}`}>
      <span className="pp-persona-kicker">Cinephile persona</span>
      <span className="pp-persona-name">{persona.name}</span>
      <span className="pp-persona-tag">{persona.tagline}</span>
    </div>
  )
}

/** A decorative barcode drawn as SVG bars, so it stays crisp at any export size. */
export function Barcode({ seed, vertical = false, className = '' }: { seed: string; vertical?: boolean; className?: string }) {
  const units = 120
  const bars = barcodeBars(seed, units)
  return (
    <svg
      className={`pp-barcode ${className}`}
      viewBox={vertical ? `0 0 40 ${units}` : `0 0 ${units} 40`}
      preserveAspectRatio="none"
      aria-hidden="true"
      data-testid="barcode"
    >
      {bars.map((b) =>
        vertical ? <rect key={b.x} x={0} y={b.x} width={40} height={b.w} fill="currentColor" /> : <rect key={b.x} x={b.x} y={0} width={b.w} height={40} fill="currentColor" />,
      )}
    </svg>
  )
}

/** A rating as five dots, full, half or empty, for the receipt's "price" column. */
export function Dots({ rating }: { rating: number | null }) {
  return (
    <span className="pp-dots" role="img" aria-label={rating === null ? 'Not rated' : `${rating} out of 5`}>
      {starSlots(rating).map((slot, i) => (
        <svg key={i} viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
          {slot === 'full' && <circle cx="10" cy="10" r="8" fill="currentColor" />}
          {slot === 'half' && <path d="M10 2a8 8 0 0 0 0 16z" fill="currentColor" />}
        </svg>
      ))}
    </span>
  )
}
