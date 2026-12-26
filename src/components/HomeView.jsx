import { useState, useRef } from 'react';
import {
  Globe,
  Upload,
  ClipboardPaste,
  Puzzle,
  BookOpen,
  ArrowRight,
  Trash2,
  Loader2,
  Play,
  FileText,
} from 'lucide-react';

export default function HomeView({
  sampleBooks,
  library,
  progressMap,
  onOpenBook,
  onOpenSamplePdf,
  onDeleteBook,
  onLoadUrl,
  onUploadFile,
  onOpenPaste,
  onOpenExtension,
  loadingUrl,
  urlError,
  onClearError,
}) {
  const [urlInput, setUrlInput] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onLoadUrl(urlInput.trim());
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) onUploadFile(file);
  };

  return (
    <main className="home-main">
      {/* Quiet Editorial Hero & Import Strip */}
      <section className="hero-block">
        <div className="hero-eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          Distraction-free editorial reader
        </div>
        <h1 className="hero-title">A quiet desk for every book, article, and PDF.</h1>
        <p className="hero-subtitle">
          Paste any article, PDF, or Scribd link — or drop a local book. Everything noisy fades
          away so only calm ink, balanced pages, and your focus remain.
        </p>

        <form className="url-bar-card" onSubmit={handleSubmit}>
          <div className="url-input-wrap">
            <Globe size={17} strokeWidth={1.8} className="url-input-icon" />
            <input
              type="text"
              className="url-input"
              placeholder="Paste a website, article, PDF, or Scribd URL…"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (urlError) onClearError();
              }}
              aria-label="Website or document URL"
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loadingUrl || !urlInput.trim()}>
            {loadingUrl ? <Loader2 size={15} className="spin" /> : <BookOpen size={15} strokeWidth={2} />}
            {loadingUrl ? 'Opening…' : 'Open Book'}
          </button>
        </form>

        {urlError && (
          <div className="quick-error" role="alert">
            <span>{urlError}</span>
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={onOpenExtension}
            >
              Use Extension
            </button>
          </div>
        )}

        <div className="quick-actions">
          <button type="button" className="btn-quiet" onClick={() => fileRef.current?.click()}>
            <FileText size={14} strokeWidth={1.9} /> Import PDF / EPUB
          </button>
          <span className="quick-dot" aria-hidden="true">·</span>
          <button type="button" className="btn-quiet" onClick={onOpenPaste}>
            <ClipboardPaste size={14} strokeWidth={1.9} /> Paste Text
          </button>
          <span className="quick-dot" aria-hidden="true">·</span>
          <button type="button" className="btn-quiet" onClick={onOpenSamplePdf}>
            <BookOpen size={14} strokeWidth={1.9} /> Sample PDF
          </button>
          <span className="quick-dot" aria-hidden="true">·</span>
          <button type="button" className="btn-quiet" onClick={onOpenExtension}>
            <Puzzle size={14} strokeWidth={1.9} /> Browser Extension
          </button>
          <span className="quick-dot" aria-hidden="true">·</span>
          <a href="/demo-noisy-site.html" className="btn-quiet">
            <Play size={13} strokeWidth={1.9} /> Noisy Site Demo
          </a>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.epub,.txt,.md,.markdown,.html,.htm"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadFile(file);
            e.target.value = '';
          }}
        />
      </section>

      {/* Calm Import Drop Strip */}
      <div
        className={`pdf-opener-card ${dragging ? 'dragging' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <div className="pdf-opener-icon">
          <Upload size={20} strokeWidth={1.8} />
        </div>
        <div className="pdf-opener-copy">
          <div className="pdf-opener-title">Drop a PDF, EPUB, TXT, Markdown, or HTML file</div>
          <div className="pdf-opener-desc">
            Opens privately in your browser with two-page spreads, Hindi &amp; English typography,
            page thumbnails, search, and remembered progress.
          </div>
        </div>
        <div className="pdf-opener-actions">
          <span className="btn-secondary btn-compact" style={{ pointerEvents: 'none' }}>
            Choose File
          </span>
          <button
            type="button"
            className="btn-quiet"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSamplePdf();
            }}
          >
            Preview sample
          </button>
        </div>
      </div>

      {/* Recent Library Shelf */}
      {library.length > 0 && (
        <section className="shelf-section">
          <div className="section-header">
            <h2 className="section-title">Your Library</h2>
            <span className="section-meta tabular">{library.length} saved locally</span>
          </div>
          <div className="books-grid">
            {library.map((book) => {
              const prog = progressMap[book.id];
              return (
                <article
                  key={book.id}
                  className="book-card"
                  onClick={() => onOpenBook(book, prog?.pageIndex || 0)}
                >
                  <div className="book-cover" style={{ background: book.coverGradient }}>
                    <div className="book-cover-spine" />
                    <span className="book-cover-badge">{book.badge || 'Book'}</span>
                    <div className="book-cover-title">
                      {book.title.length > 52 ? `${book.title.slice(0, 52)}…` : book.title}
                    </div>
                  </div>
                  <div className="book-card-body">
                    <div className="book-card-title">{book.title}</div>
                    <div className="book-card-author">{book.author}</div>
                    {prog && book.kind !== 'scribd' && (
                      <div className="progress-track-sm">
                        <div className="progress-fill-sm" style={{ width: `${prog.percent}%` }} />
                      </div>
                    )}
                    <div className="book-card-footer">
                      <span className="tabular">
                        {book.kind === 'scribd'
                          ? 'Scribd Embed'
                          : prog
                          ? `${prog.percent}% · Page ${prog.pageIndex + 1}`
                          : 'Unread'}
                      </span>
                      <button
                        type="button"
                        className="card-delete-btn"
                        title="Remove from library"
                        aria-label={`Remove ${book.title} from library`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBook(book.id);
                        }}
                      >
                        <Trash2 size={13} strokeWidth={1.9} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Curated Sample Shelf */}
      <section className="shelf-section">
        <div className="section-header">
          <h2 className="section-title">Sample Editions</h2>
          <span className="section-meta">English &amp; Hindi · Ready to open</span>
        </div>
        <div className="books-grid">
          <article className="book-card" onClick={onOpenSamplePdf}>
            <div
              className="book-cover"
              style={{ background: 'linear-gradient(155deg, #6e3425 0%, #924b2e 55%, #b4532a 100%)' }}
            >
              <div className="book-cover-spine" />
              <span className="book-cover-badge">Sample PDF</span>
              <div className="book-cover-title">The Art of Calm Reading</div>
            </div>
            <div className="book-card-body">
              <div className="book-card-title">The Art of Calm Reading</div>
              <div className="book-card-author">8-page PDF edition with chapters &amp; cover</div>
              {progressMap['sample-pdf-calm-reading'] && (
                <div className="progress-track-sm">
                  <div
                    className="progress-fill-sm"
                    style={{ width: `${progressMap['sample-pdf-calm-reading'].percent}%` }}
                  />
                </div>
              )}
              <div className="book-card-footer">
                <span className="tabular">
                  {progressMap['sample-pdf-calm-reading']
                    ? `Resume · ${progressMap['sample-pdf-calm-reading'].percent}%`
                    : '8 pages · PDF'}
                </span>
                <span className="card-cta">
                  Open <ArrowRight size={13} strokeWidth={2} />
                </span>
              </div>
            </div>
          </article>

          {sampleBooks.map((book) => {
            const prog = progressMap[book.id];
            return (
              <article
                key={book.id}
                className="book-card"
                onClick={() => onOpenBook(book, prog?.pageIndex || 0)}
              >
                <div className="book-cover" style={{ background: book.coverGradient }}>
                  <div className="book-cover-spine" />
                  <span className="book-cover-badge">{book.badge}</span>
                  <div className="book-cover-title">{book.title}</div>
                </div>
                <div className="book-card-body">
                  <div className="book-card-title">{book.title}</div>
                  <div className="book-card-author">{book.subtitle}</div>
                  {prog && (
                    <div className="progress-track-sm">
                      <div className="progress-fill-sm" style={{ width: `${prog.percent}%` }} />
                    </div>
                  )}
                  <div className="book-card-footer">
                    <span className="tabular">
                      {prog
                        ? `Resume · ${prog.percent}%`
                        : `${book.chapters.length} chapters`}
                    </span>
                    <span className="card-cta">
                      Read <ArrowRight size={13} strokeWidth={2} />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Editorial How It Works */}
      <section className="shelf-section how-section">
        <div className="section-header">
          <h2 className="section-title">How it works</h2>
          <span className="section-meta">Quiet by design</span>
        </div>
        <div className="how-grid">
          <div className="how-card">
            <div className="how-step">01</div>
            <h3>Open any site or file</h3>
            <p>
              Paste an article URL, Scribd document link, or drop a PDF, EPUB, TXT, or Markdown file
              onto the window.
            </p>
          </div>
          <div className="how-card">
            <div className="how-step">02</div>
            <h3>Clear away the margins</h3>
            <p>
              Navigation bars, sidebars, and pop-ups disappear. On live tabs, use the included
              Extension or Bookmarklet — or Pick Area.
            </p>
          </div>
          <div className="how-card">
            <div className="how-step">03</div>
            <h3>Settle into the page</h3>
            <p>
              Switch between Paper, Sepia, Light, Slate, or Candlelit Charcoal; toggle spreads,
              Hindi &amp; English fonts, warmth, ruler, and read-aloud.
            </p>
          </div>
        </div>
      </section>

      {/* Restrained Scribd & Extension Callout */}
      <section className="scribd-callout">
        <div className="scribd-callout-copy">
          <h3>Reading directly on Scribd or another tab?</h3>
          <p>
            Browsers keep standalone sites from editing other tabs, so BookMode includes a
            matching <strong>1-click Extension &amp; Bookmarklet</strong> that blanks out the active
            page right where you are reading.
          </p>
        </div>
        <div className="scribd-callout-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const sample =
                'https://www.scribd.com/document/710855383/Atomic-Habits-Hindi-by-James-Clear-Freehindibook-com';
              setUrlInput(sample);
              onLoadUrl(sample);
            }}
          >
            Try Scribd Embed
          </button>
          <button type="button" className="btn-primary" onClick={onOpenExtension}>
            <Puzzle size={15} strokeWidth={2} /> Setup Extension
          </button>
        </div>
      </section>
    </main>
  );
}
