import { formatNumber } from '../lib/format'

export interface BarDatum {
  key: string | number
  label: string
  value: number
  highlight?: boolean
}

/** Vertical bars. Labels sit under each bar; values show on hover and to screen readers. */
export function ColumnChart({ data, caption, compactLabels = false }: { data: BarDatum[]; caption: string; compactLabels?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <figure>
      <div className="flex h-36 items-end gap-1 sm:gap-1.5" role="list" aria-label={caption}>
        {data.map((d) => (
          <div
            key={d.key}
            role="listitem"
            aria-label={`${d.label}: ${formatNumber(d.value)}`}
            title={`${d.label}: ${formatNumber(d.value)}`}
            className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-[10px] tabular-nums text-muted opacity-0 transition group-hover:opacity-100" aria-hidden="true">
              {d.value > 0 ? formatNumber(d.value) : ''}
            </span>
            <div
              className={`w-full rounded-t-sm transition ${d.highlight ? 'bg-accent' : 'bg-ink/80 group-hover:bg-ink'}`}
              style={{ height: `${d.value === 0 ? 0 : Math.max(3, (d.value / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1 border-t border-line pt-2 sm:gap-1.5" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.key} className="min-w-0 flex-1 truncate text-center font-mono text-[10px] text-muted">
            {compactLabels && data.length > 8 && i % 2 === 1 ? '' : d.label}
          </span>
        ))}
      </div>
    </figure>
  )
}

/** Horizontal bars with the value at the end of each row. */
export function BarList({ data, caption }: { data: BarDatum[]; caption: string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="space-y-2" aria-label={caption}>
      {data.map((d) => (
        <li key={d.key} className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-3 text-sm">
          <span className="font-mono text-xs text-muted">{d.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-line/60">
            <span
              className={`block h-full rounded-full ${d.highlight ? 'bg-accent' : 'bg-ink/80'}`}
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </span>
          <span className="text-right tabular-nums text-ink">{formatNumber(d.value)}</span>
        </li>
      ))}
    </ul>
  )
}
