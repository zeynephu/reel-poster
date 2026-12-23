import { useEffect, useRef, type CSSProperties } from 'react'
import { shortDate, plural } from '../lib/format'
import type { Heatmap as HeatmapData } from '../lib/heatmap'

const WEEKDAYS = ['Mon', '', 'Wed', '', 'Fri', '', '']
/** Fill strength for levels 0-4, mixed from the accent colour. */
const MIX = [0, 38, 58, 78, 100]

function cellStyle(level: number): CSSProperties {
  return level === 0
    ? { background: 'color-mix(in srgb, var(--color-line) 70%, var(--color-card))' }
    : { background: `color-mix(in srgb, var(--color-accent) ${MIX[level]}%, var(--color-card))` }
}

/** A GitHub-style calendar of one year: a square per day, darker on days with more films. */
export function Heatmap({ data, caption }: { data: HeatmapData; caption: string }) {
  const { weeks, months, levels } = data
  const scroller = useRef<HTMLDivElement>(null)
  // On narrow screens the calendar scrolls sideways: start at the latest week with a film.
  useEffect(() => {
    const el = scroller.current
    if (!el || el.scrollWidth <= el.clientWidth) return
    let last = -1
    weeks.forEach((week, w) => {
      if (week.some((d) => d && d.count > 0)) last = w
    })
    const ratio = last < 0 ? 1 : (last + 1) / weeks.length
    el.scrollLeft = Math.max(0, el.scrollWidth * ratio - el.clientWidth)
  }, [weeks])
  return (
    <figure className="m-0">
      <div ref={scroller} className="overflow-x-auto pb-1" tabIndex={0} role="group" aria-label={caption}>
        <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `auto repeat(${weeks.length}, 12px)`, gridTemplateRows: 'auto repeat(7, 12px)' }}>
          <span />
          {weeks.map((_, w) => {
            const month = months.find((m) => m.week === w)
            return (
              <span key={`m${w}`} className="relative h-4 font-mono text-[10px] leading-4 text-muted" aria-hidden="true">
                {month && <span className="absolute left-0 top-0 whitespace-nowrap">{month.label}</span>}
              </span>
            )
          })}
          {Array.from({ length: 7 }, (_, d) => (
            <FragmentRow key={d} weekday={d} weeks={weeks} />
          ))}
        </div>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>{caption}</span>
        <span className="flex items-center gap-1.5" aria-label="From fewer to more films a day">
          Less
          {[0, 1, 2, 3, 4].map((level) => (
            <span key={level} className="h-3 w-3 rounded-[3px]" style={cellStyle(level)} title={level === 0 ? 'No films' : `${levels[level - 1]}+ ${levels[level - 1] === 1 ? 'film' : 'films'}`} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  )
}

function FragmentRow({ weekday, weeks }: { weekday: number; weeks: HeatmapData['weeks'] }) {
  return (
    <>
      <span className="pr-1.5 font-mono text-[10px] leading-3 text-muted" aria-hidden="true">
        {WEEKDAYS[weekday]}
      </span>
      {weeks.map((week, w) => {
        const day = week[weekday]
        if (!day) return <span key={w} />
        const label = `${shortDate(day.iso)}: ${day.count === 0 ? 'no films' : plural(day.count, 'film')}`
        return <span key={w} className="h-3 w-3 rounded-[3px]" style={cellStyle(day.level)} title={label} aria-hidden="true" data-level={day.level} data-testid="heat-cell" />
      })}
    </>
  )
}
