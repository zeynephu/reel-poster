import { useLayoutEffect, useRef, useState, type Ref } from 'react'
import type { LetterboxdStats } from '../../lib/computeStats'
import { fitScale, FORMATS, type PosterSettings } from '../../lib/poster'
import { Poster } from './Poster'

/** Used where layout can't be measured (tests, very old browsers). */
const FALLBACK_SCALE = 0.32

interface PosterPreviewProps {
  stats: LetterboxdStats
  settings: PosterSettings
  posterRef?: Ref<HTMLDivElement>
}

/**
 * Shows the poster at its real pixel size, scaled with a transform to fit the space it's given.
 * The poster's own layout never changes with the scale, so what you see is what will export.
 */
export function PosterPreview({ stats, settings, posterRef }: PosterPreviewProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const format = FORMATS[settings.format]

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => setBox({ width: el.clientWidth, height: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const measured = box ? fitScale(box.width, box.height, format.width, format.height) : 0
  const scale = measured > 0 ? measured : FALLBACK_SCALE

  return (
    <figure className="m-0 flex h-full w-full flex-col items-center gap-3">
      <div ref={boxRef} className="relative min-h-0 w-full flex-1">
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[3px] shadow-[0_1px_2px_rgba(0,0,0,0.08),0_18px_50px_-12px_rgba(0,0,0,0.35)] transition-[width,height] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: Math.floor(format.width * scale), height: Math.floor(format.height * scale) }}
          aria-label={`Poster preview, ${format.label}`}
          role="group"
        >
          <div style={{ width: format.width, height: format.height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <Poster ref={posterRef} stats={stats} settings={settings} />
          </div>
        </div>
      </div>
      <figcaption className="font-mono text-[11px] text-muted">
        {format.label} · {format.width} × {format.height} px · shown at {Math.round(scale * 100)}%
      </figcaption>
    </figure>
  )
}
