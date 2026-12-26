import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  List,
  Search,
  Bookmark,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Volume2,
  Square,
  Pause,
  Play,
  LayoutGrid,
} from 'lucide-react';
import { paginateBook, estimateMinutesLeft } from '../utils/paginator.js';
import { loadBookmarks, saveBookmarks, saveBookProgress } from '../utils/storage.js';
import { playPageFlipSound } from '../utils/flipSound.js';
import TextBookStage from './TextBookStage.jsx';
import PdfBookStage, { getPdfSpreadPair } from './PdfBookStage.jsx';
import ScribdEmbedStage from './ScribdEmbedStage.jsx';
import ControlDrawer from './ControlDrawer.jsx';
import TocDrawer from './TocDrawer.jsx';
import ShortcutsModal from './ShortcutsModal.jsx';

const THEME_DOTS = [
  { id: 'paper', color: '#fdfbf7', border: '#cec5b5', label: 'Paper' },
  { id: 'sepia', color: '#f3e8d2', border: '#c4b192', label: 'Classic Folio' },
  { id: 'daylight', color: '#ffffff', border: '#d4d0c8', label: 'Light' },
  { id: 'slate', color: '#22262d', border: '#464d59', label: 'Slate' },
  { id: 'midnight', color: '#1c1916', border: '#3d3630', label: 'Charcoal' },
];

export default function ReaderView({
  book,
  initialPage = 0,
  settings,
  onUpdateSettings,
  onClose,
  onOpenExtension,
  onRequestUploadPdf,
  onNotify,
}) {
  const rootRef = useRef(null);
  const hudTimerRef = useRef(null);
  const wheelLockRef = useRef(0);
  const touchStartXRef = useRef(null);

  const [currentPage, setCurrentPage] = useState(initialPage);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfOutline, setPdfOutline] = useState([]);
  const [hudVisible, setHudVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [tocTab, setTocTab] = useState('toc');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rulerY, setRulerY] = useState(() => Math.round(window.innerHeight * 0.45));
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarks, setBookmarks] = useState(() => loadBookmarks(book.id));
  const [jumpValue, setJumpValue] = useState(String(initialPage + 1));
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [flipDir, setFlipDir] = useState(null);
  const [flipSeq, setFlipSeq] = useState(0);

  const isText = book.kind === 'text';
  const isPdf = book.kind === 'pdf' || book.kind === 'pdf-url';
  const isScribd = book.kind === 'scribd';
  const coverSingle = settings.pdfCoverSingle !== false;

  const paginated = useMemo(() => {
    if (!isText) return { pages: [], toc: [], totalWords: 0 };
    return paginateBook(book.chapters, settings.fontSize, settings.lineHeight);
  }, [isText, book.chapters, settings.fontSize, settings.lineHeight]);

  const totalPages = isText
    ? Math.max(1, paginated.pages.length)
    : isPdf
    ? Math.max(1, pdfTotalPages)
    : 1;

  // Reset PDF page index safely if book changes
  useEffect(() => {
    setCurrentPage(initialPage);
    setBookmarks(loadBookmarks(book.id));
    setPdfOutline([]);
  }, [book.id, initialPage]);

  useEffect(() => {
    if (currentPage >= totalPages) {
      setCurrentPage(Math.max(0, totalPages - 1));
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    setJumpValue(String(currentPage + 1));
    if (!isScribd && totalPages > 0) {
      saveBookProgress(book.id, currentPage, totalPages);
    }
  }, [book.id, currentPage, totalPages, isScribd]);

  const stepSize = settings.layout === 'spread' ? 2 : 1;

  const goToPage = useCallback(
    (idx, dir = null) => {
      const clamped = Math.max(0, Math.min(totalPages - 1, idx));
      if (clamped !== currentPage) {
        const direction = dir || (clamped > currentPage ? 'next' : 'prev');
        setFlipDir(direction);
        setFlipSeq((n) => n + 1);
        if (settings.flipSound) playPageFlipSound();
      }
      setCurrentPage(clamped);
    },
    [totalPages, currentPage, settings.flipSound]
  );

  // Synced spread pairing for PDF vs Text
  const pdfSpread = isPdf && settings.layout === 'spread'
    ? getPdfSpreadPair(currentPage, totalPages, coverSingle)
    : null;

  const canPrev = isPdf && pdfSpread
    ? (pdfSpread.left ? pdfSpread.left > 1 : currentPage > 0)
    : currentPage > 0;

  const canNext = isPdf && pdfSpread
    ? (pdfSpread.right ? pdfSpread.right < totalPages : pdfSpread.left < totalPages)
    : settings.layout === 'spread'
    ? (currentPage % 2 === 0 ? currentPage : currentPage - 1) + 2 < totalPages
    : currentPage < totalPages - 1;

  const nextPage = useCallback(() => {
    if (!canNext) return;
    if (isPdf && pdfSpread) {
      const nextNum = pdfSpread.isCover ? 2 : (pdfSpread.right || pdfSpread.left) + 1;
      goToPage(nextNum - 1, 'next');
    } else if (settings.layout === 'spread') {
      const left = currentPage % 2 === 0 ? currentPage : currentPage - 1;
      goToPage(left + 2, 'next');
    } else {
      goToPage(currentPage + 1, 'next');
    }
  }, [canNext, isPdf, pdfSpread, settings.layout, currentPage, goToPage]);

  const prevPage = useCallback(() => {
    if (!canPrev) return;
    if (isPdf && pdfSpread) {
      const prevNum = Math.max(1, (pdfSpread.left || pdfSpread.right) - 1);
      goToPage(prevNum - 1, 'prev');
    } else if (settings.layout === 'spread') {
      const left = currentPage % 2 === 0 ? currentPage : currentPage - 1;
      goToPage(left - 2, 'prev');
    } else {
      goToPage(currentPage - 1, 'prev');
    }
  }, [canPrev, isPdf, pdfSpread, settings.layout, currentPage, goToPage]);

  const openDrawerTab = (tab) => {
    setTocTab(tab);
    setTocOpen(true);
    setSettingsOpen(false);
  };

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {
        onNotify('Press F11 if fullscreen is blocked by your browser.');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [onNotify]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Auto-hide HUD
  const pokeHud = useCallback(() => {
    setHudVisible(true);
    clearTimeout(hudTimerRef.current);
    if (!settings.autoHideHud || settingsOpen || tocOpen || shortcutsOpen) return;
    hudTimerRef.current = setTimeout(() => {
      setHudVisible(false);
    }, 3400);
  }, [settings.autoHideHud, settingsOpen, tocOpen, shortcutsOpen]);

  useEffect(() => {
    pokeHud();
    return () => clearTimeout(hudTimerRef.current);
  }, [pokeHud]);

  // Auto-flip timer
  useEffect(() => {
    if (!settings.autoFlipEnabled || isScribd || settings.layout === 'scroll') return;
    const ms = Math.max(5, settings.autoFlipSeconds) * 1000;
    const id = setInterval(() => {
      if (canNext) nextPage();
      else onUpdateSettings({ autoFlipEnabled: false });
    }, ms);
    return () => clearInterval(id);
  }, [settings.autoFlipEnabled, settings.autoFlipSeconds, settings.layout, isScribd, canNext, nextPage, onUpdateSettings]);

  // Speech cleanup
  const stopSpeech = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const toggleSpeech = useCallback(() => {
    if (!('speechSynthesis' in window)) {
      onNotify('Text-to-speech is not supported in this browser.');
      return;
    }
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    const leftIdx = settings.layout === 'spread' && currentPage % 2 === 1 ? currentPage - 1 : currentPage;
    const slice =
      settings.layout === 'spread'
        ? [paginated.pages[leftIdx]?.plainText, paginated.pages[leftIdx + 1]?.plainText]
            .filter(Boolean)
            .join(' ')
        : paginated.pages[currentPage]?.plainText || '';
    if (!slice.trim()) return;

    const utt = new SpeechSynthesisUtterance(slice);
    utt.rate = settings.ttsRate;
    const voices = window.speechSynthesis.getVoices() || [];
    if (settings.ttsVoice) {
      const chosen = voices.find((v) => v.name === settings.ttsVoice);
      if (chosen) utt.voice = chosen;
    } else {
      const isHindi = /[\u0900-\u097F]/.test(slice);
      const best = voices.find((v) =>
        isHindi ? v.lang.toLowerCase().startsWith('hi') : v.lang.toLowerCase().startsWith('en')
      );
      if (best) utt.voice = best;
      utt.lang = isHindi ? 'hi-IN' : 'en-US';
    }
    utt.onend = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utt);
    setIsSpeaking(true);
    onNotify('Reading aloud started');
  }, [isSpeaking, stopSpeech, settings.layout, settings.ttsRate, settings.ttsVoice, currentPage, paginated.pages, onNotify]);

  // Bookmarks
  const isCurrentBookmarked = bookmarks.some((b) => b.pageIndex === currentPage);
  const toggleBookmark = useCallback(
    (note = '') => {
      setBookmarks((prev) => {
        const exists = prev.some((b) => b.pageIndex === currentPage);
        let next;
        if (exists && !note) {
          next = prev.filter((b) => b.pageIndex !== currentPage);
          onNotify(`Removed bookmark on page ${currentPage + 1}`);
        } else {
          const rest = prev.filter((b) => b.pageIndex !== currentPage);
          next = [...rest, { pageIndex: currentPage, note, savedAt: Date.now() }].sort(
            (a, b) => a.pageIndex - b.pageIndex
          );
          onNotify(`Bookmarked page ${currentPage + 1}`);
        }
        saveBookmarks(book.id, next);
        return next;
      });
    },
    [book.id, currentPage, onNotify]
  );

  const removeBookmark = (pageIndex) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.pageIndex !== pageIndex);
      saveBookmarks(book.id, next);
      return next;
    });
  };

  // Mouse-wheel page turning (when enabled & in page/spread view)
  const handleStageWheel = (e) => {
    if (
      settings.wheelFlip === false ||
      isScribd ||
      settings.layout === 'scroll' ||
      tocOpen ||
      settingsOpen ||
      shortcutsOpen ||
      settings.pdfFit === 'width'
    ) {
      return;
    }
    const now = Date.now();
    if (now - wheelLockRef.current < 340) return;
    if (Math.abs(e.deltaY) < 18 && Math.abs(e.deltaX) < 18) return;
    // Allow inner scroll inside overflowing text sheets if user can still scroll
    const sheet = e.target.closest?.('.book-page-sheet');
    if (sheet && sheet.scrollHeight > sheet.clientHeight + 6) return;

    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta > 0 && canNext) {
      wheelLockRef.current = now;
      nextPage();
    } else if (delta < 0 && canPrev) {
      wheelLockRef.current = now;
      prevPage();
    }
  };

  // Touch swipe page turning
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || isScribd || settings.layout === 'scroll') return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 55) return;
    if (dx < 0 && canNext) nextPage();
    else if (dx > 0 && canPrev) prevPage();
  };

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e) {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && (isText || isPdf)) {
        e.preventDefault();
        openDrawerTab('search');
        return;
      }
      if (e.key === 'Escape') {
        if (shortcutsOpen) setShortcutsOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (tocOpen) setTocOpen(false);
        else onClose();
        return;
      }
      if (e.key === 'ArrowRight' || (e.key === ' ' && !e.shiftKey)) {
        if (!isScribd && settings.layout !== 'scroll') {
          e.preventDefault();
          nextPage();
        }
      } else if (e.key === 'ArrowLeft' || (e.key === ' ' && e.shiftKey)) {
        if (!isScribd && settings.layout !== 'scroll') {
          e.preventDefault();
          prevPage();
        }
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'h' || e.key === 'H') {
        setHudVisible((v) => !v);
      } else if (e.key === 'b' || e.key === 'B') {
        if (!isScribd) toggleBookmark();
      } else if (e.key === 'r' || e.key === 'R') {
        onUpdateSettings({ rulerEnabled: !settings.rulerEnabled });
      } else if (e.key === 's' || e.key === 'S') {
        setSettingsOpen((v) => !v);
      } else if (e.key === 'g' || e.key === 'G') {
        if (isPdf) openDrawerTab('pages');
      } else if (e.key === '?') {
        setShortcutsOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isText,
    isPdf,
    isScribd,
    settings.layout,
    settings.rulerEnabled,
    shortcutsOpen,
    settingsOpen,
    tocOpen,
    nextPage,
    prevPage,
    toggleFullscreen,
    toggleBookmark,
    onUpdateSettings,
    onClose,
  ]);

  const pdfRangeLabel = isPdf && pdfSpread
    ? pdfSpread.isCover
      ? `Cover · Page 1 of ${totalPages}`
      : pdfSpread.right
      ? `Pages ${pdfSpread.left}–${pdfSpread.right} of ${totalPages}`
      : `Page ${pdfSpread.left} of ${totalPages}`
    : isPdf
    ? `Page ${currentPage + 1} of ${totalPages}`
    : null;

  const currentChapterLabel = isText
    ? paginated.pages[currentPage]?.chapterTitle || book.author
    : isPdf
    ? pdfRangeLabel
    : 'Official Scribd Embed · Fullscreen Wrapper';

  const progressPercent = totalPages > 0 ? Math.round(((currentPage + 1) / totalPages) * 100) : 100;
  const minsLeft = isText ? estimateMinutesLeft(paginated.pages, currentPage) : null;
  const activeToc = isPdf ? pdfOutline : paginated.toc;

  return (
    <div
      ref={rootRef}
      className="reader-root"
      data-reader-theme={settings.theme}
      style={{ filter: `brightness(${settings.brightness / 100})` }}
      onMouseMove={(e) => {
        if (settings.rulerEnabled) setRulerY(e.clientY);
        if (e.clientY < 68 || e.clientY > window.innerHeight - 68) pokeHud();
      }}
    >
      {/* Sleek hairline reading progress bar */}
      {!isScribd && (
        <div className="reader-progress-track" aria-hidden="true">
          <div
            className="reader-progress-fill"
            style={{ width: `${Math.min(100, Math.round(((currentPage + 1) / Math.max(1, totalPages)) * 100))}%` }}
          />
        </div>
      )}

      {/* Ambient outer sanctuary corner flourishes */}
      <span className="desk-ornament tl" aria-hidden="true" />
      <span className="desk-ornament tr" aria-hidden="true" />
      <span className="desk-ornament bl" aria-hidden="true" />
      <span className="desk-ornament br" aria-hidden="true" />

      {settings.warmth > 0 && (
        <div
          className="reader-warmth-overlay"
          style={{ opacity: (settings.warmth / 100) * 0.62 }}
        />
      )}

      {settings.rulerEnabled && (
        <div className="reader-ruler" style={{ top: `${rulerY}px` }} />
      )}

      {/* Top Auto-Hiding HUD */}
      <header className={`reader-hud-top ${hudVisible ? '' : 'hidden'}`}>
        <div className="hud-group">
          <button
            className="hud-btn"
            onClick={() => {
              stopSpeech();
              if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
              onClose();
            }}
            title="Back to Library (Esc)"
          >
            <ArrowLeft size={18} />
            <span className="nav-label">Library</span>
          </button>
          {!isScribd && (
            <button
              className={`hud-btn ${tocOpen && tocTab === 'toc' ? 'active' : ''}`}
              onClick={() => openDrawerTab('toc')}
              title="Table of Contents"
            >
              <List size={18} />
            </button>
          )}
          {isPdf && (
            <button
              className={`hud-btn ${tocOpen && tocTab === 'pages' ? 'active' : ''}`}
              onClick={() => openDrawerTab('pages')}
              title="Visual PDF Page Thumbnails (G)"
            >
              <LayoutGrid size={17} />
              <span className="nav-label">Pages</span>
            </button>
          )}
          {(isText || isPdf) && (
            <button
              className="hud-btn"
              onClick={() => openDrawerTab('search')}
              title="Search inside book (Ctrl+F)"
            >
              <Search size={17} />
            </button>
          )}
        </div>

        <div className="hud-title-wrap">
          <div className="hud-title">{book.title}</div>
          <div className="hud-chapter">{currentChapterLabel}</div>
        </div>

        <div className="hud-group">
          <div className="theme-dot-row" aria-label="Quick theme switcher">
            {THEME_DOTS.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`theme-dot ${settings.theme === d.id ? 'active' : ''}`}
                style={{ background: d.color, boxShadow: `inset 0 0 0 1px ${d.border}` }}
                title={d.label}
                aria-label={`Switch theme to ${d.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateSettings({ theme: d.id });
                  pokeHud();
                }}
              />
            ))}
          </div>
          {isText && (
            <button
              className={`hud-btn ${isSpeaking ? 'active' : ''}`}
              onClick={toggleSpeech}
              title={isSpeaking ? 'Stop Audio' : 'Read Aloud'}
            >
              {isSpeaking ? <Square size={15} /> : <Volume2 size={17} />}
            </button>
          )}
          {!isScribd && (
            <button
              className={`hud-btn ${isCurrentBookmarked ? 'active' : ''}`}
              onClick={() => toggleBookmark()}
              title="Bookmark Page (B)"
            >
              <Bookmark size={17} fill={isCurrentBookmarked ? 'currentColor' : 'none'} />
            </button>
          )}
          <button
            className={`hud-btn ${settingsOpen ? 'active' : ''}`}
            onClick={() => {
              setSettingsOpen((v) => !v);
              setTocOpen(false);
            }}
            title="Easy Book Controls (S)"
          >
            <SlidersHorizontal size={17} />
            <span>Aa</span>
          </button>
          <button
            className="hud-btn"
            onClick={() => setShortcutsOpen(true)}
            title="Keyboard Shortcuts (?)"
          >
            <HelpCircle size={17} />
          </button>
          <button
            className="hud-btn"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen (F)"
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </header>

      {/* Always-accessible Left / Right Page-Flip Arrows */}
      {!isScribd && settings.layout !== 'scroll' && settings.showFlipArrows !== false && (
        <>
          <button
            type="button"
            className="book-flip-arrow left"
            disabled={!canPrev}
            onClick={prevPage}
            title="Previous page (Left Arrow / Wheel Up)"
            aria-label="Previous page"
          >
            <ChevronLeft size={22} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            className="book-flip-arrow right"
            disabled={!canNext}
            onClick={nextPage}
            title="Next page (Right Arrow / Space / Wheel Down)"
            aria-label="Next page"
          >
            <ChevronRight size={22} strokeWidth={1.8} />
          </button>
        </>
      )}

      {/* Main Book Stage */}
      <main
        className={`reader-stage ${settings.layout === 'scroll' || (isPdf && settings.pdfFit === 'width') ? 'scroll-mode' : ''} ${isScribd ? 'scribd-stage' : ''}`}
        onWheel={handleStageWheel}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {isText && (
          <TextBookStage
            book={book}
            pages={paginated.pages}
            chapters={book.chapters}
            currentPage={currentPage}
            settings={settings}
            searchQuery={searchQuery}
            flipDir={flipDir}
            flipSeq={flipSeq}
            canPrev={canPrev}
            canNext={canNext}
            onPrev={prevPage}
            onNext={nextPage}
            onToggleHud={() => setHudVisible((v) => !v)}
          />
        )}
        {isPdf && (
          <PdfBookStage
            book={book}
            currentPage={currentPage}
            settings={settings}
            flipDir={flipDir}
            flipSeq={flipSeq}
            canPrev={canPrev}
            canNext={canNext}
            onPrev={prevPage}
            onNext={nextPage}
            onTotalPagesReady={setPdfTotalPages}
            onPdfDocReady={setPdfDoc}
            onOutlineReady={setPdfOutline}
            onToggleHud={() => setHudVisible((v) => !v)}
            onRequestUploadPdf={onRequestUploadPdf}
          />
        )}
        {isScribd && (
          <ScribdEmbedStage
            book={book}
            settings={settings}
            onOpenExtension={onOpenExtension}
          />
        )}
      </main>

      {!isScribd && (
        <div className="progress-mini-line">
          <div style={{ width: `${progressPercent}%` }} />
        </div>
      )}

      {/* Bottom Auto-Hiding Scrub Bar */}
      {!isScribd && (
        <footer className={`reader-hud-bottom ${hudVisible ? '' : 'hidden'}`}>
          <button
            className="hud-btn"
            disabled={!canPrev}
            onClick={prevPage}
            title="Previous page (←)"
          >
            <ChevronLeft size={18} />
          </button>

          <input
            type="range"
            className="scrubber-range"
            min={0}
            max={Math.max(0, totalPages - 1)}
            value={currentPage}
            onChange={(e) => goToPage(Number(e.target.value))}
            aria-label="Page scrubber"
          />

          <button
            className="hud-btn"
            disabled={!canNext}
            onClick={nextPage}
            title="Next page (→)"
          >
            <ChevronRight size={18} />
          </button>

          <form
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, whiteSpace: 'nowrap' }}
            onSubmit={(e) => {
              e.preventDefault();
              const num = parseInt(jumpValue, 10);
              if (!Number.isNaN(num)) goToPage(num - 1);
            }}
          >
            <input
              type="text"
              className="page-jump-input"
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value)}
              aria-label="Jump to page number"
            />
            <span style={{ color: 'var(--r-ink-muted)' }}>/ {totalPages}</span>
          </form>

          <span className="hud-progress-meta tabular">
            {progressPercent}%{minsLeft ? ` · ${minsLeft} min left` : ''}
          </span>

          {settings.layout !== 'scroll' && (
            <button
              className={`hud-btn ${settings.autoFlipEnabled ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ autoFlipEnabled: !settings.autoFlipEnabled })}
              title={settings.autoFlipEnabled ? 'Pause Auto-Flip' : 'Start Auto-Flip'}
            >
              {settings.autoFlipEnabled ? <Pause size={15} /> : <Play size={15} />}
            </button>
          )}
        </footer>
      )}

      {/* Drawers & Modals */}
      <TocDrawer
        isOpen={tocOpen}
        activeTab={tocTab}
        onTabChange={setTocTab}
        onClose={() => setTocOpen(false)}
        book={book}
        toc={activeToc}
        pages={paginated.pages}
        pdfDoc={pdfDoc}
        currentPage={currentPage}
        bookmarks={bookmarks}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onJumpToPage={goToPage}
        onRemoveBookmark={removeBookmark}
      />

      <ControlDrawer
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        book={book}
        settings={settings}
        onUpdate={onUpdateSettings}
        currentPage={currentPage}
        isSpeaking={isSpeaking}
        onToggleSpeech={toggleSpeech}
        onStopSpeech={stopSpeech}
        onAddBookmarkNote={(note) => toggleBookmark(note)}
      />

      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
    </div>
  );
}
