import { MONTH_NAMES } from './computeStats'
import type { ExportKind } from './types'

/** 4.5 -> "★★★★½". Returns an empty string for anything outside 0.5–5. */
export function stars(rating: number | null): string {
  if (rating === null || !Number.isFinite(rating) || rating <= 0 || rating > 5) return ''
  const whole = Math.floor(rating)
  return '★'.repeat(whole) + (rating - whole >= 0.5 ? '½' : '')
}

/** "2025-01-04" -> "4 Jan 2025", with no time zone conversion. */
export function shortDate(iso: string | null): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return ''
  return `${d} ${MONTH_NAMES[m - 1].slice(0, 3)} ${y}`
}

export function formatNumber(n: number): string {
  return Number.isFinite(n) ? n.toLocaleString('en-US') : '0'
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`
}

export const KIND_LABELS: Record<ExportKind, string> = {
  diary: 'Diary export',
  reviews: 'Reviews export',
  ratings: 'Ratings export',
  watched: 'Watched export',
  archive: 'Full archive',
  quick: 'Quick Mode',
}
