# BookMode — Full-Screen Distraction-Free Reader

Turn any website, article, PDF, EPUB, TXT, or Markdown file into a calm, full-screen book experience with hardcover binding, 3D page flipping, Hindi & English typography, themes, bookmarks, read-aloud audio, and a 1-click Chrome/Edge extension & bookmarklet.

## Features

- **Distraction-Free Book Mode**: Paste a public article/book URL, Scribd document link (official embed wrapper), or drop local files directly onto the window.
- **Hardcover PDF Book Opener**:
  - Local `.pdf` files are rendered privately via `pdfjs-dist` and saved in **IndexedDB** so they remain in your Recent Library across reloads.
  - Standalone front cover + 2-page open book spreads with spine crease, stitching, silk bookmark ribbon, gold corner accents, and stacked paper edges.
  - Effortless flipping via flanking **Prev / Next** arrows, clicking left/right page edges, corner page curls, mouse-wheel scroll, touch swipe, or keyboard arrows (`←` / `→` / `Space`), with optional 3D leaf animation and paper-turn sound.
  - Lazy visual **Pages** thumbnail grid, embedded PDF **TOC** outline extraction, in-PDF **Find** text search, `Fit Page` / `Fit Width`, zoom, and `Rotate 90°`.
- **Hindi (Devanagari) & English Typography**: `Lora`, `Inter`, `Noto Serif Devanagari`, `Noto Sans Devanagari`, and `JetBrains Mono` with 5 reading themes (`Paper`, `Sepia`, `Light`, `Slate`, `Night`), brightness & night-warmth filter, reading focus ruler, auto-flip timer, and Read Aloud TTS.
- **1-Click Browser Extension & Bookmarklet**:
  - Unpacked Chrome/Edge/Brave Manifest V3 extension in `extension/` (and downloadable as `/bookmode-extension.zip`).
  - Blanks out navbars, ads, sidebars, pop-ups, and footers on any open tab, keeps the book container or re-typesets clean text, and includes **Pick Area** to isolate any viewer container manually.
  - Try `/demo-noisy-site.html` for a live preview of website blanking.

## Local Development

```bash
npm install
npm run dev      # Dev server with /api middleware
npm run start    # Generates assets, builds dist/, and runs server.mjs on http://localhost:4173
```

## Notes

- BookMode only formats and isolates content already accessible in your browser. It does not bypass logins, paywalls, CAPTCHAs, or website embedding restrictions.
- Large remote PDFs over Vercel's serverless response limit can be downloaded and opened locally via **Open PDF** with no size cap.
