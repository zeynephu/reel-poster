/*
 * Saving the PNG. In a normal browser tab this is an <a download> click. Inside a claude.ai artifact the
 * page runs in a sandbox that ignores <a download>, so there the platform's `downloads` capability is used
 * instead, when it is available. Either way the caller also gets an object URL to show the image, as a
 * last resort for in-app browsers that block both.
 */

interface DownloadsApi {
  save(request: { filename: string; data: Blob }): Promise<{ status: string }>
}

interface ClaudeHost {
  use?: (name: string) => Promise<unknown>
}

let hostDownloads: Promise<DownloadsApi | null> | null = null

/** Asks the claude.ai host for its downloads capability once. Resolves null anywhere else. */
export function getHostDownloads(timeoutMs = 4000): Promise<DownloadsApi | null> {
  if (hostDownloads) return hostDownloads
  const host = (typeof window !== 'undefined' ? (window as unknown as { claude?: ClaudeHost }).claude : undefined) ?? null
  if (!host || typeof host.use !== 'function') return (hostDownloads = Promise.resolve(null))
  const asked = host
    .use('downloads')
    .then((api) => (api && typeof (api as DownloadsApi).save === 'function' ? (api as DownloadsApi) : null))
    .catch(() => null)
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))
  hostDownloads = Promise.race([asked, timeout])
  return hostDownloads
}

/** For tests. */
export function resetHostDownloads() {
  hostDownloads = null
}

function anchorDownload(url: string, fileName: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
}

export type SaveOutcome = 'saved' | 'declined' | 'browser'

/**
 * Saves the blob under fileName. Returns how it went and an object URL of the blob, which the caller
 * revokes when done. 'browser' means the browser download was started, which can't be confirmed.
 */
export async function saveBlob(blob: Blob, fileName: string): Promise<{ outcome: SaveOutcome; url: string }> {
  const url = URL.createObjectURL(blob)
  const host = await getHostDownloads()
  if (host) {
    try {
      await host.save({ filename: fileName, data: blob })
      return { outcome: 'saved', url }
    } catch (error) {
      const code = (error as { code?: string } | null)?.code
      if (code === 'declined') return { outcome: 'declined', url }
      // Any other refusal: fall through to the plain download, and the caller still offers the image.
    }
  }
  anchorDownload(url, fileName)
  return { outcome: 'browser', url }
}
