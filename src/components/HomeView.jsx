import { useState, useRef } from 'react';
import {
  Globe,
  Upload,
  ClipboardPaste,
  Puzzle,
  Sparkles,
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
      {/* Hero & Smart URL Bar */}
      <section className="hero-block">
        <div className="hero-eyebrow">
          <Sparkles size={13} />
          Blank the website. Keep only the book.
        </div>
        <h1 className="hero-title">Turn any website or document into a full-screen book.</h1>
        <p className="hero-subtitle">
          Paste any article, PDF, or Scribd link — or drop a local book file. Everything distracting
          disappears so you can read calmly in Hindi or English with easy page controls.
        </p>

        <form className="url-bar-card" onSubmit={handleSubmit}>
          <div className="url-input-wrap">
            <Globe size={19} style={{ color: 'var(--home-ink-muted)', flexShrink: 0 }} />
            <input
              type="text"
              className="url-input"
              placeholder="Paste any website, article, PDF, or Scribd URL..."
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (urlError) onClearError();
              }}
              aria-label="Website or document URL"
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loadingUrl || !urlInput.trim()}>
            {loadingUrl ? <Loader2 size={16} className="spin" /> : <BookOpen size={16} />}
            {loadingUrl ? 'Opening…' : 'Enter Book Mode'}
          </button>
        </form>

        {urlError && (
          <div className="quick-error" role="alert">
            <span>{urlError}</span>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={onOpenExtension}
            >
              Use Extension
            </button>
          </div>
        )}

        <div className="quick-actions">
          <button type="button" className="btn-primary" onClick={() => fileRef.current?.click()}>
            <FileText size={16} /> Open Any PDF Book
          </button>
          <button type="button" className="btn-secondary" onClick={onOpenSamplePdf}>
            <BookOpen size={15} /> Try Sample PDF (8 Pages)
          </button>
          <button type="button" className="btn-secondary" onClick={onOpenPaste}>
            <ClipboardPaste size={15} /> Paste Text
          </button>
          <button type="button" className="btn-secondary" onClick={onOpenExtension}>
            <Puzzle size={15} /> Get 1-Click Extension
          </button>
          <a href="/demo-noisy-site.html" className="btn-secondary">
            <Play size={14} /> Try Noisy Site Demo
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

      {/* Dedicated PDF Book Opener Card */}
      <div
        className={`pdf-opener-card ${dragging ? 'dragging' : ''}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <div className="pdf-opener-icon">
          <FileText size={28} />
        </div>
        <div style={{ flex: '1 1 320px' }}>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 21, fontWeight: 600, marginBottom: 4 }}>
            PDF Book Opener — Read Any PDF Like a Real Book
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--home-ink-muted)', lineHeight: 1.55 }}>
            Click here or drag &amp; drop any <strong>.pdf</strong> (plus EPUB, TXT, Markdown &amp;
            HTML) anywhere on this page. Opens instantly in a hardcover 2-page spread with smooth
            3D flipping, arrow buttons, mouse-wheel turn, page thumbnails, zoom, rotate, night/sepia
            tints, text search, and saved reading progress.
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
          <span className="btn-primary" style={{ pointerEvents: 'none', justifyContent: 'center' }}>
            <Upload size={15} /> Choose PDF / Book
          </span>
          <button
            type="button"
            className="btn-secondary"
            style={{ justifyContent: 'center' }}
            onClick={(e) => {
              e.stopPropagation();
              onOpenSamplePdf();
            }}
          >
            Preview Sample PDF
          </button>
        </div>
      </div>

      {/* Recent Library */}
      {library.length > 0 && (
        <section>
          <div className="section-header">
            <h2 className="section-title">Your Recent Library</h2>
            <span className="section-meta">{library.length} saved locally</span>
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
                      {book.title.length > 48 ? `${book.title.slice(0, 48)}…` : book.title}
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
                      <span>
                        {book.kind === 'scribd'
                          ? 'Scribd Embed'
                          : prog
                          ? `${prog.percent}% read · Page ${prog.pageIndex + 1}`
                          : 'Not started'}
                      </span>
                      <button
                        type="button"
                        className="icon-btn-soft"
                        style={{ width: 28, height: 28 }}
                        title="Remove from library"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBook(book.id);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Sample Books */}
      <section>
        <div className="section-header">
          <h2 className="section-title">Start Reading Instantly</h2>
          <span className="section-meta">Hindi &amp; English sample books</span>
        </div>
        <div className="books-grid">
          {/* Interactive Sample PDF Card */}
          <article className="book-card" onClick={onOpenSamplePdf}>
            <div
              className="book-cover"
              style={{ background: 'linear-gradient(135deg, #7f1d1d 0%, #b45309 100%)' }}
            >
              <div className="book-cover-spine" />
              <span className="book-cover-badge">Sample PDF</span>
              <div className="book-cover-title">The Art of Calm Reading</div>
            </div>
            <div className="book-card-body">
              <div className="book-card-title">The Art of Calm Reading (PDF)</div>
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
                <span>
                  {progressMap['sample-pdf-calm-reading']
                    ? `Resume · ${progressMap['sample-pdf-calm-reading'].percent}%`
                    : '8 pages · Hardcover PDF'}
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: 'var(--home-accent)',
                    fontWeight: 600,
                  }}
                >
                  Open PDF <ArrowRight size={13} />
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
                    <span>
                      {prog
                        ? `Resume · ${prog.percent}%`
                        : `${book.chapters.length} chapters`}
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: 'var(--home-accent)',
                        fontWeight: 600,
                      }}
                    >
                      Read <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section>
        <div className="section-header">
          <h2 className="section-title">How BookMode Works</h2>
          <span className="section-meta">Clean, calm, distraction-free</span>
        </div>
        <div className="how-grid">
          <div className="how-card">
            <div className="how-step">1</div>
            <h3>Open Any Site or File</h3>
            <p>
              Paste a web URL, Scribd document link, or drop a PDF, EPUB, TXT, or Markdown book
              right onto this page.
            </p>
          </div>
          <div className="how-card">
            <div className="how-step">2</div>
            <h3>Everything Else Goes Blank</h3>
            <p>
              Ads, headers, sidebars, and pop-ups disappear completely. On external sites, click the
              included Extension or Bookmarklet — or use Pick Area.
            </p>
          </div>
          <div className="how-card">
            <div className="how-step">3</div>
            <h3>Read With Easy Controls</h3>
            <p>
              Switch between Paper, Sepia, Light, Slate, or Night; toggle 2-page open book spreads,
              Hindi/English fonts, warmth filter, focus ruler, auto-flip, and audio read-aloud.
            </p>
          </div>
        </div>
      </section>

      {/* Dedicated Scribd & Any-Website Callout */}
      <section className="scribd-callout">
        <div>
          <h3>Reading on Scribd or another open website?</h3>
          <p>
            Because browsers block standalone websites from controlling other open tabs directly,
            we built a matching <strong>1-Click Browser Extension &amp; Bookmarklet</strong> that
            runs straight on the Scribd page you already have open — blanking out the entire website
            so only the book fills your screen.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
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
            Try Scribd Embed Wrapper
          </button>
          <button type="button" className="btn-primary" onClick={onOpenExtension}>
            <Puzzle size={16} /> Setup 1-Click Extension
          </button>
        </div>
      </section>
    </main>
  );
}
