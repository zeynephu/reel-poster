import { describe, expect, it } from 'vitest'
import { FONT_FACES } from '../fontFaces'
import { buildFontEmbedCss, facesForText, parseUnicodeRange, rangeCovers, type FontFaceSpec } from '../fonts'

const face = (family: string, unicodeRange: string, data = 'data:font/woff2;base64,AAAA'): FontFaceSpec => ({
  family,
  style: 'normal',
  weight: '400',
  unicodeRange,
  url: '/x.woff2',
  inline: async () => data,
})

const latin = face('Inter', 'U+0000-00FF,U+0131,U+2000-206F')
const latinExt = face('Inter', 'U+0100-02BA,U+1E00-1E9F')
const cyrillic = face('Inter', 'U+0400-045F')

describe('font subsets', () => {
  it('parses ranges, single points and wildcards', () => {
    expect(parseUnicodeRange('U+0000-00FF, U+0131,u+4??')).toEqual([
      [0, 0xff],
      [0x131, 0x131],
      [0x400, 0x4ff],
    ])
    expect(parseUnicodeRange('nonsense,U+zz')).toEqual([])
  })

  it('checks coverage', () => {
    expect(rangeCovers(parseUnicodeRange('U+0100-017F'), [0x15f])).toBe(true)
    expect(rangeCovers(parseUnicodeRange('U+0100-017F'), [0x41])).toBe(false)
  })

  it('keeps only the subsets the text needs, always with basic Latin', () => {
    expect(facesForText([latin, latinExt, cyrillic], 'Past Lives')).toEqual([latin])
    // Turkish ş and ğ live in latin-ext; dotless ı is in the latin file.
    expect(facesForText([latin, latinExt, cyrillic], 'Kış Uykusu, Ağır')).toEqual([latin, latinExt])
    expect(facesForText([latin, latinExt, cyrillic], 'Сталкер')).toEqual([latin, cyrillic])
  })

  it('builds @font-face rules with data URLs', async () => {
    const css = await buildFontEmbedCss([latin, cyrillic], 'Amélie')
    expect(css).toContain("font-family: 'Inter'")
    expect(css).toContain('src: url(data:font/woff2;base64,AAAA)')
    expect(css).toContain('unicode-range: U+0000-00FF')
    expect(css).not.toContain('U+0400-045F')
  })

  it('refuses a font that was not inlined', async () => {
    await expect(buildFontEmbedCss([face('Inter', 'U+0000-00FF', '/assets/inter.woff2')], 'a')).rejects.toThrow(/not inlined/)
  })

  it('bundles every family the poster uses, in both Instrument Serif styles', () => {
    const families = new Set(FONT_FACES.map((f) => `${f.family}/${f.style}`))
    expect([...families].sort()).toEqual(['Instrument Serif/italic', 'Instrument Serif/normal', 'Inter/normal', 'JetBrains Mono/normal'])
    // Each family has a basic Latin face and a Latin Extended face (Turkish, Polish, Czech and more).
    for (const family of ['Instrument Serif', 'Inter', 'JetBrains Mono']) {
      const faces = FONT_FACES.filter((f) => f.family === family && f.style === 'normal')
      expect(facesForText(faces, 'ş').length).toBe(2)
    }
  })
})
