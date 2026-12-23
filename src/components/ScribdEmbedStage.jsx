import { useState } from 'react';
import { ExternalLink, Puzzle, X } from 'lucide-react';

export default function ScribdEmbedStage({ book, settings, onOpenExtension }) {
  const [bannerOpen, setBannerOpen] = useState(true);

  const filterValue =
    settings.scribdFilter === 'original'
      ? 'none'
      : settings.scribdFilter === 'sepia'
      ? 'sepia(0.35) brightness(0.95)'
      : settings.scribdFilter === 'invert'
      ? 'invert(0.9) hue-rotate(180deg) brightness(0.94)'
      : 'var(--r-pdf-filter)';

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', justifyContent: 'center' }}>
      {bannerOpen && (
        <div className="scribd-helper-banner">
          <span style={{ lineHeight: 1.4, flex: '1 1 280px' }}>
            Showing Scribd&rsquo;s official embed in distraction-free mode. If Scribd restricts
            embedding or previews only a few pages, open it directly and click our 1-click{' '}
            <strong>BookMode Extension / Bookmarklet</strong> to blank everything else!
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <a
              href={book.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="seg-btn"
              style={{ textDecoration: 'none', padding: '6px 10px' }}
            >
              <ExternalLink size={13} /> Open Scribd
            </a>
            <button
              className="seg-btn active"
              style={{ padding: '6px 10px' }}
              onClick={onOpenExtension}
            >
              <Puzzle size={13} /> Get Extension
            </button>
            <button
              className="hud-btn"
              style={{ height: 28, minWidth: 28 }}
              onClick={() => setBannerOpen(false)}
              title="Dismiss tip"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {book.embedUrl ? (
        <div
          className="scribd-embed-wrap"
          style={{
            width: `${settings.scribdWidth}%`,
            maxWidth: '100%',
            filter: filterValue,
          }}
        >
          <iframe
            className="scribd-iframe"
            title={book.title}
            src={book.embedUrl}
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
          />
        </div>
      ) : (
        <div
          style={{
            alignSelf: 'center',
            maxWidth: 500,
            padding: 32,
            borderRadius: 18,
            background: 'var(--r-page)',
            border: '1px solid var(--r-border)',
            textAlign: 'center',
          }}
        >
          <h3 style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif)', fontSize: 22 }}>
            Open This Scribd Link in Book Mode
          </h3>
          <p style={{ margin: '0 0 18px', fontSize: 14, color: 'var(--r-ink-muted)', lineHeight: 1.6 }}>
            No document ID was found in that Scribd link. Open the page in your browser and click
            the BookMode Bookmarklet or Chrome Extension to blank out everything except the book.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <a
              href={book.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              <ExternalLink size={15} /> Open URL
            </a>
            <button className="btn-primary" onClick={onOpenExtension}>
              <Puzzle size={15} /> Get 1-Click Extension
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
