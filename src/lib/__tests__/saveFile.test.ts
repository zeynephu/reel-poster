// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetHostDownloads, saveBlob } from '../saveFile'

const blob = new Blob(['png'], { type: 'image/png' })
let click: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  resetHostDownloads()
  URL.createObjectURL = vi.fn(() => 'blob:x')
  click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})
afterEach(() => {
  delete (window as { claude?: unknown }).claude
  vi.restoreAllMocks()
})

function host(save: (r: { filename: string; data: Blob }) => Promise<{ status: string }>) {
  ;(window as { claude?: unknown }).claude = { use: async (name: string) => (name === 'downloads' ? { save } : null) }
}

describe('saveBlob', () => {
  it('uses a plain browser download outside claude.ai', async () => {
    expect(await saveBlob(blob, 'a.png')).toEqual({ outcome: 'browser', url: 'blob:x' })
    expect(click).toHaveBeenCalledTimes(1)
  })

  it("uses the artifact host's downloads capability when there is one", async () => {
    const save = vi.fn(async () => ({ status: 'saved' }))
    host(save)
    expect((await saveBlob(blob, 'a.png')).outcome).toBe('saved')
    expect(save).toHaveBeenCalledWith({ filename: 'a.png', data: blob })
    expect(click).not.toHaveBeenCalled()
  })

  it('reports a declined save without downloading anyway', async () => {
    host(() => Promise.reject({ code: 'declined', message: 'no' }))
    expect((await saveBlob(blob, 'a.png')).outcome).toBe('declined')
    expect(click).not.toHaveBeenCalled()
  })

  it('falls back to the browser download when the host refuses for another reason', async () => {
    host(() => Promise.reject({ code: 'unavailable', message: 'x' }))
    expect((await saveBlob(blob, 'a.png')).outcome).toBe('browser')
    expect(click).toHaveBeenCalledTimes(1)
  })
})
