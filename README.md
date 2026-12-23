# Reel/Poster (working name)

A privacy-first web app that turns a Letterboxd export (a CSV, or the whole .zip) into a designed poster
and downloads it as a PNG. Everything runs in the browser. There is no backend, and the production build
ships a Content Security Policy with `connect-src 'none'`, so the page cannot send data anywhere. It makes
no outside requests at all, fonts included.

**Step 1:** landing screen, drag-and-drop upload, sample data, a robust CSV parser and a stats preview.

**Step 2:** once data loads, a split-screen poster workspace: controls on the left, a live
poster on the right (stacked on phones, poster first).

**Step 3:** PNG export and polish.

**v2.1 (this version):** less friction getting started, above all on phones. See below.

**v2.0:** a more shareable, "Wrapped for Letterboxd" poster, still 100% in the browser.

- **Smart ZIP merger:** drop the whole export `.zip` and the app reads `diary.csv`, `ratings.csv` and
  `watched.csv` together, so films you only rated or ticked as watched still count. Diary rows are kept as
  they are (one per viewing, rewatches included); a film only in `ratings.csv` is added once with its rating;
  a film only in `watched.csv` is added once, unrated. Films are matched by **Name + Year**. A diary film you
  never rated in the diary takes its rating from `ratings.csv` (on its latest viewing). Dropping two or three
  of those CSVs at once merges them the same way. The notice says how many films were added from each file,
  and All stats shows the breakdown. When only one file in the ZIP has films, it is used on its own as before.
- **Year Filter:** in the sidebar, `All Time` or any year that has a watch date (newest first). It filters the
  poster and All stats together (All stats has the same chips). A film belongs to the year of its Watched
  Date, or of its Date in files without one. A suggested subtitle follows the year; one you typed stays.
  Within one year the stats band shows the busiest month instead of the busiest year. Films without any date
  only count under All Time, and the sidebar says so.
- **Cinephile Persona:** a stamp on the poster (switch: *Cinephile Persona stamp*), picked from the stats of
  the selected year. See the persona rules below.
- **Two new templates**, next to the three themes:
  - **Cinema Ticket:** a vintage paper ticket on a coloured backdrop, "Admit one" band, ticket number
    (`No. 000066`), field cells in monospace, a decade chart, a numbered programme, a perforated line with
    punched notches, and a stub with the persona stamp and a barcode-style footer. 9:16 stands the ticket
    upright with the stub at the bottom; 4:5 lays it on its side with the stub on the right.
  - **Receipt:** a thermal till receipt in monospace on a pastel (or black) backdrop, with torn edges. Each
    film is a line item whose "price" is its rating in dots (●●●●◐), or the date watched when there are no
    ratings; item count, average and top decade are the subtotals, and the total is your film count.
  Both work in 9:16 and 4:5, with every section switch, and export at High-res and Standard like the themes.
  The barcode is decorative: it is drawn from the title, count and year and encodes nothing.
- **Activity heatmap** in All stats: a GitHub-style calendar (weeks as columns, Monday first) for the
  selected year, or under All Time for the latest year with dates, with total films, days with a film,
  longest streak and busiest day. On phones it scrolls sideways and opens at your latest activity.
- Export file names now carry the year and template, e.g. `my-film-archive-2025-ticket-story-2160x3840.png`.

- **Download Poster (PNG)** renders the poster element itself with `html-to-image`, never the scaled preview,
  so there are no frames, shadows, rounded corners or scrollbars in the file. Two sizes:
  - **High-res (default):** pixel ratio 2, so 2160 × 3840 for 9:16 and 2160 × 2700 for 4:5. Same layout, twice the pixels.
  - **Standard:** pixel ratio 1, exactly 1080 × 1920 or 1080 × 1350.
  Pixel ratio 3 is left out on purpose: 3240 × 5760 is over the canvas size iOS Safari allows.
  The export checks the canvas is exactly the expected size before saving, or reports an error.
- **Fonts:** before capturing, the export loads every font face the poster's text needs, awaits
  `document.fonts.ready`, and embeds those faces as data URLs (`fontEmbedCSS`), so the PNG never falls back
  to system fonts. Only the subsets the text uses are embedded, so Turkish, Polish, Cyrillic, Greek and
  Vietnamese titles keep the right fonts too.
- While exporting, the button shows a spinner and is disabled. A toast confirms the file name, or explains
  a failure with **Try again**. On phones that can share files there is **Save to Photos**; everywhere there is
  **Didn't download? View image**, which shows the PNG to press-and-hold or right-click (for in-app
  browsers and sandboxes that block downloads). Inside a claude.ai artifact, where `<a download>` is
  ignored, the save goes through the host's `downloads` capability instead (`src/lib/saveFile.ts`).
- **Upload Different CSV** in the workspace picks a new CSV or ZIP without leaving the poster. The current
  poster stays until the new file is ready; if the new file can't be used, the poster stays and an error
  explains why. Format, theme, accent and watermark carry over. **Start over** returns to the landing page.
- **Whole export ZIP:** drop the .zip straight from Letterboxd (or pick it). It is opened in the browser with
  JSZip. (In v2.0 the files inside are merged; see above.)
- **How do I get my CSV?** opens a help dialog with the export steps and a tip that diary.csv gives the best results.

- Formats: 9:16 story (1080 × 1920 px) and 4:5 poster/feed (1080 × 1350 px). The poster is laid out at
  that exact pixel size and the preview scales it with a CSS transform, so export can render it 1:1.
- Themes: Editorial Light, Midnight Cinema and Vintage Film, with four curated accents each.
- Text: editable title (default "My Film Archive") and an optional subtitle, prefilled with the years in the file.
- Section switches: average rating badge, release decade chart, top or recent films list, footer watermark
  (on by default). A section the file can't fill (no ratings, no release years) is locked off, and without
  ratings the list shows recently watched films.
- The step 1 stats stay available under "All stats".

## v2.1: quick start

- **Open Letterboxd Export Page →** sits inside the upload area and at the top of the *How do I get my CSV?*
  dialog. It is a plain link to `https://letterboxd.com/settings/data/` (`target="_blank"`,
  `rel="noopener noreferrer"`), with a note that it opens their Letterboxd settings in a new tab, where
  **Export your data** downloads the `.zip` in one tap, even on a phone. The link sends nothing from this app.
  In the upload area it sits below the part that opens the file picker, so it is never a link inside a button,
  and a drop anywhere in the dashed area still works.
- **Quick Mode (Top 4, no upload):** under the upload area, *Don't want to export? Build a Top 4 poster manually*
  opens a short form: an optional display name or handle, up to four films (title, optional year, optional
  rating from ½ to 5 stars), and an optional persona stamp (any of the eight personas, *No stamp*, or
  *Write my own…* with a name and tagline). **Generate Poster** goes straight to the usual workspace, so all
  five looks (Editorial, Midnight, Vintage, Cinema Ticket, Receipt), both formats and the High-res and
  Standard PNG export work as they do for a file.
  - The films become a small export of kind `quick` (`src/lib/quickMode.ts`), so nothing downstream needs a
    second code path. Their order is kept as typed (list mode `favourites`), not sorted by rating.
  - Title: *My Top 4*, or *Zeynep's Top 4* with a name (the count follows the films). Subtitle: *All-time
    favourites*. The masthead says *Letterboxd · Top 4* and *Hand-picked*; the footer says *A hand-picked
    Top 4*; the receipt's cashier is the name.
  - The stats band shows Favourites, the average of the ratings given and the favourite decade. Sections the
    form can't fill lock off with a hint (no ratings: no badge; no years: no decade chart). Films without a
    rating show no stars.
  - The persona stamp shows the persona picked, never one computed from four films. *No stamp* starts with the
    switch off; the switch still works.
  - There is no Year filter and no All stats tab for a Top 4. **Edit films** goes back to the form with
    everything as typed; **Upload a CSV instead** swaps in a real export; **Start over** clears the form.
  - Checks: at least one film; years are four digits from 1870 to five years ahead (letters can't be typed);
    the same film (title + year) twice is flagged; a custom persona needs a name. Focus moves to the first
    thing to fix.
- **Phone walkthrough** in the help dialog: three steps (open the export page, tap Export your data, drop
  the .zip here) beside a slot for a looping screen recording. Put a GIF at `public/guide-mobile.gif` and it
  shows there. Until then, or if it fails to load, a drawn phone plays the three steps in a CSS loop
  (still on its first frame for people who turn off motion). The GIF is loaded off screen first, so a
  missing file never shows as a broken image.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit + UI smoke tests (Vitest)
npm run build      # type-checks, then builds to dist/
npm run preview    # serves dist/ locally
```

`dist/` is a plain static site with relative paths, so it can be opened from any static host.
Set `SKIP_CSP=1` when building for a host that applies its own policy.

## Stack

Vite, React 19, TypeScript, Tailwind CSS v4, PapaParse, Vitest (+ jsdom and Testing Library for UI tests).
Export: html-to-image (loaded only when you export). ZIP: JSZip (loaded only when you drop a ZIP).

Fonts: Instrument Serif (display), Inter (body and UI) and JetBrains Mono (stats and dates), the same Google
Fonts families as step 2, now bundled through Fontsource instead of loaded from fonts.googleapis.com. This is
what makes the PNG export reliable: the export pulls the font files in as data URLs from the app's own
scripts (`?inline` imports), so it needs no network access and works offline. The CSP no longer lists any
Google host; `font-src 'self' data:` lets the exported image carry its fonts. `src/lib/fontFaces.ts` is
generated from the Fontsource CSS by `scripts/genfonts.mjs` (run `node scripts/genfonts.mjs .` after updating
the font packages).

## Layout

```
src/
  lib/                     pure logic, no DOM
    types.ts               shared types
    parseLetterboxd.ts     CSV text -> ParsedExport (never throws)
    computeStats.ts        ParsedExport -> LetterboxdStats
    readExportFile.ts      File checks (type, size), whole-export ZIP reading, then parse and merge
    mergeExports.ts        merges diary, ratings and watched by Name + Year
    yearFilter.ts          years in the data, filtering by watch year
    persona.ts             the Cinephile Persona rules (and the list Quick Mode picks from)
    quickMode.ts           Quick Mode: form checks and the Top 4 as an export of kind 'quick'
    heatmap.ts             the activity calendar (weeks, levels, streaks)
    exportPoster.ts        PNG export: sizes, file names, font wait, render, size check
    saveFile.ts            saves the PNG: browser download, or the claude.ai host's downloads capability
    fonts.ts               font registration, unicode-range subsetting, @font-face embed CSS
    fontFaces.ts           generated list of the bundled font files
    appState.ts            reducer: idle -> loading -> ready / error
    poster.ts              poster settings reducer, formats, themes, layout helpers
    sampleData.ts          seeded mock diary/ratings/watched CSVs
    format.ts              stars, dates, plurals
    __tests__/             parser, stats, file and reducer tests
  components/
    Landing.tsx            hero, upload, sample buttons, privacy note
    UploadZone.tsx         drag-and-drop + keyboard-accessible picker, with the export page link
    ExportShortcut.tsx     "Open Letterboxd Export Page →" link and its note
    QuickModeForm.tsx      the Quick Mode Top 4 form
    guide/MobileGuide.tsx  phone walkthrough in the help dialog (GIF slot, drawn phone fallback)
    Workspace.tsx          split screen once data is loaded (poster / all stats), Upload Different CSV
    HelpModal.tsx          "How do I get my CSV?" dialog
    Modal.tsx              accessible dialog (Escape, backdrop, focus trap, focus return, scroll lock)
    poster/ExportPanel.tsx size choice, Download Poster (PNG), toast, fallback image viewer
    poster/Poster.tsx      the poster at its real pixel size
    poster/poster.css      poster layout in poster pixels, per format and theme
    poster/PosterPreview.tsx  scales the poster to fit (ResizeObserver + transform)
    poster/PosterControls.tsx year, format, theme/template, accent, text and section controls
    poster/posterData.ts   what every layout draws, worked out once
    poster/TicketLayout.tsx  Cinema Ticket template
    poster/ReceiptLayout.tsx Receipt template
    poster/parts.tsx       stars, rating dots, persona stamp, barcode
    poster/templates.css   persona stamp, ticket and receipt styles
    YearFilter.tsx         All Time / year chips (sidebar and All stats)
    Heatmap.tsx            GitHub-style calendar
    StatsPanel.tsx         full stats view
    charts.tsx             div-based bar and column charts
  __tests__/App.test.tsx   UI smoke tests in jsdom
  __tests__/Workspace.test.tsx  poster workspace UI tests
  __tests__/Step3.test.tsx  ZIP drop, Upload Different CSV, help dialog, export button states
  __tests__/V2.test.tsx  year filter, persona stamp, ticket and receipt templates, heatmap, template export
  __tests__/QuickMode.test.tsx  export link, phone walkthrough, Quick Mode form, templates and export
scripts/genfonts.mjs       regenerates src/lib/fontFaces.ts
```

## Parser rules

- Columns are found by header name, ignoring case, spacing and order, never by position.
  Accepted: `Date`, `Name`, `Year`, `Letterboxd URI`, `Rating`, `Rewatch`, `Tags`, `Watched Date` (plus a few aliases).
- File kind is detected from headers: diary (Watched Date or Rewatch), reviews (Review), ratings (Rating), else watched.
- A UTF-8 BOM, Windows line endings, quoted commas, quotes and line breaks in titles, and `;`-separated files are handled.
- Blank and separator-only rows are ignored. Rows with no title, or with extra non-empty fields (an unquoted comma), are skipped and counted.
- Bad years, ratings and dates become `null`, never `NaN`. Ratings must be 0.5 to 5 and are rounded to half stars.
- Dates are parsed as plain calendar dates (no time zone shift).
- Friendly errors: empty file, non-CSV type, damaged ZIP, ZIP with no export CSV, binary data, JSON/HTML, no `Name` column, no usable rows, over 20 MB.

## ZIP rules

- A file is treated as a ZIP by its `.zip` name or ZIP type, or when a file named `.csv` is really a ZIP.
- Files inside `deleted/`, `orphaned/`, `likes/`, `lists/` and macOS `__MACOSX` / `._` files are ignored.
- `diary.csv`, `ratings.csv` and `watched.csv` are all read and merged (v2.0). If the export was zipped inside an extra folder, the copy nearest the top wins.
- A file with no films (an empty diary is common) is left out of the merge; if only one file has films, it is used on its own and the app says so.
- ZIPs up to 100 MB and CSVs inside up to 20 MB.

## Persona rules

Each rule scores how strongly the stats fit it (1 = just qualifies); the strongest wins, ties going to the
earlier rule. With nothing that fits, the persona is **Curious Cinephile**.

| Persona | When |
| --- | --- |
| Tough Critic | average rating 3.1 or lower, over at least 5 ratings |
| Generous Cinephile | average rating 3.9 or higher, over at least 5 ratings |
| Golden Era Explorer | 25% or more of the films came out before 1970 |
| Modernist | 60% or more came out in the 6 years up to the newest film in the file |
| Comfort Rewatcher | 12% or more of the diary entries are rewatches (at least 3) |
| Marathon Viewer | 150 or more films in the busiest year |
| Decade Hopper | films from 7 or more decades |

The era rules need at least 5 films with a release year. The All stats view shows the persona and the fact
it was picked from.

## Stats

- Films watched: unique films (name + year). Diary files also show entries and rewatches.
- Average rating and rating distribution: only rated rows, only when a Rating column has values.
- Highlights: top rated (latest rating per film wins), else most recently watched, else last rows in the file. Up to 20 are kept (the receipt lists the most); All stats shows ten.
- Most active year and month: from Watched Date, falling back to Date per row. Ties go to the more recent period.
- Release decades (gaps filled with zero), top release years, oldest and newest film.

Not affiliated with Letterboxd.
