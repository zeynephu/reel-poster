import { useId } from 'react'
import { plural } from '../lib/format'
import { yearLabel, type YearFilter as Year } from '../lib/yearFilter'

interface YearFilterProps {
  years: number[]
  value: Year
  onChange: (year: Year) => void
  /** Rows with no date, which only count under All Time. */
  undated?: number
  /** Shown as the group's accessible name. */
  label?: string
  compact?: boolean
}

/** "All Time" and one chip per year in the data, newest first. Works as a radio group with the keyboard. */
export function YearFilter({ years, value, onChange, undated = 0, label = 'Year', compact = false }: YearFilterProps) {
  const name = useId()
  const options: Year[] = ['all', ...years]
  return (
    <div>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={String(option)}
            className={`cursor-pointer rounded-full border border-line font-mono text-xs transition hover:border-ink/50 has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/25 ${compact ? 'px-2.5 py-1' : 'px-3 py-1.5'}`}
          >
            <input
              type="radio"
              name={name}
              value={String(option)}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
              aria-label={yearLabel(option)}
            />
            {yearLabel(option)}
          </label>
        ))}
      </div>
      {value !== 'all' && undated > 0 && (
        <p className="mt-2 text-xs text-muted">{plural(undated, 'film')} without a date only count under All Time.</p>
      )}
    </div>
  )
}
