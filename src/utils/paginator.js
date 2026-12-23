/**
 * Splits chapter HTML into comfortable, book-like pages so Single Page and
 * Two-Page Open Book Spread feel balanced and predictable across English & Hindi text.
 */
export function paginateBook(chapters, fontSize = 19, lineHeight = 1.72) {
  if (!Array.isArray(chapters) || chapters.length === 0) {
    return {
      pages: [{ pageIndex: 0, chapterIndex: 0, chapterTitle: 'Empty', html: '<p>No readable content.</p>', plainText: '' }],
      toc: [],
      totalWords: 0,
    };
  }

  // Scale target character budget inversely with font size & line height so
  // every page (including tall Devanagari glyphs & blockquotes) fits comfortably
  // inside the spread sheet with visible page numbers and zero clipping.
  const sizeScale = (19 / Math.max(13, fontSize)) * (1.72 / Math.max(1.25, lineHeight));
  const targetChars = Math.max(380, Math.min(1350, Math.round(860 * sizeScale)));

  const pages = [];
  const toc = [];
  let totalWords = 0;

  chapters.forEach((chapter, chIdx) => {
    const startPage = pages.length;
    const holder = document.createElement('div');
    holder.innerHTML = chapter.html || '';

    const nodes = Array.from(holder.childNodes).filter((n) => {
      if (n.nodeType === 3) return n.textContent.trim().length > 0;
      return n.nodeType === 1;
    });

    if (nodes.length === 0) {
      return;
    }

    let bucketHtml = [];
    let bucketText = [];
    let currentLen = 0;

    const flush = () => {
      if (bucketHtml.length === 0) return;
      const plain = bucketText.join(' ').replace(/\s+/g, ' ').trim();
      totalWords += countWords(plain);
      pages.push({
        pageIndex: pages.length,
        chapterIndex: chIdx,
        chapterTitle: chapter.title || `Chapter ${chIdx + 1}`,
        html: bucketHtml.join('\n'),
        plainText: plain,
      });
      bucketHtml = [];
      bucketText = [];
      currentLen = 0;
    };

    for (const node of nodes) {
      const html = node.nodeType === 1 ? node.outerHTML : `<p>${escapeBasic(node.textContent)}</p>`;
      const text = (node.textContent || '').trim();
      const hasDevanagari = /[\u0900-\u097F]/.test(text);
      const scriptFactor = hasDevanagari ? 1.18 : 1.0;
      const weight =
        node.nodeType === 1 && node.tagName === 'IMG'
          ? Math.round(targetChars * 0.55)
          : node.nodeType === 1 && /^H[1-3]$/.test(node.tagName)
          ? Math.max(130, Math.round(text.length * 1.45))
          : node.nodeType === 1 && node.tagName === 'BLOCKQUOTE'
          ? Math.round(text.length * 1.25 * scriptFactor)
          : node.nodeType === 1 && (node.tagName === 'UL' || node.tagName === 'OL')
          ? Math.round(text.length * 1.22 * scriptFactor) + 70
          : Math.round(text.length * scriptFactor) + 45;

      if (bucketHtml.length > 0 && currentLen + weight > targetChars) {
        flush();
      }
      bucketHtml.push(html);
      if (text) bucketText.push(text);
      currentLen += weight;
    }
    flush();

    toc.push({
      chapterIndex: chIdx,
      title: chapter.title || `Chapter ${chIdx + 1}`,
      pageIndex: startPage,
    });
  });

  if (pages.length === 0) {
    pages.push({ pageIndex: 0, chapterIndex: 0, chapterTitle: 'Book', html: '<p>Empty document.</p>', plainText: '' });
  }

  return { pages, toc, totalWords };
}

export function countWords(str) {
  if (!str) return 0;
  return str.trim().split(/\s+/).filter(Boolean).length;
}

export function estimateMinutesLeft(pages, currentPageIndex, wpm = 210) {
  if (!pages || pages.length === 0) return 0;
  let remainingWords = 0;
  for (let i = currentPageIndex; i < pages.length; i++) {
    remainingWords += countWords(pages[i].plainText);
  }
  return Math.max(1, Math.ceil(remainingWords / wpm));
}

export function highlightSearchInHtml(html, query) {
  const q = (query || '').trim();
  if (!q || q.length < 2) return html;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');

  const container = document.createElement('div');
  container.innerHTML = html;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let n;
  while ((n = walker.nextNode())) {
    if (n.nodeValue && regex.test(n.nodeValue)) {
      textNodes.push(n);
    }
    regex.lastIndex = 0;
  }

  for (const tn of textNodes) {
    const frag = document.createDocumentFragment();
    const parts = tn.nodeValue.split(regex);
    parts.forEach((part, idx) => {
      if (idx % 2 === 1) {
        const mark = document.createElement('mark');
        mark.className = 'bm-search-hit';
        mark.textContent = part;
        frag.appendChild(mark);
      } else if (part) {
        frag.appendChild(document.createTextNode(part));
      }
    });
    tn.parentNode?.replaceChild(frag, tn);
  }
  return container.innerHTML;
}

function escapeBasic(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
