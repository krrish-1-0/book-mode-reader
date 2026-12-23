import { useMemo } from 'react';
import { highlightSearchInHtml } from '../utils/paginator.js';

function fontFamilyCss(key) {
  switch (key) {
    case 'sans':
      return 'var(--font-sans)';
    case 'hi-serif':
      return 'var(--font-hi-serif)';
    case 'hi-sans':
      return 'var(--font-hi-sans)';
    case 'mono':
      return 'var(--font-mono)';
    default:
      return 'var(--font-serif)';
  }
}

export default function TextBookStage({
  book,
  pages,
  chapters,
  currentPage,
  settings,
  searchQuery,
  flipDir,
  flipSeq,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onToggleHud,
}) {
  const fontCss = fontFamilyCss(settings.fontFamily);
  const textStyle = {
    fontFamily: fontCss,
    fontSize: `${settings.fontSize}px`,
    lineHeight: settings.lineHeight,
    textAlign: settings.textAlign,
  };
  const isClassic = settings.bookFrameStyle !== 'minimal';
  const showAnim = settings.flipAnimation !== false && flipSeq > 0;

  const renderedPages = useMemo(() => {
    if (!searchQuery || searchQuery.trim().length < 2) return pages;
    return pages.map((p) => ({
      ...p,
      html: highlightSearchInHtml(p.html, searchQuery),
    }));
  }, [pages, searchQuery]);

  if (settings.layout === 'scroll') {
    return (
      <div
        className={`book-jacket ${isClassic ? 'classic single-wrap' : ''}`}
        style={{ maxWidth: `${settings.maxWidth + (isClassic ? 38 : 0)}px` }}
      >
        {isClassic && (
          <>
            <span className="jacket-corner tl" />
            <span className="jacket-corner tr" />
            <span className="jacket-corner bl" />
            <span className="jacket-corner br" />
          </>
        )}
        <div
          className="book-scroll-column"
          style={{ maxWidth: `${settings.maxWidth}px`, ...textStyle }}
          onClick={(e) => {
            if (e.target.closest('a')) return;
            onToggleHud();
          }}
        >
          <div
            style={{
              marginBottom: '2em',
              paddingBottom: '1.2em',
              borderBottom: '1px solid var(--r-border)',
            }}
          >
            <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--r-ink-muted)', marginBottom: 8 }}>
              {book.author}
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: '1.85em', lineHeight: 1.2 }}>{book.title}</h1>
            {book.subtitle && (
              <div style={{ fontSize: '0.95em', color: 'var(--r-ink-muted)' }}>{book.subtitle}</div>
            )}
          </div>
          {chapters.map((ch, idx) => (
            <section key={idx} className="book-page-content">
              <div
                dangerouslySetInnerHTML={{
                  __html:
                    searchQuery && searchQuery.trim().length >= 2
                      ? highlightSearchInHtml(ch.html, searchQuery)
                      : ch.html,
                }}
              />
              {idx < chapters.length - 1 && <hr className="scroll-chapter-divider" />}
            </section>
          ))}
        </div>
      </div>
    );
  }

  if (settings.layout === 'spread') {
    const leftIdx = currentPage % 2 === 0 ? currentPage : currentPage - 1;
    const left = renderedPages[leftIdx];
    const right = renderedPages[leftIdx + 1];

    return (
      <div className={`book-jacket ${isClassic ? 'classic' : ''}`}>
        {isClassic && (
          <>
            <span className="jacket-corner tl" />
            <span className="jacket-corner tr" />
            <span className="jacket-corner bl" />
            <span className="jacket-corner br" />
            <span className="book-ribbon" aria-hidden="true" />
            <span className="book-ribbon-tail" aria-hidden="true" />
          </>
        )}

        <div
          className="book-frame-spread"
          onClick={(e) => {
            if (e.target.closest('a, button')) return;
            onToggleHud();
          }}
        >
          {/* 3D Turning Page Leaf Overlay */}
          {showAnim && flipDir && (
            <div
              key={`leaf-${flipSeq}-${flipDir}`}
              className={`flip-leaf-overlay ${flipDir}`}
              aria-hidden="true"
            />
          )}

          <div className="book-page-sheet">
            {left && (
              <>
                <div className="book-page-running-head">
                  <span>{book.title}</span>
                  <span>{left.chapterTitle}</span>
                </div>
                <div
                  className="book-page-content"
                  style={textStyle}
                  dangerouslySetInnerHTML={{ __html: left.html }}
                />
                <div className="book-page-footer">
                  <span>{left.pageIndex + 1}</span>
                  <span>{renderedPages.length} total</span>
                </div>
              </>
            )}
          </div>

          <div className="book-page-sheet">
            {right ? (
              <>
                <div className="book-page-running-head">
                  <span>{right.chapterTitle}</span>
                  <span>{book.author}</span>
                </div>
                <div
                  className="book-page-content"
                  style={textStyle}
                  dangerouslySetInnerHTML={{ __html: right.html }}
                />
                <div className="book-page-footer">
                  <span>{right.chapterTitle}</span>
                  <span>{right.pageIndex + 1}</span>
                </div>
              </>
            ) : (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--r-ink-muted)',
                  fontStyle: 'italic',
                  fontFamily: fontCss,
                }}
              >
                End of book
              </div>
            )}
          </div>

          {/* Interactive corner page-curl triggers */}
          <button
            type="button"
            className="page-curl-trigger left"
            disabled={!canPrev}
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            title="Turn back (←)"
            aria-label="Turn page backward"
          />
          <button
            type="button"
            className="page-curl-trigger right"
            disabled={!canNext}
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            title="Turn forward (→)"
            aria-label="Turn page forward"
          />
        </div>
      </div>
    );
  }

  const page = renderedPages[currentPage] || renderedPages[0];
  return (
    <div
      className={`book-jacket ${isClassic ? 'classic single-wrap' : ''}`}
      style={{ maxWidth: `${settings.maxWidth + (isClassic ? 32 : 0)}px` }}
    >
      {isClassic && (
        <>
          <span className="jacket-corner tl" />
          <span className="jacket-corner tr" />
          <span className="jacket-corner bl" />
          <span className="jacket-corner br" />
        </>
      )}
      <div
        key={`single-${page?.pageIndex}-${flipSeq}`}
        className={`book-frame-single ${showAnim && flipDir === 'next' ? 'flip-next' : ''} ${showAnim && flipDir === 'prev' ? 'flip-prev' : ''}`}
        style={{ maxWidth: `${settings.maxWidth}px` }}
        onClick={(e) => {
          if (e.target.closest('a, button')) return;
          onToggleHud();
        }}
      >
        <div className="book-page-sheet" style={{ flex: 1 }}>
          <div className="book-page-running-head">
            <span>{book.title}</span>
            <span>{page?.chapterTitle}</span>
          </div>
          <div
            className="book-page-content"
            style={textStyle}
            dangerouslySetInnerHTML={{ __html: page?.html || '' }}
          />
          <div className="book-page-footer">
            <span>{book.author}</span>
            <span>
              Page {(page?.pageIndex ?? 0) + 1} of {renderedPages.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="page-curl-trigger left"
          disabled={!canPrev}
          onClick={(e) => {
            e.stopPropagation();
            onPrev();
          }}
          title="Turn back (←)"
          aria-label="Turn page backward"
        />
        <button
          type="button"
          className="page-curl-trigger right"
          disabled={!canNext}
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          title="Turn forward (→)"
          aria-label="Turn page forward"
        />
      </div>
    </div>
  );
}
