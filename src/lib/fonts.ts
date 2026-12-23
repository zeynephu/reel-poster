/*
 * Web fonts: Instrument Serif, Inter and JetBrains Mono, the same Google Fonts families as before,
 * now bundled with the app (via Fontsource) instead of loaded from fonts.googleapis.com.
 *
 * Why bundled: the PNG export draws the poster inside an SVG image, and an SVG image can only use fonts
 * that are embedded in it as data. Reading Google's cross-origin stylesheet for that is unreliable, and
 * fetching font files would need the CSP to allow network requests. Bundled files can be pulled in as
 * data URLs from the app's own scripts, so the export embeds the exact fonts, even offline.
 */

export interface FontFaceSpec {
  family: string
  style: 'normal' | 'italic' | string
  /** A single weight or a variable range such as "100 900". */
  weight: string
  /** CSS unicode-range, e.g. "U+0000-00FF,U+0131". */
  unicodeRange: string
  /** Asset URL, used to show the font on the page. */
  url: string
  /** Loads the same file as a data: URL, used to embed it in the exported PNG. */
  inline: () => Promise<string>
}

export type CodeRange = [number, number]

/** Parses a CSS unicode-range value. Wildcards like U+4?? are expanded. Malformed parts are skipped. */
export function parseUnicodeRange(value: string): CodeRange[] {
  const ranges: CodeRange[] = []
  for (const raw of value.split(',')) {
    const part = raw.trim().replace(/^u\+/i, '')
    if (!part) continue
    let match = part.match(/^([0-9a-f]{1,6})-([0-9a-f]{1,6})$/i)
    if (match) {
      ranges.push([parseInt(match[1], 16), parseInt(match[2], 16)])
      continue
    }
    match = part.match(/^([0-9a-f?]{1,6})$/i)
    if (match) {
      ranges.push([parseInt(match[1].replace(/\?/g, '0'), 16), parseInt(match[1].replace(/\?/g, 'f'), 16)])
    }
  }
  return ranges
}

/** The distinct code points in a piece of text. */
export function codePointsOf(text: string): Set<number> {
  const points = new Set<number>()
  for (const char of text) points.add(char.codePointAt(0)!)
  return points
}

/** Whether any of the code points falls inside the ranges. */
export function rangeCovers(ranges: CodeRange[], points: Iterable<number>): boolean {
  for (const p of points) {
    for (const [start, end] of ranges) if (p >= start && p <= end) return true
  }
  return false
}

/**
 * The faces an export of this text needs: only the subsets whose unicode-range the text touches,
 * so a poster of English titles doesn't carry Cyrillic and Vietnamese files.
 * The basic Latin subset of every family is always kept, so digits and punctuation never fall back.
 */
export function facesForText(faces: FontFaceSpec[], text: string): FontFaceSpec[] {
  const points = codePointsOf(text)
  points.add(0x30) // "0": keeps each family's basic Latin file
  return faces.filter((face) => rangeCovers(parseUnicodeRange(face.unicodeRange), points))
}

/** The @font-face CSS that goes inside the exported image, with every font as a data URL. */
export async function buildFontEmbedCss(faces: FontFaceSpec[], text: string): Promise<string> {
  const needed = facesForText(faces, text)
  const rules = await Promise.all(
    needed.map(async (face) => {
      const data = await face.inline()
      if (!data.startsWith('data:')) throw new Error(`Font file for ${face.family} was not inlined`)
      return [
        '@font-face {',
        `  font-family: '${face.family}';`,
        `  font-style: ${face.style};`,
        `  font-weight: ${face.weight};`,
        '  font-display: block;',
        `  src: url(${data}) format('woff2');`,
        `  unicode-range: ${face.unicodeRange};`,
        '}',
      ].join('\n')
    }),
  )
  return rules.join('\n')
}

let registered = false

/** Adds the bundled fonts to the page. Each file still downloads only when text needs it. */
export function registerFonts(faces: FontFaceSpec[]): void {
  if (registered || typeof document === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) return
  registered = true
  for (const face of faces) {
    try {
      const font = new FontFace(face.family, `url(${face.url}) format('woff2')`, {
        style: face.style,
        weight: face.weight,
        unicodeRange: face.unicodeRange,
        display: 'swap',
      })
      document.fonts.add(font)
    } catch {
      // A browser that rejects one descriptor keeps the system fallback for that face.
    }
  }
}

/**
 * Waits until the poster's fonts are ready to draw: loads each face the text needs, then waits for
 * document.fonts.ready. Never waits longer than timeoutMs, so a stuck font can't freeze the export.
 */
export async function waitForFonts(faces: FontFaceSpec[], text: string, timeoutMs = 8000): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  const sample = text.slice(0, 4000) || 'Aa0'
  const loads = facesForText(faces, text).map((face) => {
    const weight = face.weight.includes(' ') ? '400' : face.weight
    // Loading by family, style and weight with the text pulls in every subset that text needs.
    return document.fonts.load(`${face.style} ${weight} 16px '${face.family}'`, sample).catch(() => [])
  })
  const all = Promise.all(loads).then(() => document.fonts.ready)
  await Promise.race([all, new Promise((resolve) => setTimeout(resolve, timeoutMs))])
}
