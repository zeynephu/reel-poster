import { shortDate } from '../../lib/format'
import { decadeLabel, serialNumber, titleFontSize, type PosterStat } from '../../lib/poster'
import type { LayoutProps } from './posterData'
import { Barcode, PersonaStamp, Stars } from './parts'

/** Ticket field labels: short, uppercase, like SCREEN / ROW / SEAT on a real ticket. */
function fieldLabel(item: PosterStat): string {
  switch (item.id) {
    case 'films':
      return 'Films'
    case 'rating':
      return 'Avg rating'
    case 'decade':
      return 'Top decade'
    case 'year':
      return 'Busiest year'
    case 'month':
      return 'Busiest month'
  }
}

/**
 * Cinema Ticket: a vintage paper ticket on a coloured backdrop. 9:16 stands the ticket upright with the
 * stub at the bottom; 4:5 lays it on its side with the stub on the right. A perforated line with
 * punched notches separates the stub, which carries the persona stamp and a barcode-style footer.
 */
export function TicketLayout({ stats, settings, data }: LayoutProps) {
  const { visible, items, title, subtitle, persona, decades, maxDecade, films, format } = data
  const serial = serialNumber(stats.uniqueFilms)
  const seed = `${title}|${stats.uniqueFilms}|${settings.year}`
  const vertical = format.key === 'feed'
  const topRated = data.ratedList
  const ratingItem = items.find((i) => i.kind === 'rating')

  return (
    <div className="tk pp-layer">
      <div className="tk-main">
        <div className="tk-band">
          <span>★ Admit one ★</span>
          <span>No. {serial}</span>
        </div>
        <div className="tk-meta">
          <span>Letterboxd · {data.kindWord}</span>
          <span>{data.period}</span>
        </div>

        <div className="tk-titleblock">
          <h2 className="tk-title" style={{ fontSize: titleFontSize(settings.title, settings.format, 'ticket') }}>
            {title}
          </h2>
          {subtitle && <p className="tk-subtitle">{subtitle}</p>}
        </div>

        <dl className="tk-grid" data-count={items.length}>
          {items.map((item) => (
            <div key={item.id} className="tk-cell" data-testid={item.kind === 'rating' ? 'rating-badge' : undefined} data-accent={item.kind === 'rating'}>
              <dt>{fieldLabel(item)}</dt>
              <dd>{item.kind === 'rating' ? `${item.value}★` : item.value}</dd>
            </div>
          ))}
        </dl>

        {visible.decades && (
          <section className="tk-section tk-decades" data-testid="decade-chart">
            <div className="tk-section-head">
              <span>Showings by decade</span>
              <span className="tk-dots" />
            </div>
            <div className="tk-bars">
              {decades.map((d) => {
                const top = d.decade === stats.releases?.topDecade.decade
                return (
                  <div key={d.decade} className="tk-bar-col">
                    <div className="tk-bar" data-top={top} style={{ height: d.count === 0 ? 0 : `${Math.max(4, (d.count / maxDecade) * 100)}%` }} />
                    <span>{decadeLabel(d.decade, decades.length, vertical ? '4:5' : '9:16')}</span>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {visible.films && (
          <section className="tk-section tk-films" data-testid="film-list">
            <div className="tk-section-head">
              <span>{topRated ? 'Tonight’s programme' : 'Now showing'}</span>
              <span className="tk-dots" />
            </div>
            <ol className="tk-film-list">
              {films.map((film, i) => (
                <li key={`${film.name}-${film.year}-${i}`} className="tk-film">
                  <span className="tk-film-rank">{String(i + 1).padStart(2, '0')}</span>
                  <span className="tk-film-name">{film.name}</span>
                  {film.year && <span className="tk-film-year">{film.year}</span>}
                  {topRated ? film.rating !== null && <Stars rating={film.rating} /> : film.date && <span className="tk-film-year">{shortDate(film.date)}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <div className="tk-perf" aria-hidden="true">
        <span className="tk-notch tk-notch-a" />
        <span className="tk-notch tk-notch-b" />
      </div>

      <div className="tk-stub">
        {persona ? (
          <PersonaStamp persona={persona} className="pp-persona-ticket" />
        ) : (
          <div className="tk-admit">
            <span>Admit</span>
            <span>One</span>
          </div>
        )}
        <div className="tk-code">
          <Barcode seed={seed} vertical={vertical} />
          <span className="tk-serial">
            {serial} · {settings.year === 'all' ? 'ALL TIME' : settings.year}
            {ratingItem ? ` · ${ratingItem.value}` : ''}
          </span>
          {settings.watermark && (
            <span className="tk-mark" data-testid="watermark">
              Reel<b>/</b>Poster
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
