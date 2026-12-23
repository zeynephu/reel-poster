/**
 * Where a looping screen recording of the phone export can go. Put a GIF at public/guide-mobile.gif and the
 * walkthrough shows it; until then (or if it fails to load) a drawn phone plays the same three steps, so the
 * dialog never shows a broken image.
 */
export const GUIDE_MEDIA_SRC = `${import.meta.env.BASE_URL}guide-mobile.gif`

export const MOBILE_STEPS: { title: string; detail: string }[] = [
  { title: 'Open the export page', detail: 'Tap Open Letterboxd Export Page above. Sign in if Letterboxd asks.' },
  { title: 'Tap Export your data', detail: 'The .zip saves to Downloads. On an iPhone it lands in the Files app.' },
  { title: 'Drop it here', detail: 'Come back to this tab, tap the upload area and pick the .zip.' },
]
