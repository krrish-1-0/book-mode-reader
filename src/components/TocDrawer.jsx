import { useState, useMemo, useEffect, useRef } from 'react';
import { X, Search, Bookmark, Trash2, BookOpen, LayoutGrid, Loader2 } from 'lucide-react';

function PdfThumbCard({ pdfDoc, pageNumber, active, onClick }) {
  const ref = useRef(null);
  const canvasRef = useRef(null);
  const [visible, setVisible] = useState(pageNumber <= 12);

  useEffect(() => {
    if (visible || !ref.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let task = null;
    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const base = page.getViewport({ scale: 1 });
        const scale = 132 / base.width;
        const viewport = page.getViewport({ scale });
        const c = canvasRef.current;
        c.width = Math.floor(viewport.width);
        c.height = Math.floor(viewport.height);
        task = page.render({ canvasContext: c.getContext('2d'), viewport });
        await task.promise;
      } catch {
        // cancelled
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel?.();
    };
  }, [visible, pdfDoc, pageNumber]);

  return (
    <button
      ref={ref}
      type="button"
      className={`thumb-card ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      <div className="thumb-canvas-wrap">
        <canvas ref={canvasRef} />
      </div>
      <span className="thumb-label">{pageNumber}</span>
    </button>
  );
}

export default function TocDrawer({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  book,
  toc,
  pages,
  pdfDoc,
  currentPage,
  bookmarks,
  searchQuery,
  onSearchChange,
  onJumpToPage,
  onRemoveBookmark,
}) {
  const isPdf = book.kind === 'pdf' || book.kind === 'pdf-url';
  const tab = activeTab || 'toc';
  const setTab = (next) => onTabChange?.(next);
  const [pdfResults, setPdfResults] = useState([]);
  const [pdfSearching, setPdfSearching] = useState(false);

  // Text-book instant search
  const textSearchMatches = useMemo(() => {
    if (isPdf) return [];
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q || q.length < 2 || !pages) return [];
    const results = [];
    for (const p of pages) {
      const idx = p.plainText.toLowerCase().indexOf(q);
      if (idx !== -1) {
        const start = Math.max(0, idx - 34);
        const end = Math.min(p.plainText.length, idx + q.length + 52);
        results.push({
          pageIndex: p.pageIndex,
          chapterTitle: p.chapterTitle,
          snippet: (start > 0 ? '…' : '') + p.plainText.slice(start, end) + (end < p.plainText.length ? '…' : ''),
        });
      }
      if (results.length >= 60) break;
    }
    return results;
  }, [isPdf, pages, searchQuery]);

  // PDF on-demand text search
  useEffect(() => {
    if (!isOpen || !isPdf || tab !== 'search' || !pdfDoc) return;
    const q = (searchQuery || '').trim().toLowerCase();
    if (q.length < 2) {
      setPdfResults([]);
      setPdfSearching(false);
      return;
    }
    let cancelled = false;
    setPdfSearching(true);

    (async () => {
      const found = [];
      const limit = Math.min(pdfDoc.numPages, 150);
      for (let num = 1; num <= limit; num++) {
        if (cancelled) return;
        try {
          const page = await pdfDoc.getPage(num);
          const content = await page.getTextContent();
          const fullText = content.items.map((it) => it.str).join(' ');
          const idx = fullText.toLowerCase().indexOf(q);
          if (idx !== -1) {
            const s = Math.max(0, idx - 32);
            const e = Math.min(fullText.length, idx + q.length + 52);
            found.push({
              pageIndex: num - 1,
              chapterTitle: `Page ${num}`,
              snippet: (s > 0 ? '…' : '') + fullText.slice(s, e) + (e < fullText.length ? '…' : ''),
            });
          }
        } catch {
          // ignore page error
        }
        if (found.length >= 50) break;
      }
      if (!cancelled) {
        setPdfResults(found);
        setPdfSearching(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, isPdf, tab, pdfDoc, searchQuery]);

  if (!isOpen) return null;

  const searchMatches = isPdf ? pdfResults : textSearchMatches;
  const pageCount = pdfDoc?.numPages || 0;

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer-panel left" aria-label="Contents, pages, and search">
        <div className="drawer-header">
          <h3>{book.title.length > 26 ? `${book.title.slice(0, 26)}…` : book.title}</h3>
          <button className="hud-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '12px 16px 0' }}>
          <div className={`segmented ${isPdf ? 'four' : ''}`}>
            <button
              className={`seg-btn ${tab === 'toc' ? 'active' : ''}`}
              onClick={() => setTab('toc')}
            >
              <BookOpen size={13} /> TOC
            </button>
            {isPdf && (
              <button
                className={`seg-btn ${tab === 'pages' ? 'active' : ''}`}
                onClick={() => setTab('pages')}
              >
                <LayoutGrid size={13} /> Pages
              </button>
            )}
            <button
              className={`seg-btn ${tab === 'search' ? 'active' : ''}`}
              onClick={() => setTab('search')}
            >
              <Search size={13} /> Find
            </button>
            <button
              className={`seg-btn ${tab === 'bookmarks' ? 'active' : ''}`}
              onClick={() => setTab('bookmarks')}
            >
              <Bookmark size={13} /> ({bookmarks.length})
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {tab === 'toc' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {toc && toc.length > 0 ? (
                toc.map((item) => {
                  const isCurrent =
                    currentPage >= item.pageIndex &&
                    !toc.find((t) => t.pageIndex > item.pageIndex && t.pageIndex <= currentPage);
                  return (
                    <button
                      key={`${item.chapterIndex}-${item.pageIndex}`}
                      className={`toc-item ${isCurrent ? 'active' : ''}`}
                      style={{ paddingLeft: 12 + (item.depth || 0) * 14 }}
                      onClick={() => {
                        onJumpToPage(item.pageIndex);
                        onClose();
                      }}
                    >
                      <span style={{ fontWeight: 500, fontSize: 13.5 }}>{item.title}</span>
                      <span style={{ fontSize: 11.5, color: 'var(--r-ink-muted)' }}>
                        Page {item.pageIndex + 1}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div style={{ fontSize: 13, color: 'var(--r-ink-muted)', lineHeight: 1.6 }}>
                  {isPdf ? (
                    <>
                      No embedded chapter outline in this PDF. Switch to the{' '}
                      <button
                        type="button"
                        className="seg-btn active"
                        style={{ display: 'inline-flex', padding: '2px 8px', fontSize: 12 }}
                        onClick={() => setTab('pages')}
                      >
                        Pages
                      </button>{' '}
                      tab to jump visually using page thumbnails.
                    </>
                  ) : (
                    'No separate chapters detected in this document.'
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'pages' && isPdf && (
            <div className="thumb-grid">
              {pageCount > 0 ? (
                Array.from({ length: Math.min(pageCount, 200) }, (_, i) => (
                  <PdfThumbCard
                    key={i + 1}
                    pdfDoc={pdfDoc}
                    pageNumber={i + 1}
                    active={currentPage === i}
                    onClick={() => {
                      onJumpToPage(i);
                      onClose();
                    }}
                  />
                ))
              ) : (
                <div style={{ fontSize: 13, color: 'var(--r-ink-muted)' }}>Loading PDF pages…</div>
              )}
            </div>
          )}

          {tab === 'search' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                type="search"
                className="text-input"
                style={{
                  background: 'transparent',
                  color: 'var(--r-ink)',
                  borderColor: 'var(--r-border)',
                }}
                placeholder={isPdf ? 'Search inside PDF pages...' : 'Search words in book (English / हिंदी)...'}
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                autoFocus
              />
              {pdfSearching ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--r-ink-muted)' }}>
                  <Loader2 size={15} className="spin" /> Searching PDF text…
                </div>
              ) : searchQuery.trim().length < 2 ? (
                <div style={{ fontSize: 12.5, color: 'var(--r-ink-muted)' }}>
                  Type at least 2 characters to search across every page.
                </div>
              ) : searchMatches.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--r-ink-muted)' }}>
                  No matches found for &ldquo;{searchQuery}&rdquo;.
                  {isPdf && ' (Scanned image-only PDFs do not contain selectable text.)'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--r-ink-muted)' }}>
                    {searchMatches.length} matching page{searchMatches.length === 1 ? '' : 's'}
                  </div>
                  {searchMatches.map((m) => (
                    <button
                      key={m.pageIndex}
                      className="bookmark-item"
                      onClick={() => {
                        onJumpToPage(m.pageIndex);
                        onClose();
                      }}
                    >
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--r-accent)' }}>
                        Page {m.pageIndex + 1} · {m.chapterTitle}
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--r-ink-muted)', lineHeight: 1.45 }}>
                        {m.snippet}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'bookmarks' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {bookmarks.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--r-ink-muted)', lineHeight: 1.6 }}>
                  No bookmarks saved yet. Press <strong>B</strong> or click the bookmark icon in the
                  top bar while reading to save your spot.
                </div>
              ) : (
                bookmarks.map((bm) => (
                  <div
                    key={bm.pageIndex}
                    className="bookmark-item"
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                    onClick={() => {
                      onJumpToPage(bm.pageIndex);
                      onClose();
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>
                        Page {bm.pageIndex + 1}
                      </span>
                      {bm.note && (
                        <span style={{ fontSize: 12, color: 'var(--r-ink-muted)' }}>{bm.note}</span>
                      )}
                    </div>
                    <button
                      className="hud-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveBookmark(bm.pageIndex);
                      }}
                      title="Delete bookmark"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
