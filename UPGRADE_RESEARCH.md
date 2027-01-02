# Deep Competitor Research & Upgrade Plan — `book-mode-reader`

**Brand Family:** Heritage & Editorial Reader  
**Purpose:** Full-screen distraction-free web article and long-form book reader.  
**Branch:** `upgrade` (branched fresh from `main`; `main` untouched)

## 1. Top 5 Competitors Studied
1. **Readwise Reader**
2. **Instapaper**
3. **Matter**
4. **Omnivore**
5. **Safari Reader**

## 2. Key Patterns Adopted (Original Implementation)
- **Keyboard-first velocity** (inspired by Linear, Raycast, Excalidraw): Instant `Ctrl+K` / `Cmd+K` Command Palette with action search and cross-studio app switching.
- **Distraction-free focus** (inspired by Readwise Reader, Lichess, Calm): One-tap / `Alt+F` Fullscreen Zen Mode and clean viewport ergonomics.
- **Resilient local-first feedback** (inspired by LocalSend, PairDrop, Obsidian): Automatic online/offline status notifications so users know local data stays safe.
- **Accessibility & Technical SEO** (WCAG 2.2 AA): Skip-to-content navigation, high-contrast `:focus-visible` rings, `prefers-reduced-motion`, canonical tags, OpenGraph/Twitter metadata, JSON-LD schema, `robots.txt`, `sitemap.xml`, and HSTS + tailored `Permissions-Policy` headers.

## 3. Upgrades Shipped in This Repo
- Live reading progress bar
- Instant A- / A+ typography scale
- Zen Fullscreen Reading Room
- Full SEO + JSON-LD + HSTS
