import { activityDate, MONTH_NAMES } from './computeStats'
import type { FilmEntry } from './types'

/*
 * A GitHub-style calendar: one column per week, Monday to Sunday down each column, for one year.
 * Days are counted in UTC arithmetic on plain calendar dates, so no time zone can shift a day.
 */

export interface HeatmapDay {
  iso: string
  month: number // 1-12
  day: number
  /** 0 Monday … 6 Sunday. */
  weekday: number
  count: number
  /** 0 none, 1-4 more and more. */
  level: 0 | 1 | 2 | 3 | 4
}

export interface Heatmap {
  year: number
  /** Each week is 7 slots, Monday first; days outside the year are null. */
  weeks: (HeatmapDay | null)[][]
  /** Week column where each month starts, for the labels on top. */
  months: { label: string; week: number }[]
  total: number
  activeDays: number
  busiestDay: { iso: string; count: number } | null
  longestStreak: number
  /** Thresholds: a day with at least levels[i] films gets level i + 1. */
  levels: [number, number, number, number]
}

const DAY_MS = 86_400_000

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** Monday = 0. */
function weekdayOf(ms: number): number {
  return (new Date(ms).getUTCDay() + 6) % 7
}

/** Counts per day; the scale grows with the busiest day, so one film is always visible. */
export function heatLevels(max: number): [number, number, number, number] {
  if (max <= 4) return [1, 2, 3, 4]
  const step = max / 4
  return [1, Math.max(2, Math.ceil(step)), Math.max(3, Math.ceil(step * 2)), Math.max(4, Math.ceil(step * 3))]
}

function levelFor(count: number, levels: [number, number, number, number]): HeatmapDay['level'] {
  if (count <= 0) return 0
  if (count >= levels[3]) return 4
  if (count >= levels[2]) return 3
  if (count >= levels[1]) return 2
  return 1
}

export function buildHeatmap(entries: FilmEntry[], year: number): Heatmap {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    const date = activityDate(entry)
    if (date?.year === year) counts.set(date.iso, (counts.get(date.iso) ?? 0) + 1)
  }

  const start = Date.UTC(year, 0, 1)
  const end = Date.UTC(year, 11, 31)
  const max = Math.max(0, ...counts.values())
  const levels = heatLevels(max)

  const weeks: (HeatmapDay | null)[][] = []
  const months: Heatmap['months'] = []
  let week: (HeatmapDay | null)[] = Array.from({ length: weekdayOf(start) }, () => null)
  let streak = 0
  let longestStreak = 0
  let activeDays = 0
  let total = 0
  let busiestDay: Heatmap['busiestDay'] = null

  for (let ms = start; ms <= end; ms += DAY_MS) {
    const iso = isoOf(ms)
    const d = new Date(ms)
    const month = d.getUTCMonth() + 1
    const day = d.getUTCDate()
    if (day === 1) months.push({ label: MONTH_NAMES[month - 1].slice(0, 3), week: weeks.length })
    const count = counts.get(iso) ?? 0
    week.push({ iso, month, day, weekday: weekdayOf(ms), count, level: levelFor(count, levels) })
    if (count > 0) {
      activeDays++
      total += count
      streak++
      longestStreak = Math.max(longestStreak, streak)
      if (!busiestDay || count > busiestDay.count) busiestDay = { iso, count }
    } else {
      streak = 0
    }
    if (week.length === 7) {
      weeks.push(week)
      week = []
    }
  }
  if (week.length > 0) weeks.push([...week, ...Array.from({ length: 7 - week.length }, () => null)])

  return { year, weeks, months, total, activeDays, busiestDay, longestStreak, levels }
}

/** The year the heatmap shows: the chosen one, or under All Time the latest year with a dated row. */
export function heatmapYear(entries: FilmEntry[], chosen: 'all' | number): number | null {
  if (chosen !== 'all') return chosen
  let latest: number | null = null
  for (const entry of entries) {
    const y = activityDate(entry)?.year
    if (y !== undefined && (latest === null || y > latest)) latest = y
  }
  return latest
}
