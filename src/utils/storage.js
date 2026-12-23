const SETTINGS_KEY = 'bookmode:settings:v1';
const LIBRARY_KEY = 'bookmode:library:v1';
const PROGRESS_KEY = 'bookmode:progress:v1';
const BOOKMARKS_KEY = 'bookmode:bookmarks:v1';
const HOME_THEME_KEY = 'bookmode:home-theme:v1';

export const DEFAULT_SETTINGS = {
  theme: 'paper', // paper | sepia | daylight | slate | midnight
  layout: 'spread', // single | spread | scroll
  fontFamily: 'serif', // serif | sans | hi-serif | hi-sans | mono
  fontSize: 19, // px
  lineHeight: 1.72,
  maxWidth: 740, // px for single/scroll
  textAlign: 'left', // left | justify
  brightness: 100, // 45..115
  warmth: 0, // 0..60
  rulerEnabled: false,
  autoHideHud: true,
  autoFlipEnabled: false,
  autoFlipSeconds: 18,
  ttsRate: 1.0,
  ttsVoice: '',
  pdfZoom: 1.0,
  pdfFit: 'page', // page | width | custom
  pdfRotate: 0, // 0 | 90 | 180 | 270
  pdfCoverSingle: true, // keep page 1 as standalone cover in 2-page spread
  wheelFlip: true, // scroll wheel flips pages in spread/single mode
  scribdWidth: 86, // %
  scribdFilter: 'theme', // original | theme | invert | sepia
  showFlipArrows: true,
  flipAnimation: true,
  flipSound: false,
  bookFrameStyle: 'classic', // classic | minimal
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadHomeTheme() {
  try {
    return localStorage.getItem(HOME_THEME_KEY) || 'light';
  } catch {
    return 'light';
  }
}

export function saveHomeTheme(theme) {
  try {
    localStorage.setItem(HOME_THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadLibrary() {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveBookToLibrary(book) {
  try {
    const isStorable =
      book.kind === 'text' ||
      book.kind === 'scribd' ||
      book.kind === 'pdf-url' ||
      book.kind === 'pdf';
    if (!isStorable) return loadLibrary();
    const list = loadLibrary().filter((b) => b.id !== book.id);
    const lightweight = { ...book };
    // Never write raw PDF ArrayBuffers into localStorage; IndexedDB holds those separately.
    delete lightweight.pdfData;
    const next = [lightweight, ...list].slice(0, 18);
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      return next;
    } catch {
      // Trim older items if storage gets full
      const trimmed = next.slice(0, 5);
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(trimmed));
      return trimmed;
    }
  } catch {
    return loadLibrary();
  }
}

export function removeBookFromLibrary(bookId) {
  try {
    const next = loadLibrary().filter((b) => b.id !== bookId);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function loadAllProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveBookProgress(bookId, pageIndex, totalPages) {
  try {
    const all = loadAllProgress();
    all[bookId] = {
      pageIndex,
      totalPages,
      percent: totalPages > 0 ? Math.round(((pageIndex + 1) / totalPages) * 100) : 0,
      updatedAt: Date.now(),
    };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function loadBookmarks(bookId) {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    return Array.isArray(all[bookId]) ? all[bookId] : [];
  } catch {
    return [];
  }
}

export function saveBookmarks(bookId, list) {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[bookId] = list;
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}
