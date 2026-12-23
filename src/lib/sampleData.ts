import Papa from 'papaparse'

export type SampleShape = 'diary' | 'ratings' | 'watched'

/** Real films with made-up ratings. Titles with commas and quotes check the parser's quoting. */
const FILMS: [name: string, year: number, rating: number][] = [
  ['Perfect Days', 2023, 4.5],
  ['Past Lives', 2023, 5],
  ['Anatomy of a Fall', 2023, 4],
  ['The Zone of Interest', 2023, 4],
  ['Poor Things', 2023, 3.5],
  ['Oppenheimer', 2023, 4],
  ['Aftersun', 2022, 5],
  ['Decision to Leave', 2022, 4.5],
  ['Everything Everywhere All at Once', 2022, 4.5],
  ['The Banshees of Inisherin', 2022, 4],
  ['Tár', 2022, 3.5],
  ['Drive My Car', 2021, 4.5],
  ['The Worst Person in the World', 2021, 4.5],
  ['Petite Maman', 2021, 4],
  ['Dune', 2021, 3.5],
  ['Portrait of a Lady on Fire', 2019, 5],
  ['Parasite', 2019, 5],
  ['Little Women', 2019, 4],
  ['Uncut Gems', 2019, 3.5],
  ['Burning', 2018, 4.5],
  ['Shoplifters', 2018, 4.5],
  ['Roma', 2018, 4],
  ['Lady Bird', 2017, 4],
  ['Phantom Thread', 2017, 4.5],
  ['Call Me by Your Name', 2017, 4],
  ['Moonlight', 2016, 4.5],
  ['The Handmaiden', 2016, 4.5],
  ['Paterson', 2016, 4],
  ['Arrival', 2016, 4],
  ['Carol', 2015, 4.5],
  ['Mad Max: Fury Road', 2015, 4],
  ['Inside Llewyn Davis', 2013, 4],
  ['Frances Ha', 2012, 3.5],
  ['Before Midnight', 2013, 4.5],
  ['A Separation', 2011, 4.5],
  ['The Social Network', 2010, 4],
  ['Synecdoche, New York', 2008, 4],
  ['There Will Be Blood', 2007, 4.5],
  ['Good Night, and Good Luck.', 2005, 3.5],
  ['Eternal Sunshine of the Spotless Mind', 2004, 4.5],
  ['Lost in Translation', 2003, 4],
  ['Spirited Away', 2001, 5],
  ['In the Mood for Love', 2000, 5],
  ['Yi Yi', 2000, 5],
  ['Crouching Tiger, Hidden Dragon', 2000, 4],
  ['Magnolia', 1999, 4],
  ['Chungking Express', 1994, 4.5],
  ['Three Colours: Red', 1994, 4.5],
  ['Groundhog Day', 1993, 3.5],
  ['Close-Up', 1990, 4],
  ['Do the Right Thing', 1989, 4.5],
  ['My Neighbor Totoro', 1988, 4.5],
  ['Paris, Texas', 1984, 5],
  ['Stalker', 1979, 4],
  ['Jeanne Dielman, 23 quai du Commerce, 1080 Bruxelles', 1975, 3.5],
  ['Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb', 1964, 4],
  ['Cléo from 5 to 7', 1962, 4],
  ['Vertigo', 1958, 4.5],
  ['Tokyo Story', 1953, 4.5],
  ['Singin\' in the Rain', 1952, 3.5],
  ['Rashomon', 1950, 4],
  ['Casablanca', 1942, 3.5],
  ['Barbie', 2023, 3],
  ['Saltburn', 2023, 2.5],
  ['Don\'t Look Up', 2021, 2],
  ['Cats', 2019, 1],
]

const REWATCHED = new Set(['Past Lives', 'Aftersun', 'In the Mood for Love', 'Paris, Texas'])
const TAGS: Record<string, string> = {
  'Perfect Days': 'cinema',
  'Oppenheimer': 'cinema, 70mm',
  'Dune': 'cinema, imax',
  'Spirited Away': 'with friends',
  'Barbie': 'cinema, with friends',
  'Vertigo': 'repertory, 35mm',
  'Past Lives': 'cried',
}

/** Small seeded random generator so the sample is the same on every load. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DAY_MS = 86_400_000
const START = Date.UTC(2024, 8, 1) // 1 September 2024
const END = Date.UTC(2025, 11, 20) // 20 December 2025

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

function fakeUri(rand: () => number): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let id = ''
  for (let i = 0; i < 4; i++) id += chars[Math.floor(rand() * chars.length)]
  return `https://boxd.it/${id}`
}

interface DiaryRow {
  watched: number
  name: string
  year: number
  rating: number
  rewatch: boolean
  tags: string
}

function buildDiary(): DiaryRow[] {
  const rand = mulberry32(2025)
  const rows: DiaryRow[] = FILMS.map(([name, year, rating]) => {
    // Lean toward autumn and winter evenings, as diaries tend to.
    const t = Math.pow(rand(), 0.8)
    return {
      watched: START + Math.floor(t * ((END - START) / DAY_MS)) * DAY_MS,
      name,
      year,
      rating,
      rewatch: false,
      tags: TAGS[name] ?? '',
    }
  })
  for (const name of REWATCHED) {
    const original = rows.find((r) => r.name === name)!
    const later = Math.min(END, original.watched + (30 + Math.floor(rand() * 120)) * DAY_MS)
    rows.push({ ...original, watched: later, rewatch: true, tags: 'rewatch' })
  }
  return rows.sort((a, b) => a.watched - b.watched)
}

/** Returns sample CSV text in the exact shape Letterboxd exports, so it goes through the real parser. */
export function getSampleCsv(shape: SampleShape): string {
  const rand = mulberry32(7)
  const diary = buildDiary()

  if (shape === 'diary') {
    return Papa.unparse({
      fields: ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Tags', 'Watched Date'],
      data: diary.map((r) => [
        isoDay(Math.min(END, r.watched + Math.floor(rand() * 3) * DAY_MS)),
        r.name,
        r.year,
        fakeUri(rand),
        r.rating,
        r.rewatch ? 'Yes' : '',
        r.tags,
        isoDay(r.watched),
      ]),
    })
  }

  // ratings.csv and watched.csv hold one row per film, dated when it was first logged.
  const firstViewings = diary.filter((r) => !r.rewatch)
  if (shape === 'ratings') {
    return Papa.unparse({
      fields: ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating'],
      data: firstViewings.map((r) => [isoDay(r.watched), r.name, r.year, fakeUri(rand), r.rating]),
    })
  }
  return Papa.unparse({
    fields: ['Date', 'Name', 'Year', 'Letterboxd URI'],
    data: firstViewings.map((r) => [isoDay(r.watched), r.name, r.year, fakeUri(rand)]),
  })
}

export const SAMPLE_FILE_NAMES: Record<SampleShape, string> = {
  diary: 'sample-diary.csv',
  ratings: 'sample-ratings.csv',
  watched: 'sample-watched.csv',
}
