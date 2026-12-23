import { useEffect, useState } from 'react'
import { GUIDE_MEDIA_SRC, MOBILE_STEPS } from './mobileGuideData'
import './mobileGuide.css'

/** 'checking' until we know whether the recording exists, then 'ready' or 'missing'. */
type MediaState = 'checking' | 'ready' | 'missing'

/** Loads the recording off screen first, so a missing file never shows as a broken image. */
function useGuideMedia(src: string = GUIDE_MEDIA_SRC): MediaState {
  const [state, setState] = useState<MediaState>(() => (typeof Image === 'undefined' ? 'missing' : 'checking'))
  useEffect(() => {
    if (typeof Image === 'undefined') return
    let live = true
    const probe = new Image()
    probe.onload = () => live && setState(probe.naturalWidth > 0 ? 'ready' : 'missing')
    probe.onerror = () => live && setState('missing')
    probe.src = src
    return () => {
      live = false
      probe.onload = null
      probe.onerror = null
    }
  }, [src])
  return state
}

/** The 3-step walkthrough for phones in the help dialog. */
export function MobileGuide() {
  const media = useGuideMedia()
  return (
    <section aria-labelledby="mobile-guide-heading" className="rounded-xl border border-line bg-paper/60 p-4" data-testid="mobile-guide">
      <p id="mobile-guide-heading" className="mb-3 font-semibold text-ink">
        On your phone: three taps
      </p>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="mg-slot" data-testid="mobile-guide-media" data-state={media}>
          {media === 'ready' ? (
            <img src={GUIDE_MEDIA_SRC} alt="Screen recording: exporting from Letterboxd on a phone and dropping the .zip here" className="mg-media" />
          ) : (
            <PhoneMockup />
          )}
        </div>
        <ol className="w-full space-y-3">
          {MOBILE_STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="mg-step-num" data-step={i + 1} aria-hidden="true">
                {i + 1}
              </span>
              <span>
                <span className="block font-medium text-ink">{step.title}</span>
                <span className="block text-xs text-muted">{step.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** A drawn phone that loops through the three steps. Decorative: the list beside it says the same thing. */
export function PhoneMockup() {
  return (
    <div className="mg-phone" aria-hidden="true" data-testid="phone-mockup">
      <div className="mg-notch" />
      <div className="mg-screen">
        <div className="mg-frame mg-frame-1">
          <div className="mg-url">letterboxd.com/settings/data</div>
          <div className="mg-line mg-w70" />
          <div className="mg-line mg-w50" />
          <div className="mg-btn">Export your data</div>
          <div className="mg-line mg-w60" />
          <span className="mg-tap" />
        </div>
        <div className="mg-frame mg-frame-2">
          <div className="mg-sheet">
            <div className="mg-file">
              <span className="mg-file-icon">ZIP</span>
              <span className="mg-file-name">letterboxd-export.zip</span>
            </div>
            <div className="mg-progress">
              <span />
            </div>
            <div className="mg-done">✓ Downloaded</div>
          </div>
        </div>
        <div className="mg-frame mg-frame-3">
          <div className="mg-app">
            Reel<b>/</b>Poster
          </div>
          <div className="mg-drop">
            <span className="mg-drop-zip">ZIP</span>
            <span className="mg-drop-text">Drop your .zip</span>
          </div>
          <div className="mg-poster">
            <span />
            <span />
            <span />
          </div>
          <span className="mg-tap mg-tap-3" />
        </div>
      </div>
      <div className="mg-dots">
        <span className="mg-dot mg-dot-1" />
        <span className="mg-dot mg-dot-2" />
        <span className="mg-dot mg-dot-3" />
      </div>
    </div>
  )
}
