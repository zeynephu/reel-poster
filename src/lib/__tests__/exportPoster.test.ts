import { describe, expect, it, vi } from 'vitest'
import { ExportError, exportErrorMessage, exportFileName, exportPosterPng, exportSize, slugify } from '../exportPoster'
import type { FontFaceSpec } from '../fonts'
import { FORMATS } from '../poster'

const faces: FontFaceSpec[] = [
  { family: 'Inter', style: 'normal', weight: '100 900', unicodeRange: 'U+0000-00FF', url: '/i.woff2', inline: async () => 'data:font/woff2;base64,SU5URVI=' },
]

function fakeCanvas(width: number, height: number, blob: Blob | null = new Blob(['png'], { type: 'image/png' })) {
  return { width, height, toBlob: (cb: (b: Blob | null) => void) => cb(blob) } as unknown as HTMLCanvasElement
}

const node = { textContent: 'My Film Archive' } as HTMLElement
const noWait = async () => {}

describe('export sizes and names', () => {
  it('multiplies the format by the scale', () => {
    expect(exportSize(FORMATS['9:16'], 1)).toEqual({ width: 1080, height: 1920 })
    expect(exportSize(FORMATS['9:16'], 2)).toEqual({ width: 2160, height: 3840 })
    expect(exportSize(FORMATS['4:5'], 2)).toEqual({ width: 2160, height: 2700 })
  })

  it('makes a safe file name from the title', () => {
    expect(slugify('Kış Uykusu & Amélie!')).toBe('kis-uykusu-amelie')
    expect(exportFileName('My Film Archive', FORMATS['9:16'], 2)).toBe('my-film-archive-story-2160x3840.png')
    expect(exportFileName('★★★', FORMATS['4:5'], 1)).toBe('letterboxd-poster-feed-1080x1350.png')
    expect(slugify('a'.repeat(80)).length).toBe(40)
  })
})

describe('exportPosterPng', () => {
  it('renders the node 1:1 at the chosen pixel ratio with fonts embedded', async () => {
    const toCanvas = vi.fn(async () => fakeCanvas(2160, 3840))
    const wait = vi.fn(noWait)
    const blob = await exportPosterPng(node, { format: FORMATS['9:16'], scale: 2, background: '#f4f0e8' }, { toCanvas, faces, waitForFonts: wait })
    expect(blob.type).toBe('image/png')
    expect(wait).toHaveBeenCalledWith(faces, 'My Film Archive')
    const [, options] = toCanvas.mock.calls[0] as unknown as [HTMLElement, Record<string, unknown>]
    expect(options).toMatchObject({ width: 1080, height: 1920, canvasWidth: 1080, canvasHeight: 1920, pixelRatio: 2, backgroundColor: '#f4f0e8' })
    expect(options.fontEmbedCSS).toContain('data:font/woff2;base64,SU5URVI=')
    expect(options.style).toMatchObject({ transform: 'none' })
  })

  it('waits for fonts before it renders', async () => {
    const order: string[] = []
    await exportPosterPng(
      node,
      { format: FORMATS['4:5'], scale: 1, background: '#000' },
      { faces, waitForFonts: async () => void order.push('fonts'), toCanvas: async () => (order.push('render'), fakeCanvas(1080, 1350)) },
    )
    expect(order).toEqual(['fonts', 'render'])
  })

  it('rejects an image of the wrong size', async () => {
    const run = exportPosterPng(node, { format: FORMATS['9:16'], scale: 2, background: '#fff' }, { faces, waitForFonts: noWait, toCanvas: async () => fakeCanvas(1080, 1920) })
    await expect(run).rejects.toMatchObject({ reason: 'size' })
  })

  it('wraps render and encode failures', async () => {
    const failing = exportPosterPng(node, { format: FORMATS['9:16'], scale: 1, background: '#fff' }, {
      faces,
      waitForFonts: noWait,
      toCanvas: async () => {
        throw new Error('SecurityError')
      },
    })
    await expect(failing).rejects.toMatchObject({ reason: 'render' })
    const empty = exportPosterPng(node, { format: FORMATS['9:16'], scale: 1, background: '#fff' }, { faces, waitForFonts: noWait, toCanvas: async () => fakeCanvas(1080, 1920, null) })
    await expect(empty).rejects.toMatchObject({ reason: 'encode' })
  })

  it('explains failures in plain words', () => {
    expect(exportErrorMessage(new ExportError('size', 'x'))).toMatch(/wrong size/)
    expect(exportErrorMessage(new ExportError('encode', 'x'))).toMatch(/memory/)
    expect(exportErrorMessage(new Error('boom'))).toMatch(/try again/i)
  })
})
