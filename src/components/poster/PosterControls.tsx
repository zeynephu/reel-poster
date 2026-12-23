import { useId, type Dispatch, type ReactNode } from 'react'
import {
  DEFAULT_TITLE,
  filmToggleLabel,
  FORMAT_ORDER,
  FORMATS,
  SUBTITLE_MAX,
  TEMPLATE_IDS,
  THEME_ORDER,
  THEMES,
  TITLE_MAX,
  type FilmListMode,
  type PosterAction,
  type PosterSection,
  type PosterSettings,
  type SectionAvailability,
  type ThemeSpec,
} from '../../lib/poster'
import type { Persona } from '../../lib/persona'
import type { YearFilter as Year } from '../../lib/yearFilter'
import { YearFilter } from '../YearFilter'

interface PosterControlsProps {
  settings: PosterSettings
  dispatch: Dispatch<PosterAction>
  availability: SectionAvailability
  filmMode: FilmListMode
  /** Years with dated rows, newest first. Empty when the file has no dates. */
  years?: number[]
  /** Rows with no date, which drop out of a single-year view. */
  undated?: number
  /** The subtitle All Time suggests, so a suggested subtitle can follow the year. */
  allTimeSubtitle?: string
  /** The persona the current stats give, named next to its switch. */
  persona?: Persona | null
  /** A Quick Mode Top 4: no year filter, and the hints speak of the form rather than a file. */
  quick?: boolean
}

function Group({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-3 flex w-full items-baseline justify-between gap-3 p-0">
          <span className="text-sm font-semibold text-ink">{title}</span>
          {aside && <span className="text-xs text-muted">{aside}</span>}
        </legend>
        {children}
      </fieldset>
    </div>
  )
}

const optionCard =
  'flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 transition hover:border-ink/40 has-[:checked]:border-ink has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-ink)] has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/25'

function Switch({
  label,
  hint,
  checked,
  disabled = false,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}) {
  const hintId = useId()
  return (
    <div className={`flex items-center justify-between gap-4 py-2 ${disabled ? 'opacity-55' : ''}`}>
      <div className="min-w-0">
        <p className="text-sm text-ink">{label}</p>
        {hint && (
          <p id={hintId} className="text-xs text-muted">
            {hint}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={hint ? hintId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-transparent bg-line transition aria-checked:bg-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30 disabled:cursor-not-allowed"
      >
        <span
          aria-hidden="true"
          className={`inline-block h-5 w-5 rounded-full bg-card shadow-sm transition-transform motion-reduce:transition-none ${checked ? 'translate-x-6' : 'translate-x-1'}`}
        />
      </button>
    </div>
  )
}

function TextField({
  label,
  value,
  placeholder,
  max,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  max: number
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm text-ink">
          {label}
        </label>
        <span className="font-mono text-[11px] text-muted" aria-hidden="true">
          {value.length}/{max}
        </span>
      </div>
      <input
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        maxLength={max}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-base text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 sm:text-sm"
      />
    </div>
  )
}

/** A tiny picture of each theme or template for its option card. */
function ThemeSwatch({ theme }: { theme: ThemeSpec }) {
  if (theme.layout === 'ticket') {
    return (
      <span aria-hidden="true" className="relative grid h-10 w-8 shrink-0 place-items-center overflow-hidden rounded-[3px] ring-1 ring-black/10" style={{ background: theme.accents[0].value }}>
        <span className="relative flex h-8 w-6 flex-col overflow-hidden rounded-[2px]" style={{ background: theme.colors.background }}>
          <span className="block h-1.5 w-full" style={{ background: theme.colors.ink }} />
          <span className="mx-auto mt-1 block h-[2px] w-3.5 rounded-full" style={{ background: theme.colors.ink }} />
          <span className="mt-auto mb-1.5 block border-t border-dashed" style={{ borderColor: theme.colors.muted }} />
        </span>
      </span>
    )
  }
  if (theme.layout === 'receipt') {
    return (
      <span aria-hidden="true" className="relative grid h-10 w-8 shrink-0 place-items-center overflow-hidden rounded-[3px] ring-1 ring-black/10" style={{ background: theme.accents[0].value }}>
        <span className="flex h-8 w-5 flex-col gap-[2px] px-[3px] pt-1" style={{ background: theme.colors.background }}>
          {[3, 2.5, 3, 2, 3].map((w, i) => (
            <span key={i} className="block h-[1.5px] rounded-full" style={{ width: `${w * 4}px`, background: theme.colors.ink }} />
          ))}
        </span>
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className="relative flex h-10 w-8 shrink-0 flex-col justify-end gap-[3px] overflow-hidden rounded-[3px] p-1.5 ring-1 ring-black/10"
      style={{ background: theme.colors.background }}
    >
      <span className="block h-[3px] w-4 rounded-full" style={{ background: theme.colors.ink }} />
      <span className="block h-[3px] w-3 rounded-full" style={{ background: theme.accents[0].value }} />
    </span>
  )
}

export function PosterControls({
  settings,
  dispatch,
  availability,
  filmMode,
  years = [],
  undated = 0,
  allTimeSubtitle = '',
  persona = null,
  quick = false,
}: PosterControlsProps) {
  const name = useId()
  const theme = THEMES[settings.themeId]
  const currentAccent = theme.accents.find((a) => a.id === settings.accentId) ?? theme.accents[0]

  const setSection = (section: PosterSection) => (on: boolean) => dispatch({ type: 'set-section', section, on, availability })

  return (
    <div className="space-y-5">
      {!quick && (
        <Group title="Year" aside={years.length === 0 ? 'No dates in this file' : undefined}>
          {years.length > 0 ? (
            <YearFilter
              years={years}
              value={settings.year}
              undated={undated}
              label="Year filter"
              onChange={(year: Year) => dispatch({ type: 'set-year', year, allTimeSubtitle })}
            />
          ) : (
            <p className="text-xs text-muted">This file has no watch dates, so the poster covers All Time.</p>
          )}
        </Group>
      )}

      <Group title="Format">
        <div className="grid grid-cols-2 gap-2">
          {FORMAT_ORDER.map((id) => {
            const f = FORMATS[id]
            return (
              <label key={id} className={optionCard}>
                <input
                  type="radio"
                  name={`${name}-format`}
                  value={id}
                  checked={settings.format === id}
                  onChange={() => dispatch({ type: 'set-format', format: id })}
                  className="sr-only"
                  aria-label={`${f.label} ${f.description}`}
                />
                <span
                  aria-hidden="true"
                  className="shrink-0 rounded-[3px] border-[1.5px] border-ink/70"
                  style={{ width: 22 * (f.width / f.height), height: 22 }}
                />
                <span className="min-w-0">
                  <span className="block font-mono text-sm text-ink">{f.label}</span>
                  <span className="block truncate text-xs text-muted">{f.description}</span>
                </span>
              </label>
            )
          })}
        </div>
      </Group>

      <Group title="Theme">
        <div className="grid grid-cols-1 gap-2">
          {THEME_ORDER.map((id) => {
            const t = THEMES[id]
            const isNew = TEMPLATE_IDS.includes(id)
            return (
              <label key={id} className={optionCard}>
                <input
                  type="radio"
                  name={`${name}-theme`}
                  value={id}
                  checked={settings.themeId === id}
                  onChange={() => dispatch({ type: 'set-theme', themeId: id })}
                  className="sr-only"
                  aria-label={t.name}
                />
                <ThemeSwatch theme={t} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="block font-serif text-lg leading-tight text-ink">{t.name}</span>
                    {isNew && (
                      <span className="rounded-full bg-accent-soft px-1.5 py-px font-mono text-[10px] uppercase tracking-wider text-accent">New</span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-muted">{t.blurb}</span>
                </span>
              </label>
            )
          })}
        </div>
      </Group>

      <Group title={theme.layout === 'classic' ? 'Accent' : 'Colour'} aside={currentAccent.name}>
        <div className="flex flex-wrap gap-2.5">
          {theme.accents.map((a) => (
            <label
              key={a.id}
              title={a.name}
              className="relative grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-line transition has-[:checked]:border-ink has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/25"
            >
              <input
                type="radio"
                name={`${name}-accent`}
                value={a.id}
                checked={settings.accentId === a.id}
                onChange={() => dispatch({ type: 'set-accent', accentId: a.id })}
                className="sr-only"
                aria-label={a.name}
              />
              <span aria-hidden="true" className="h-8 w-8 rounded-full ring-1 ring-black/10" style={{ background: a.value }} />
            </label>
          ))}
        </div>
      </Group>

      <Group title="Text">
        <div className="space-y-3">
          <TextField
            label="Title"
            value={settings.title}
            placeholder={DEFAULT_TITLE}
            max={TITLE_MAX}
            onChange={(title) => dispatch({ type: 'set-title', title })}
          />
          <TextField
            label="Subtitle (optional)"
            value={settings.subtitle}
            placeholder="@username or 2025"
            max={SUBTITLE_MAX}
            onChange={(subtitle) => dispatch({ type: 'set-subtitle', subtitle })}
          />
        </div>
      </Group>

      <Group title="Sections">
        <div className="divide-y divide-line">
          <Switch
            label="Average rating badge"
            hint={availability.rating ? undefined : quick ? 'Rate a film in the form to show this' : 'This file has no ratings'}
            checked={settings.sections.rating && availability.rating}
            disabled={!availability.rating}
            onChange={setSection('rating')}
          />
          <Switch
            label="Release decade chart"
            hint={availability.decades ? undefined : quick ? 'Add release years in the form to show this' : 'This file has no release years'}
            checked={settings.sections.decades && availability.decades}
            disabled={!availability.decades}
            onChange={setSection('decades')}
          />
          <Switch
            label={filmToggleLabel(filmMode)}
            hint={filmMode === 'favourites' ? 'Your Top 4, in your order' : filmMode === 'top-rated' ? 'Your highest rated films' : 'No ratings, so your latest films are listed'}
            checked={settings.sections.films && availability.films}
            disabled={!availability.films}
            onChange={setSection('films')}
          />
          <Switch
            label="Cinephile Persona stamp"
            hint={persona ? `${persona.name}${persona.reason ? `: ${persona.reason}` : ''}` : undefined}
            checked={settings.persona}
            onChange={(on) => dispatch({ type: 'set-persona', on })}
          />
          <Switch label="Footer watermark" checked={settings.watermark} onChange={(on) => dispatch({ type: 'set-watermark', on })} />
        </div>
      </Group>
    </div>
  )
}
