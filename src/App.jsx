import { useState, useEffect, useCallback, useRef } from 'react';
import { BookOpen, Puzzle, Home, Sun, Moon, FileUp } from 'lucide-react';
import { SAMPLE_BOOKS } from './data/sampleBooks.js';
import {
  loadSettings,
  saveSettings,
  loadHomeTheme,
  saveHomeTheme,
  loadLibrary,
  saveBookToLibrary,
  removeBookFromLibrary,
  loadAllProgress,
} from './utils/storage.js';
import { savePdfBinary, loadPdfBinary, deletePdfBinary } from './utils/pdfStore.js';
import { loadBookFromUrl, parseLocalFile, parsePlainTextBook } from './utils/parsers.js';
import HomeView from './components/HomeView.jsx';
import ExtensionView from './components/ExtensionView.jsx';
import ReaderView from './components/ReaderView.jsx';
import PasteModal from './components/PasteModal.jsx';
import Toast from './components/Toast.jsx';

export default function App() {
  const [view, setView] = useState('home'); // home | extension | reader
  const [homeTheme, setHomeTheme] = useState(() => loadHomeTheme());
  const [settings, setSettings] = useState(() => loadSettings());
  const [library, setLibrary] = useState(() => loadLibrary());
  const [progressMap, setProgressMap] = useState(() => loadAllProgress());
  const [activeBook, setActiveBook] = useState(null);
  const [activePage, setActivePage] = useState(0);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [globalDrag, setGlobalDrag] = useState(false);
  const dragCounterRef = useRef(0);
  const quickPdfInputRef = useRef(null);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveHomeTheme(homeTheme);
  }, [homeTheme]);

  const notify = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(window.__bmToastTimer);
    window.__bmToastTimer = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const openBook = useCallback(async (book, startPage = 0) => {
    let hydrated = book;
    if (book.kind === 'pdf' && !book.pdfData) {
      const savedBuf = await loadPdfBinary(book.id);
      if (!savedBuf) {
        notify('PDF file was cleared from browser storage. Please open it again.');
        return;
      }
      hydrated = { ...book, pdfData: savedBuf };
    }
    setActiveBook(hydrated);
    setActivePage(startPage);
    setView('reader');
    if (
      hydrated.kind === 'text' ||
      hydrated.kind === 'scribd' ||
      hydrated.kind === 'pdf-url' ||
      hydrated.kind === 'pdf'
    ) {
      const updated = saveBookToLibrary(hydrated);
      setLibrary(updated);
    }
  }, [notify]);

  const closeReader = useCallback(() => {
    setView('home');
    setActiveBook(null);
    setProgressMap(loadAllProgress());
  }, []);

  const handleLoadUrl = async (url) => {
    setLoadingUrl(true);
    setUrlError('');
    try {
      const book = await loadBookFromUrl(url);
      await openBook(book, 0);
      notify(`Opened "${book.title}" in Book Mode`);
    } catch (err) {
      setUrlError(err?.message || 'Could not load that URL.');
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleUploadFile = useCallback(async (file) => {
    try {
      const book = await parseLocalFile(file);
      if (book.kind === 'pdf' && book.pdfData) {
        const stored = await savePdfBinary(book.id, book.pdfData);
        if (stored) {
          notify(`Opened "${book.title}" & saved in Recent Library`);
        } else {
          notify(`Opened "${book.title}" in Book Mode`);
        }
      } else {
        notify(`Opened "${book.title}"`);
      }
      await openBook(book, 0);
    } catch (err) {
      notify(err?.message || 'Could not read that file.');
    }
  }, [openBook, notify]);

  const handleOpenSamplePdf = useCallback(() => {
    const saved = progressMap['sample-pdf-calm-reading'];
    const samplePdfBook = {
      id: 'sample-pdf-calm-reading',
      kind: 'pdf-url',
      title: 'The Art of Calm Reading',
      subtitle: '8-page sample PDF book with chapters & cover',
      author: 'BookMode Library',
      badge: 'Sample PDF',
      proxyUrl: '/sample-book.pdf',
      coverGradient: 'linear-gradient(155deg, #6e3425 0%, #924b2e 55%, #b4532a 100%)',
    };
    openBook(samplePdfBook, saved?.pageIndex || 0);
    notify('Opened Sample PDF in hardcover Book Mode');
  }, [openBook, progressMap, notify]);

  const handleCreatePastedBook = (title, text) => {
    const book = parsePlainTextBook(text, title, 'Pasted Text');
    setPasteOpen(false);
    openBook(book, 0);
    notify('Converted text into Book Mode');
  };

  const handleDeleteBook = (bookId) => {
    deletePdfBinary(bookId);
    const next = removeBookFromLibrary(bookId);
    setLibrary(next);
    notify('Removed from library');
  };

  // Global drag-and-drop PDF / book opener anywhere on the window
  useEffect(() => {
    const onDragEnter = (e) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      dragCounterRef.current += 1;
      setGlobalDrag(true);
    };
    const onDragOver = (e) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) setGlobalDrag(false);
    };
    const onDrop = (e) => {
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      dragCounterRef.current = 0;
      setGlobalDrag(false);
      handleUploadFile(e.dataTransfer.files[0]);
    };
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleUploadFile]);

  const hiddenPdfPicker = (
    <input
      ref={quickPdfInputRef}
      type="file"
      accept=".pdf,.epub,.txt,.md,.markdown,.html,.htm"
      style={{ display: 'none' }}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) handleUploadFile(f);
        e.target.value = '';
      }}
    />
  );

  const dropOverlay = globalDrag ? (
    <div className="global-drop-overlay" role="status">
      <div className="global-drop-box">
        <FileUp size={40} />
        <h2>Drop to Open in Book Mode</h2>
        <p>PDF, EPUB, TXT, Markdown &amp; HTML files open privately in full-screen hardcover view</p>
      </div>
    </div>
  ) : null;

  if (view === 'reader' && activeBook) {
    return (
      <>
        {hiddenPdfPicker}
        <ReaderView
          book={activeBook}
          initialPage={activePage}
          settings={settings}
          onUpdateSettings={updateSettings}
          onClose={closeReader}
          onRequestUploadPdf={() => quickPdfInputRef.current?.click()}
          onOpenExtension={() => {
            setView('extension');
            setActiveBook(null);
            if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
          }}
          onNotify={notify}
        />
        {dropOverlay}
        <Toast message={toastMsg} />
      </>
    );
  }

  return (
    <div className="home-shell" data-home-theme={homeTheme}>
      {hiddenPdfPicker}
      <header className="home-header">
        <div className="home-header-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => setView('home')}
          >
            <span className="brand-mark">
              <BookOpen size={16} strokeWidth={2.1} />
            </span>
            <span className="brand-wordmark">BookMode</span>
          </button>

          <nav className="header-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-pill ${view === 'home' ? 'active' : ''}`}
              onClick={() => setView('home')}
            >
              <Home size={14} strokeWidth={2} />
              <span className="nav-label">Library</span>
            </button>
            <button
              type="button"
              className={`nav-pill ${view === 'extension' ? 'active' : ''}`}
              onClick={() => setView('extension')}
            >
              <Puzzle size={14} strokeWidth={2} />
              <span className="nav-label">Extension</span>
            </button>
            <span className="nav-divider" aria-hidden="true" />
            <button
              type="button"
              className="btn-primary btn-header-cta"
              onClick={() => quickPdfInputRef.current?.click()}
            >
              <FileUp size={14} strokeWidth={2} />
              <span className="nav-label">Open PDF</span>
            </button>
            <button
              type="button"
              className="icon-btn-soft"
              title={`Switch to ${homeTheme === 'dark' ? 'light' : 'dark'} appearance`}
              aria-label={`Switch to ${homeTheme === 'dark' ? 'light' : 'dark'} appearance`}
              onClick={() => setHomeTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {homeTheme === 'dark' ? <Sun size={15} strokeWidth={2} /> : <Moon size={15} strokeWidth={2} />}
            </button>
          </nav>
        </div>
      </header>

      {view === 'home' ? (
        <HomeView
          sampleBooks={SAMPLE_BOOKS}
          library={library}
          progressMap={progressMap}
          onOpenBook={openBook}
          onOpenSamplePdf={handleOpenSamplePdf}
          onDeleteBook={handleDeleteBook}
          onLoadUrl={handleLoadUrl}
          onUploadFile={handleUploadFile}
          onOpenPaste={() => setPasteOpen(true)}
          onOpenExtension={() => setView('extension')}
          loadingUrl={loadingUrl}
          urlError={urlError}
          onClearError={() => setUrlError('')}
        />
      ) : (
        <ExtensionView onNotify={notify} />
      )}

      {pasteOpen && (
        <PasteModal
          onClose={() => setPasteOpen(false)}
          onCreate={handleCreatePastedBook}
        />
      )}

      {dropOverlay}
      <Toast message={toastMsg} />
    </div>
  );
}
