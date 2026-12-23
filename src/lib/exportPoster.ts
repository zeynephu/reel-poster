import { FONT_FACES } from './fontFaces'
import { buildFontEmbedCss, waitForFonts, type FontFaceSpec } from './fonts'
import type { FormatSpec } from './poster'

/*
 * PNG export. The poster is laid out at its real pixel size (1080 wide) and only the preview is scaled,
 * so the export captures the poster element itself: no preview frame, shadow, rounding or scrollbars.
 */

export type ExportScale = 1 | 2

export const EXPORT_SCALES: { scale: ExportScale; label: string; hint: string }[] = [
  { scale: 2, label: 'High-res', hint: 'Twice the pixels, sharpest on phones and for printing' },
  { scale: 1, label: 'Standard', hint: 'The exact Instagram size' },
]

export const DEFAULT_EXPORT_SCALE: ExportScale = 2

/** Final PNG size in pixels. */
export function exportSize(format: Pick<FormatSpec, 'width' | 'height'>, scale: ExportScale) {
  return { width: format.width * scale, height: format.height * scale }
}

/** Lower-case, ASCII, dash-separated, at most 40 characters. "Kış Uykusu!" becomes "kis-uykusu". Apostrophes are dropped. */
export function slugify(text: string): string {
  return text
    .replace(/ı/g, 'i')
    // "Zeynep’s Top 4" becomes "zeyneps-top-4", not "zeynep-s-top-4".
    .replace(/['’]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
}

/** tags: extra words for the name, such as the year or the template ("2025", "ticket"). */
export function exportFileName(title: string, format: Pick<FormatSpec, 'width' | 'height' | 'key'>, scale: ExportScale, tags: string[] = []): string {
  const { width, height } = exportSize(format, scale)
  const extra = tags.map(slugify).filter(Boolean)
  return [slugify(title) || 'letterboxd-poster', ...extra, format.key, `${width}x${height}`].join('-') + '.png'
}

export type ExportFailure = 'unsupported' | 'render' | 'size' | 'encode'

export class ExportError extends Error {
  readonly reason: ExportFailure
  constructor(reason: ExportFailure, message: string) {
    super(message)
    this.name = 'ExportError'
    this.reason = reason
  }
}

/** What the user is told when an export fails, in plain words. */
export function exportErrorMessage(error: unknown): string {
  const reason = error instanceof ExportError ? error.reason : 'render'
  switch (reason) {
    case 'unsupported':
      return "This browser can't make images from the page. Try a current version of Chrome, Safari, Firefox or Edge."
    case 'size':
      return 'The image came out at the wrong size, so it was not saved. Try the Standard size, or try again.'
    case 'encode':
      return "The browser ran out of memory while saving the image. Try the Standard size, or close other tabs and try again."
    default:
      return 'Something went wrong while drawing the poster. Please try again.'
  }
}

type ToCanvas = (node: HTMLElement, options: Record<string, unknown>) => Promise<HTMLCanvasElement>

export interface ExportDeps {
  toCanvas?: ToCanvas
  faces?: FontFaceSpec[]
  waitForFonts?: typeof waitForFonts
}

export interface ExportRequest {
  format: Pick<FormatSpec, 'width' | 'height'>
  scale: ExportScale
  background: string
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    } catch {
      resolve(null)
    }
  })
}

const nextFrame = () => new Promise<void>((resolve) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => resolve()) : setTimeout(resolve, 16)))

/**
 * Draws the poster node to a PNG of exactly format × scale pixels.
 * 1. Waits for the poster's fonts (document.fonts.ready and an explicit load of each face it uses).
 * 2. Embeds those fonts as data URLs, so the image never falls back to system fonts.
 * 3. Renders the node at its real size with html-to-image and checks the canvas size before encoding.
 */
export async function exportPosterPng(node: HTMLElement, request: ExportRequest, deps: ExportDeps = {}): Promise<Blob> {
  const faces = deps.faces ?? FONT_FACES
  const text = node.textContent ?? ''
  const expected = exportSize(request.format, request.scale)

  await (deps.waitForFonts ?? waitForFonts)(faces, text)
  // Let any settings change that just happened finish its layout before the copy is taken.
  await nextFrame()
  await nextFrame()

  const fontEmbedCSS = await buildFontEmbedCss(faces, text)

  let toCanvas = deps.toCanvas
  if (!toCanvas) {
    try {
      toCanvas = (await import('html-to-image')).toCanvas as unknown as ToCanvas
    } catch {
      throw new ExportError('unsupported', 'Could not load the image renderer')
    }
  }

  let canvas: HTMLCanvasElement
  try {
    canvas = await toCanvas(node, {
      width: request.format.width,
      height: request.format.height,
      canvasWidth: request.format.width,
      canvasHeight: request.format.height,
      pixelRatio: request.scale,
      backgroundColor: request.background,
      fontEmbedCSS,
      waitForFonts: true,
      skipAutoScale: true,
      cacheBust: false,
      // The poster sits inside a scaled preview; make sure the copy is drawn 1:1 and flush.
      style: { transform: 'none', margin: '0', boxShadow: 'none' },
    })
  } catch (error) {
    if (error instanceof ExportError) throw error
    throw new ExportError('render', error instanceof Error ? error.message : 'Render failed')
  }

  if (canvas.width !== expected.width || canvas.height !== expected.height) {
    throw new ExportError('size', `Expected ${expected.width}x${expected.height}, got ${canvas.width}x${canvas.height}`)
  }

  const blob = await canvasToBlob(canvas)
  if (!blob || blob.size === 0) throw new ExportError('encode', 'The canvas could not be encoded')
  return blob
}

/**
 * True on phones and tablets that can hand a file to the share sheet (iOS Safari, Android Chrome).
 * There "Save Image" puts the poster straight into Photos, which the plain download can't do on iOS.
 */
export function canShareImage(file: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof navigator.share !== 'function') return false
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  if (!coarse) return false
  try {
    return navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}
