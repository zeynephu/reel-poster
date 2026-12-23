import type { ReactNode } from 'react'
import { MONTH_NAMES } from '../../lib/computeStats'
import { serialNumber, titleFontSize } from '../../lib/poster'
import type { LayoutProps } from './posterData'
import { Barcode, Dots, PersonaStamp } from './parts'

/** "03 JAN" from an ISO date, with no time zone conversion. */
function receiptDate(iso: string | null): string {
  if (!iso) return ''
  const [, m, d] = iso.split('-').map(Number)
  if (!m || !d) return ''
  return `${String(d).padStart(2, '0')} ${MONTH_NAMES[m - 1].slice(0, 3).toUpperCase()}`
}

function Line({ left, right, strong = false, testId }: { left: string; right: ReactNode; strong?: boolean; testId?: string }) {
  return (
    <div className="rc-line" data-strong={strong} data-testid={testId}>
      <span>{left}</span>
      <span className="rc-leader" aria-hidden="true" />
      <span>{right}</span>
    </div>
  )
}

/**
 * Receipt: a thermal till receipt in monospace. Each film is a line item and its "price" is its
 * rating in dots (●●●●◐), or the date watched when there are no ratings. The totals are the stats.
 */
export function ReceiptLayout({ stats, settings, data }: LayoutProps) {
  const { visible, items, title, subtitle, persona, decades, maxDecade, films } = data
  const serial = serialNumber(stats.uniqueFilms)
  const topRated = data.ratedList
  // A long name is cut so the cashier line stays on one line of the receipt.
  const rawHandle = stats.quick?.handle ?? ''
  const handle = [...rawHandle].length > 16 ? `${[...rawHandle].slice(0, 15).join('').trimEnd()}…` : rawHandle
  const rating = visible.rating ? stats.rating : null
  const latest = stats.activity ? [...stats.activity.byYear].pop() : null
  const decadeItem = items.find((i) => i.id === 'decade')
  const busy = items.find((i) => i.id === 'year' || i.id === 'month')

  return (
    <div className="rc pp-layer">
      <div className="rc-edge rc-edge-top" aria-hidden="true" />
      <div className="rc-paper">
        <div className="rc-head">
          <p className="rc-brand">{settings.watermark ? 'Reel/Poster' : 'Film archive'}</p>
          <p className="rc-center">*** {data.kindWord} receipt ***</p>
        </div>
        <div className="rc-rule" />
        <Line left={`Order #${serial}`} right={settings.year === 'all' ? 'All time' : String(settings.year)} />
        <Line left={`Cashier: ${handle || 'Letterboxd'}`} right={latest || stats.quick ? data.period : 'Undated'} />
        <div className="rc-rule" />

        <div className="rc-titleblock">
          <h2 className="rc-title" style={{ fontSize: titleFontSize(settings.title, settings.format, 'receipt') }}>
            {title}
          </h2>
          {subtitle && <p className="rc-subtitle">{subtitle}</p>}
        </div>
        <div className="rc-rule" />

        {visible.films && (
          <section className="rc-films" data-testid="film-list">
            <div className="rc-row rc-row-head">
              <span className="rc-qty">Qty</span>
              <span className="rc-item">Item</span>
              <span className="rc-amt">{topRated ? 'Rating' : 'Date'}</span>
            </div>
            {films.map((film, i) => (
              <div key={`${film.name}-${film.year}-${i}`} className="rc-row rc-film">
                <span className="rc-qty">{String(i + 1).padStart(2, '0')}</span>
                <span className="rc-item">
                  {film.name}
                  {film.year ? ` (${film.year})` : ''}
                </span>
                <span className="rc-amt">{topRated ? film.rating !== null && <Dots rating={film.rating} /> : receiptDate(film.date)}</span>
              </div>
            ))}
            <div className="rc-rule" />
          </section>
        )}

        <Line left="Item count" right={String(stats.uniqueFilms)} />
        {stats.rewatchCount ? <Line left="Rewatches" right={String(stats.rewatchCount)} /> : null}
        {rating && <Line left="Avg rating" right={
              <>
                {rating.average.toFixed(2)} <Dots rating={Math.round(rating.average * 2) / 2} />
              </>
            } testId="rating-badge" />}
        {decadeItem && <Line left="Top decade" right={decadeItem.value} />}
        {busy && <Line left={busy.label} right={busy.value} />}

        {visible.decades && (
          <section className="rc-decades" data-testid="decade-chart">
            <div className="rc-rule" />
            <p className="rc-small">Films by release decade</p>
            <div className="rc-bars">
              {decades.map((d) => (
                <div key={d.decade} className="rc-bar-col">
                  <div className="rc-bar" style={{ height: d.count === 0 ? 0 : `${Math.max(4, (d.count / maxDecade) * 100)}%` }} />
                  <span>{`’${String(d.decade % 100).padStart(2, '0')}`}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="rc-rule rc-rule-double" />
        <Line left="Total" right={`${stats.uniqueFilms.toLocaleString('en-US')} ${stats.uniqueFilms === 1 ? 'film' : 'films'}`} strong />
        <div className="rc-rule rc-rule-double" />

        <div className="rc-foot" data-stamp={persona !== null}>
          {persona && <PersonaStamp persona={persona} className="pp-persona-receipt" />}
          <p className="rc-center rc-thanks">Thank you for watching</p>
          <Barcode seed={`${title}|${serial}|${settings.year}`} className="rc-barcode" />
          <p className="rc-center rc-small">{serial} {settings.year === 'all' ? '0000' : settings.year} {String(stats.totalEntries).padStart(4, '0')}</p>
          {settings.watermark && (
            <p className="rc-center rc-small" data-testid="watermark">
              {stats.quick ? 'Made with Reel/Poster' : 'Made with Reel/Poster from a Letterboxd export'}
            </p>
          )}
        </div>
      </div>
      <div className="rc-edge rc-edge-bottom" aria-hidden="true" />
    </div>
  )
}
