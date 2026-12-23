import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Loader2, FileUp } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Helper so PdfBookStage and ReaderView always agree on which PDF pages form a spread.
 * Returns { left: 1-based pageNum | null, right: 1-based pageNum | null, isCover: boolean }.
 */
export function getPdfSpreadPair(pageIndex, totalPages, coverSingle = true) {
  const num = Math.max(1, Math.min(totalPages, pageIndex + 1));
  if (coverSingle) {
    if (num === 1) return { left: null, right: 1, isCover: true };
    const evenStart = num % 2 === 0 ? num : num - 1;
    return {
      left: evenStart,
      right: evenStart + 1 <= totalPages ? evenStart + 1 : null,
      isCover: false,
    };
  }
  const oddStart = num % 2 === 1 ? num : num - 1;
  return {
    left: oddStart,
    right: oddStart + 1 <= totalPages ? oddStart + 1 : null,
    isCover: false,
  };
}

async function resolveOutlineItems(doc, items, depth = 0, out = []) {
  if (!Array.isArray(items) || depth > 3) return out;
  for (const item of items) {
    let pageIndex = null;
    try {
      let dest = item.dest;
      if (typeof dest === 'string') {
        dest = await doc.getDestination(dest);
      }
      if (Array.isArray(dest) && dest[0]) {
        pageIndex = await doc.getPageIndex(dest[0]);
      }
    } catch {
      pageIndex = null;
    }
    if (typeof pageIndex === 'number' && pageIndex >= 0) {
      out.push({
        chapterIndex: out.length,
        title: item.title || `Section ${out.length + 1}`,
        pageIndex,
        depth,
      });
    }
    if (item.items && item.items.length > 0) {
      await resolveOutlineItems(doc, item.items, depth + 1, out);
    }
  }
  return out;
}

function PdfPageCanvas({ pdfDoc, pageNumber, fit, zoom, rotation, isSpread, filterCss, pageLabelSide }) {
  const canvasRef = useRef(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let renderTask = null;

    async function draw() {
      if (!pdfDoc || !canvasRef.current || !pageNumber || pageNumber < 1 || pageNumber > pdfDoc.numPages) return;
      setRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const baseViewport = page.getViewport({ scale: 1, rotation });

        const availW = Math.max(300, window.innerWidth - (window.innerWidth < 1020 ? 116 : 240));
        const availH = Math.max(360, window.innerHeight - 196);
        const targetW = isSpread ? (availW - 44) / 2 : availW - 36;

        let baseScale;
        if (fit === 'width') {
          baseScale = targetW / baseViewport.width;
        } else {
          // Default 'page': fit cleanly inside both width AND height so nothing clips
          baseScale = Math.min(targetW / baseViewport.width, availH / baseViewport.height);
        }
        const finalScale = Math.max(0.35, baseScale * zoom);
        const viewport = page.getViewport({ scale: finalScale * dpr, rotation });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: false });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch {
        // ignore cancelled render on rapid flip
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    draw();
    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pdfDoc, pageNumber, fit, zoom, rotation, isSpread]);

  return (
    <div
      className={`pdf-canvas-card ${pageLabelSide || ''}`}
      style={{ filter: filterCss, position: 'relative' }}
    >
      <canvas ref={canvasRef} style={{ opacity: rendering ? 0.92 : 1, transition: 'opacity 0.14s ease' }} />
    </div>
  );
}

export default function PdfBookStage({
  book,
  currentPage,
  settings,
  flipDir,
  flipSeq,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onTotalPagesReady,
  onPdfDocReady,
  onOutlineReady,
  onToggleHud,
  onRequestUploadPdf,
}) {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resizeTick, setResizeTick] = useState(0);

  useEffect(() => {
    let t;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(() => setResizeTick((n) => n + 1), 160);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    let destroyed = false;
    let task = null;

    async function load() {
      setLoading(true);
      setError('');
      try {
        if (book.kind === 'pdf' && book.pdfData) {
          const copy = book.pdfData.slice(0);
          task = pdfjsLib.getDocument({ data: copy });
        } else if (book.kind === 'pdf-url' && book.proxyUrl) {
          task = pdfjsLib.getDocument(book.proxyUrl);
        } else {
          throw new Error('This saved PDF is missing its file data. Please open the PDF file again.');
        }
        const doc = await task.promise;
        if (destroyed) {
          doc.destroy?.();
          return;
        }
        setPdfDoc(doc);
        onTotalPagesReady(doc.numPages);
        onPdfDocReady?.(doc);

        // Extract embedded PDF Table of Contents bookmarks asynchronously
        try {
          const rawOutline = await doc.getOutline();
          if (!destroyed && rawOutline && rawOutline.length > 0) {
            const parsed = await resolveOutlineItems(doc, rawOutline);
            if (!destroyed) onOutlineReady?.(parsed);
          } else if (!destroyed) {
            onOutlineReady?.([]);
          }
        } catch {
          if (!destroyed) onOutlineReady?.([]);
        }
      } catch (err) {
        if (!destroyed) setError(err?.message || 'Failed to render PDF document.');
      } finally {
        if (!destroyed) setLoading(false);
      }
    }

    load();
    return () => {
      destroyed = true;
      onPdfDocReady?.(null);
      task?.destroy?.();
    };
  }, [book]);

  // Gently pre-warm nearby page objects so flipping feels instant
  useEffect(() => {
    if (!pdfDoc) return;
    const nums = [currentPage - 1, currentPage, currentPage + 1, currentPage + 2, currentPage + 3];
    nums.forEach((n) => {
      if (n >= 1 && n <= pdfDoc.numPages) {
        pdfDoc.getPage(n).catch(() => {});
      }
    });
  }, [pdfDoc, currentPage]);

  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
          padding: 36,
          background: 'var(--r-page)',
          border: '1px solid var(--r-border)',
          borderRadius: 16,
          color: 'var(--r-ink-muted)',
        }}
      >
        <Loader2 size={28} className="spin" style={{ color: 'var(--r-accent)' }} />
        <span style={{ fontWeight: 500, color: 'var(--r-ink)' }}>Opening PDF into Book Mode…</span>
        <span style={{ fontSize: 12.5 }}>{book.title}</span>
      </div>
    );
  }

  if (error || !pdfDoc) {
    return (
      <div
        style={{
          maxWidth: 460,
          textAlign: 'center',
          padding: 32,
          background: 'var(--r-page)',
          borderRadius: 18,
          border: '1px solid var(--r-border)',
          boxShadow: '0 20px 55px rgba(0,0,0,0.18)',
        }}
      >
        <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)', fontSize: 22 }}>
          Could not open PDF
        </h3>
        <p style={{ margin: '0 0 18px', color: 'var(--r-ink-muted)', fontSize: 14, lineHeight: 1.55 }}>
          {error}
        </p>
        {onRequestUploadPdf && (
          <button type="button" className="btn-primary" onClick={onRequestUploadPdf}>
            <FileUp size={16} /> Choose a PDF File
          </button>
        )}
      </div>
    );
  }

  const filterCss = 'var(--r-pdf-filter)';
  const isClassic = settings.bookFrameStyle !== 'minimal';
  const showAnim = settings.flipAnimation !== false && flipSeq > 0;
  const fit = settings.pdfFit || 'page';
  const zoom = settings.pdfZoom || 1.0;
  const rotation = settings.pdfRotate || 0;
  const coverSingle = settings.pdfCoverSingle !== false;

  const handleSurfaceClick = (e) => {
    if (e.target.closest('button, a')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    if (xRatio < 0.28 && canPrev) onPrev();
    else if (xRatio > 0.72 && canNext) onNext();
    else onToggleHud();
  };

  if (settings.layout === 'scroll') {
    const pageNums = Array.from({ length: Math.min(pdfDoc.numPages, 80) }, (_, i) => i + 1);
    return (
      <div
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, paddingBottom: 48 }}
        onClick={onToggleHud}
      >
        {pageNums.map((num) => (
          <div key={`${num}-${resizeTick}`} className={isClassic ? 'pdf-scroll-framed' : ''}>
            <PdfPageCanvas
              pdfDoc={pdfDoc}
              pageNumber={num}
              fit={fit}
              zoom={zoom}
              rotation={rotation}
              isSpread={false}
              filterCss={filterCss}
            />
            <div style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--r-ink-muted)', marginTop: 6 }}>
              Page {num} of {pdfDoc.numPages}
            </div>
          </div>
        ))}
        {pdfDoc.numPages > 80 && (
          <div style={{ fontSize: 13, color: 'var(--r-ink-muted)' }}>
            Showing first 80 of {pdfDoc.numPages} pages in scroll mode. Switch to Single or 2-Page Spread to browse all pages smoothly.
          </div>
        )}
      </div>
    );
  }

  if (settings.layout === 'spread') {
    const { left, right, isCover } = getPdfSpreadPair(currentPage, pdfDoc.numPages, coverSingle);
    const showingTwo = !!left && !!right;

    return (
      <div
        className={`book-jacket ${isClassic ? 'classic' : ''} ${!showingTwo ? 'single-wrap' : ''}`}
        style={{ width: 'fit-content', maxWidth: '100%' }}
      >
        {isClassic && (
          <>
            <span className="jacket-corner tl" />
            <span className="jacket-corner tr" />
            <span className="jacket-corner bl" />
            <span className="jacket-corner br" />
            {showingTwo && (
              <>
                <span className="book-ribbon" aria-hidden="true" />
                <span className="book-ribbon-tail" aria-hidden="true" />
              </>
            )}
          </>
        )}

        <div
          className={`pdf-book-surface ${showingTwo ? 'is-spread' : 'is-single'}`}
          onClick={handleSurfaceClick}
        >
          {showAnim && flipDir && (
            <div
              key={`pdf-leaf-${flipSeq}-${flipDir}`}
              className={`flip-leaf-overlay ${flipDir}`}
              aria-hidden="true"
            />
          )}

          {left && (
            <PdfPageCanvas
              key={`l-${left}-${resizeTick}`}
              pdfDoc={pdfDoc}
              pageNumber={left}
              fit={fit}
              zoom={zoom}
              rotation={rotation}
              isSpread={showingTwo}
              filterCss={filterCss}
              pageLabelSide="left-page"
            />
          )}

          {right && (
            <PdfPageCanvas
              key={`r-${right}-${resizeTick}`}
              pdfDoc={pdfDoc}
              pageNumber={right}
              fit={fit}
              zoom={zoom}
              rotation={rotation}
              isSpread={showingTwo}
              filterCss={filterCss}
              pageLabelSide={isCover ? 'cover-page' : 'right-page'}
            />
          )}

          {isCover && (
            <div className="pdf-cover-badge" aria-hidden="true">
              Cover · Tap right or press → to open
            </div>
          )}

          <button
            type="button"
            className="page-curl-trigger left"
            disabled={!canPrev}
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            title="Turn back (←)"
            aria-label="Turn PDF page backward"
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
            aria-label="Turn PDF page forward"
          />
        </div>
      </div>
    );
  }

  const pageNum = currentPage + 1;
  return (
    <div
      className={`book-jacket ${isClassic ? 'classic single-wrap' : ''}`}
      style={{ width: 'fit-content', maxWidth: '100%' }}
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
        key={`pdf-single-${pageNum}-${flipSeq}`}
        className={`pdf-book-surface is-single ${showAnim && flipDir === 'next' ? 'flip-next' : ''} ${showAnim && flipDir === 'prev' ? 'flip-prev' : ''}`}
        onClick={handleSurfaceClick}
      >
        <PdfPageCanvas
          key={`s-${pageNum}-${resizeTick}`}
          pdfDoc={pdfDoc}
          pageNumber={pageNum}
          fit={fit}
          zoom={zoom}
          rotation={rotation}
          isSpread={false}
          filterCss={filterCss}
        />
        <button
          type="button"
          className="page-curl-trigger left"
          disabled={!canPrev}
          onClick={(e) => {
            e.stopPropagation();
            onPrev();
          }}
          title="Turn back (←)"
          aria-label="Turn PDF page backward"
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
          aria-label="Turn PDF page forward"
        />
      </div>
    </div>
  );
}
