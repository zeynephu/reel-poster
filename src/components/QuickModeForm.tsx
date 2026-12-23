import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { PERSONA_CHOICES, PERSONA_NAME_MAX, PERSONA_TAGLINE_MAX } from '../lib/persona'
import {
  HANDLE_MAX,
  hasErrors,
  QUICK_TITLE_MAX,
  RATING_STEPS,
  ratingLabel,
  validateQuick,
  type PersonaChoice,
  type QuickFilmInput,
  type QuickInput,
} from '../lib/quickMode'

interface QuickModeFormProps {
  value: QuickInput
  onChange: (value: QuickInput) => void
  onSubmit: (value: QuickInput) => void
  onBack: () => void
  busy?: boolean
}

const field =
  'w-full min-w-0 rounded-xl border border-line bg-paper/60 px-3 py-2.5 text-base text-ink placeholder:text-muted/70 transition focus:border-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 sm:text-sm aria-[invalid=true]:border-accent'

const label = 'mb-1.5 block text-sm font-medium text-ink'

/**
 * Quick Mode: a Top 4 typed in by hand, for anyone who doesn't want to export from Letterboxd.
 * "Generate Poster" goes straight to the usual poster workspace, with every template and the PNG export.
 */
export function QuickModeForm({ value, onChange, onSubmit, onBack, busy = false }: QuickModeFormProps) {
  const id = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [submitted, setSubmitted] = useState(false)
  const errors = validateQuick(value)
  const show = submitted

  useEffect(() => {
    // Move focus to the form's heading, so screen readers hear where they are and phones don't pop the keyboard.
    headingRef.current?.focus({ preventScroll: true })
    headingRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [])

  const setFilm = (index: number, patch: Partial<QuickFilmInput>) =>
    onChange({ ...value, films: value.films.map((f, i) => (i === index ? { ...f, ...patch } : f)) })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (hasErrors(errors)) {
      // Take them to the first thing to fix.
      const firstBad = errors.films.findIndex((m) => m !== null)
      const target =
        firstBad >= 0
          ? document.getElementById(`${id}-film-${firstBad}-title`)
          : errors.persona
            ? document.getElementById(`${id}-persona-name`)
            : document.getElementById(`${id}-film-0-title`)
      target?.focus()
      return
    }
    onSubmit(value)
  }

  const filled = value.films.filter((f) => f.title.trim()).length

  return (
    <form noValidate onSubmit={submit} aria-labelledby={`${id}-heading`} className="rounded-2xl border border-line bg-card p-5 sm:p-6" data-testid="quick-form">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">Quick Mode · no upload</p>
          <h2 id={`${id}-heading`} ref={headingRef} tabIndex={-1} className="mt-1.5 font-serif text-2xl tracking-tight focus:outline-none">
            Build a Top 4 poster
          </h2>
          <p className="mt-1 text-sm text-muted">Type your four favourite films. You can pick a template and download the PNG next.</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 rounded-full px-2 py-1 text-sm text-muted underline decoration-line underline-offset-4 hover:text-ink hover:decoration-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          ← Upload instead
        </button>
      </div>

      <div className="space-y-5">
        <div>
          <label htmlFor={`${id}-handle`} className={label}>
            Display name or handle <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id={`${id}-handle`}
            className={field}
            value={value.handle}
            maxLength={HANDLE_MAX}
            autoComplete="nickname"
            autoCapitalize="words"
            placeholder="e.g. Zeynep or @zeynep"
            onChange={(e) => onChange({ ...value, handle: e.target.value })}
          />
        </div>

        <fieldset className="mx-0 min-w-0 border-0 p-0">
          <legend className="mb-1 flex w-full items-baseline justify-between p-0">
            <span className="text-sm font-medium text-ink">Your Top 4</span>
            <span className="text-xs text-muted" aria-live="polite">
              {filled} of 4
            </span>
          </legend>
          <p className="mb-3 text-xs text-muted">Year and rating are optional. The poster keeps your order.</p>
          <ol className="space-y-3">
            {value.films.map((film, i) => {
              const error = show ? errors.films[i] : null
              const errorId = `${id}-film-${i}-error`
              return (
                <li key={i} className="rounded-xl border border-line/80 p-3" data-testid={`quick-film-${i + 1}`}>
                  <div className="flex items-center gap-3">
                    <span className="w-6 shrink-0 font-mono text-xs text-ink/60" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <input
                      id={`${id}-film-${i}-title`}
                      className={field}
                      value={film.title}
                      maxLength={QUICK_TITLE_MAX}
                      aria-label={`Film ${i + 1} title`}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? errorId : undefined}
                      autoComplete="off"
                      autoCapitalize="words"
                      enterKeyHint={i < value.films.length - 1 ? 'next' : 'done'}
                      placeholder={['e.g. Paris, Texas', 'e.g. In the Mood for Love', 'e.g. Spirited Away', 'e.g. Stalker'][i]}
                      onChange={(e) => setFilm(i, { title: e.target.value })}
                    />
                  </div>
                  <div className="mt-2 grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] gap-2 pl-9">
                    <input
                      className={field}
                      value={film.year}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      aria-label={`Film ${i + 1} year (optional)`}
                      aria-invalid={error && film.year.trim() && film.title.trim() ? true : undefined}
                      placeholder="Year"
                      onChange={(e) => setFilm(i, { year: e.target.value.replace(/[^0-9]/g, '').slice(0, 4) })}
                    />
                    <select
                      className={`${field} appearance-auto`}
                      value={film.rating === null ? '' : String(film.rating)}
                      aria-label={`Film ${i + 1} rating`}
                      onChange={(e) => setFilm(i, { rating: e.target.value === '' ? null : Number(e.target.value) })}
                    >
                      <option value="">No rating</option>
                      {[...RATING_STEPS].reverse().map((r) => (
                        <option key={r} value={String(r)}>
                          {ratingLabel(r)} {r.toFixed(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {error && (
                    <p id={errorId} className="mt-2 pl-9 text-xs text-accent">
                      {error}
                    </p>
                  )}
                </li>
              )
            })}
          </ol>
        </fieldset>

        <div>
          <label htmlFor={`${id}-persona`} className={label}>
            Persona stamp <span className="font-normal text-muted">(optional)</span>
          </label>
          <select
            id={`${id}-persona`}
            className={`${field} appearance-auto`}
            value={value.persona}
            onChange={(e) => onChange({ ...value, persona: e.target.value as PersonaChoice })}
          >
            <option value="none">No stamp</option>
            {PERSONA_CHOICES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.tagline}
              </option>
            ))}
            <option value="custom">Write my own…</option>
          </select>
          {value.persona === 'custom' && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${id}-persona-name`} className="mb-1 block text-xs font-medium text-ink">
                  Persona name
                </label>
                <input
                  id={`${id}-persona-name`}
                  className={field}
                  value={value.customName}
                  maxLength={PERSONA_NAME_MAX}
                  placeholder="e.g. Midnight Snacker"
                  aria-invalid={show && errors.persona ? true : undefined}
                  aria-describedby={show && errors.persona ? `${id}-persona-error` : undefined}
                  onChange={(e) => onChange({ ...value, customName: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor={`${id}-persona-tagline`} className="mb-1 block text-xs font-medium text-ink">
                  Tagline <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id={`${id}-persona-tagline`}
                  className={field}
                  value={value.customTagline}
                  maxLength={PERSONA_TAGLINE_MAX}
                  placeholder="e.g. Popcorn first, questions later"
                  onChange={(e) => onChange({ ...value, customTagline: e.target.value })}
                />
              </div>
              {show && errors.persona && (
                <p id={`${id}-persona-error`} className="text-xs text-accent sm:col-span-2">
                  {errors.persona}
                </p>
              )}
            </div>
          )}
        </div>

        {show && errors.form && (
          <p role="alert" className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-ink">
            {errors.form}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-ink px-5 py-3.5 text-sm font-medium text-paper transition hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/20 disabled:opacity-50"
        >
          Generate Poster
        </button>
        <p className="text-center text-xs text-muted">
          What you type stays on this device. Nothing is uploaded.
        </p>
      </div>
    </form>
  )
}
