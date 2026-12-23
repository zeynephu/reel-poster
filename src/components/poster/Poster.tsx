import type { CSSProperties, Ref } from 'react'
import type { LetterboxdStats } from '../../lib/computeStats'
import { shortDate } from '../../lib/format'
import {
  accentFor,
  decadeLabel,
  filmListTitle,
  readableOn,
  titleFontSize,
  type PosterSettings,
} from '../../lib/poster'
import { posterData, type LayoutProps } from './posterData'
import { PersonaStamp, Stars } from './parts'
import { ReceiptLayout } from './ReceiptLayout'
import { TicketLayout } from './TicketLayout'
import './poster.css'
import './templates.css'

interface PosterProps {
  stats: LetterboxdStats
  settings: PosterSettings
  /** The export captures this element, at its real size. */
  ref?: Ref<HTMLDivElement>
}

/** The poster at its real size. The preview scales it down; nothing inside depends on the scale. */
export function Poster({ stats, settings, ref }: PosterProps) {
  const data = posterData(stats, settings)
  const { format, theme } = data
  const accent = accentFor(settings.themeId, settings.accentId).value

  const style = {
    width: format.width,
    height: format.height,
    '--p-bg': theme.colors.background,
    '--p-ink': theme.colors.ink,
    '--p-muted': theme.colors.muted,
    '--p-line': theme.colors.line,
    '--p-bar': theme.colors.bar,
    '--p-accent': accent,
    '--p-on-accent': readableOn(accent, theme.colors.background, theme.colors.ink),
  } as CSSProperties

  return (
    <div
      ref={ref}
      className="poster"
      data-format={format.key}
      data-theme={theme.id}
      data-layout={theme.layout}
      data-italic-title={theme.italicTitle}
      data-quick={stats.kind === 'quick' || undefined}
      style={style}
      data-testid="poster"
    >
      {theme.layout === 'ticket' ? (
        <TicketLayout stats={stats} settings={settings} data={data} />
      ) : theme.layout === 'receipt' ? (
        <ReceiptLayout stats={stats} settings={settings} data={data} />
      ) : (
        <ClassicLayout stats={stats} settings={settings} data={data} />
      )}
    </div>
  )
}

/** The three original themes: masthead, big title, stats band, decade chart and film list. */
function ClassicLayout({ stats, settings, data }: LayoutProps) {
  const { theme, visible, items, title, subtitle, persona, decades, maxDecade, films } = data
  const split = visible.decades && visible.films
  // In the narrow 4:5 column a date and a year don't both fit beside the title, so the date wins.
  const hideYear = settings.format === '4:5' && split && !data.ratedList

  return (
    <>
      {theme.frame && (
        <>
          <div className="pp-glow" aria-hidden="true" />
          <div className="pp-frame" aria-hidden="true" />
        </>
      )}
      {theme.grain && (
        <>
          <div className="pp-grain" aria-hidden="true" />
          <div className="pp-vignette" aria-hidden="true" />
        </>
      )}

      <header className="pp-mast pp-layer">
        <span>
          <b>Letterboxd</b> · {data.kindWord}
        </span>
        <span>{data.period}</span>
      </header>

      <section className="pp-titleblock pp-layer" data-stamp={persona !== null}>
        {persona && <PersonaStamp persona={persona} className="pp-persona-classic" />}
        <h2 className="pp-title" style={{ fontSize: titleFontSize(settings.title, settings.format, persona ? 'stamp' : 'classic') }}>
          {title}
        </h2>
        {subtitle && <p className="pp-subtitle">{subtitle}</p>}
      </section>

      <section className="pp-stats pp-layer" aria-label="Highlights">
        {items.map((item) =>
          item.kind === 'rating' ? (
            <div key={item.id} className="pp-stat pp-seal-wrap">
              <div className="pp-seal" data-testid="rating-badge">
                <span className="pp-seal-value">{item.value}</span>
                <span className="pp-seal-label">Avg rating</span>
                <span className="pp-seal-label" style={{ opacity: 0.75 }}>
                  {item.detail}
                </span>
              </div>
            </div>
          ) : (
            <div key={item.id} className="pp-stat">
              <span className="pp-stat-value">{item.value}</span>
              <span className="pp-stat-label">{item.label}</span>
            </div>
          ),
        )}
      </section>

      <div className="pp-body pp-layer" data-split={split}>
        {visible.decades && (
          <section className="pp-section pp-decades" data-testid="decade-chart">
            <div className="pp-section-head">
              <span className="pp-section-label">Release decades</span>
              <span className="pp-section-rule" />
            </div>
            <div className="pp-bars">
              {decades.map((d) => {
                const top = d.decade === stats.releases?.topDecade.decade
                return (
                  <div key={d.decade} className="pp-bar-col" data-top={top}>
                    <span className="pp-bar-count">{d.count > 0 ? d.count : ''}</span>
                    <div className="pp-bar" data-top={top} style={{ height: d.count === 0 ? 0 : `${Math.max(2, (d.count / maxDecade) * 82)}%` }} />
                  </div>
                )
              })}
            </div>
            <div className="pp-bar-labels">
              {decades.map((d) => (
                <span key={d.decade}>{decadeLabel(d.decade, decades.length, settings.format)}</span>
              ))}
            </div>
          </section>
        )}

        {visible.films && (
          <section className="pp-section pp-films" data-testid="film-list">
            <div className="pp-section-head">
              <span className="pp-section-label">{filmListTitle(stats.highlights.mode)}</span>
              <span className="pp-section-rule" />
            </div>
            <ol className="pp-film-list">
              {films.map((film, i) => (
                <li key={`${film.name}-${film.year}-${i}`} className="pp-film">
                  <span className="pp-film-rank">{String(i + 1).padStart(2, '0')}</span>
                  <span className="pp-film-name">{film.name}</span>
                  {film.year && !hideYear && <span className="pp-film-year">{film.year}</span>}
                  {data.ratedList ? (
                    film.rating !== null && <Stars rating={film.rating} />
                  ) : (
                    film.date && <span className="pp-film-meta">{shortDate(film.date)}</span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      {settings.watermark && (
        <footer className="pp-foot pp-layer" data-testid="watermark">
          <span className="pp-foot-mark">
            Reel<span>/</span>Poster
          </span>
          <span>{data.credit}</span>
        </footer>
      )}
    </>
  )
}
