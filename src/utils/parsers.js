import DOMPurify from 'dompurify';
import { Readability } from '@mozilla/readability';
import { marked } from 'marked';
import JSZip from 'jszip';

const COVERS = [
  'linear-gradient(135deg, #7c2d12 0%, #c2410c 100%)',
  'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
  'linear-gradient(135deg, #14532d 0%, #10b981 100%)',
  'linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)',
  'linear-gradient(135deg, #1f2937 0%, #4b5563 100%)',
  'linear-gradient(135deg, #831843 0%, #db2777 100%)',
];

function pickCover(title = '') {
  let sum = 0;
  for (let i = 0; i < title.length; i++) sum += title.charCodeAt(i);
  return COVERS[sum % COVERS.length];
}

export function sanitizeHtml(html) {
  return DOMPurify.sanitize(html || '', {
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'noscript'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });
}

function splitHtmlIntoChapters(cleanHtml, fallbackTitle) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = cleanHtml;
  const headings = Array.from(wrapper.querySelectorAll('h1, h2'));

  if (headings.length < 2) {
    return [{ title: fallbackTitle || 'Chapter 1', html: cleanHtml }];
  }

  const chapters = [];
  let currentTitle = fallbackTitle || 'Introduction';
  let bucket = [];

  for (const child of Array.from(wrapper.childNodes)) {
    const isBreak = child.nodeType === 1 && (child.tagName === 'H1' || child.tagName === 'H2');
    if (isBreak && bucket.length > 0) {
      const html = bucket.map((n) => (n.outerHTML !== undefined ? n.outerHTML : n.textContent)).join('').trim();
      if (html) chapters.push({ title: currentTitle, html });
      bucket = [];
      currentTitle = child.textContent?.trim() || `Section ${chapters.length + 1}`;
    } else if (isBreak) {
      currentTitle = child.textContent?.trim() || currentTitle;
    }
    bucket.push(child);
  }
  if (bucket.length > 0) {
    const html = bucket.map((n) => (n.outerHTML !== undefined ? n.outerHTML : n.textContent)).join('').trim();
    if (html) chapters.push({ title: currentTitle, html });
  }
  return chapters.length > 0 ? chapters : [{ title: fallbackTitle || 'Chapter 1', html: cleanHtml }];
}

function resolveRelativeUrls(html, baseUrl) {
  if (!baseUrl) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('img[src]').forEach((img) => {
    try {
      img.setAttribute('src', new URL(img.getAttribute('src'), baseUrl).toString());
    } catch {
      // leave as is
    }
  });
  doc.querySelectorAll('a[href]').forEach((a) => {
    try {
      a.setAttribute('href', new URL(a.getAttribute('href'), baseUrl).toString());
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    } catch {
      // leave as is
    }
  });
  return doc.body.innerHTML;
}

export function parseArticleFromHtml(rawHtml, url, fallbackTitle = 'Web Article') {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  // Inject <base> so Readability resolves relative links cleanly
  try {
    const base = doc.createElement('base');
    base.href = url;
    doc.head?.appendChild(base);
  } catch {
    // ignore
  }

  let parsed = null;
  try {
    parsed = new Readability(doc).parse();
  } catch {
    parsed = null;
  }

  const title = parsed?.title || doc.title || fallbackTitle;
  const author = parsed?.byline || (url ? new URL(url).hostname : 'Web Page');
  const rawBody = parsed?.content || doc.body?.innerHTML || '';
  const withAbs = resolveRelativeUrls(rawBody, url);
  const clean = sanitizeHtml(withAbs);
  const chapters = splitHtmlIntoChapters(clean, title);

  return {
    id: `url-${btoa(unescape(encodeURIComponent(url))).slice(0, 24)}`,
    kind: 'text',
    sourceUrl: url,
    title,
    subtitle: parsed?.excerpt || url,
    author,
    badge: 'Web Book',
    coverGradient: pickCover(title),
    chapters,
  };
}

export function parsePlainTextBook(text, title = 'Untitled Document', source = 'Local Text') {
  const normalized = (text || '').replace(/\r\n/g, '\n').trim();
  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const chapterRegex = /^(chapter|अध्याय|part|section)\s+[\divx१२३४५६७८९०]+/i;
  const chapters = [];
  let curTitle = title;
  let curParas = [];

  for (const block of blocks) {
    const singleLine = !block.includes('\n') && block.length < 100;
    if (singleLine && chapterRegex.test(block)) {
      if (curParas.length > 0) {
        chapters.push({ title: curTitle, html: curParas.join('\n') });
        curParas = [];
      }
      curTitle = block;
      curParas.push(`<h2>${escapeHtml(block)}</h2>`);
    } else {
      curParas.push(`<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`);
    }
  }
  if (curParas.length > 0) {
    chapters.push({ title: curTitle, html: curParas.join('\n') });
  }
  if (chapters.length === 0) {
    chapters.push({ title, html: `<p>${escapeHtml(normalized)}</p>` });
  }

  return {
    id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'text',
    title,
    subtitle: `${blocks.length} paragraphs`,
    author: source,
    badge: 'Text Book',
    coverGradient: pickCover(title),
    chapters,
  };
}

export function parseMarkdownBook(md, title = 'Markdown Book') {
  const rendered = marked.parse(md || '');
  const clean = sanitizeHtml(rendered);
  const chapters = splitHtmlIntoChapters(clean, title);
  return {
    id: `md-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'text',
    title,
    subtitle: `${chapters.length} section${chapters.length === 1 ? '' : 's'}`,
    author: 'Markdown File',
    badge: 'Markdown',
    coverGradient: pickCover(title),
    chapters,
  };
}

export async function parseEpubFile(file) {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) throw new Error('Invalid EPUB file (missing META-INF/container.xml).');

  const containerXml = await containerFile.async('string');
  const parser = new DOMParser();
  const cDoc = parser.parseFromString(containerXml, 'application/xml');
  const opfPath = cDoc.querySelector('rootfile')?.getAttribute('full-path');
  if (!opfPath) throw new Error('Invalid EPUB structure (missing rootfile).');

  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const opfStr = await zip.file(opfPath)?.async('string');
  if (!opfStr) throw new Error('Could not read EPUB package manifest.');

  const opfDoc = parser.parseFromString(opfStr, 'application/xml');
  const title =
    opfDoc.querySelector('title')?.textContent?.trim() || file.name.replace(/\.epub$/i, '');
  const author = opfDoc.querySelector('creator')?.textContent?.trim() || 'EPUB Book';

  const manifest = new Map();
  opfDoc.querySelectorAll('manifest > item').forEach((item) => {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) manifest.set(id, decodeURIComponent(href));
  });

  const spineItems = Array.from(opfDoc.querySelectorAll('spine > itemref'))
    .map((el) => manifest.get(el.getAttribute('idref')))
    .filter(Boolean);

  const chapters = [];
  for (let i = 0; i < spineItems.length; i++) {
    const href = spineItems[i];
    const cleanPath = normalizeZipPath(opfDir + href);
    const zEntry = zip.file(cleanPath);
    if (!zEntry) continue;
    const xhtml = await zEntry.async('string');
    const xDoc = parser.parseFromString(xhtml, 'text/html');
    const heading = xDoc.querySelector('h1, h2, h3, title')?.textContent?.trim();
    const rawBody = xDoc.body?.innerHTML?.trim() || '';
    if (!rawBody || rawBody.replace(/<[^>]+>/g, '').trim().length < 8) continue;
    chapters.push({
      title: heading || `Chapter ${chapters.length + 1}`,
      html: sanitizeHtml(rawBody),
    });
  }

  if (chapters.length === 0) {
    throw new Error('No readable chapters were found inside this EPUB.');
  }

  return {
    id: `epub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'text',
    title,
    subtitle: `${chapters.length} chapters`,
    author,
    badge: 'EPUB',
    coverGradient: pickCover(title),
    chapters,
  };
}

function normalizeZipPath(p) {
  const parts = p.replace(/\\/g, '/').split('/');
  const out = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export async function parseLocalFile(file) {
  const name = file.name || 'Document';
  const lower = name.toLowerCase();
  const baseTitle = name.replace(/\.[^.]+$/, '');

  if (lower.endsWith('.pdf')) {
    const pdfData = await file.arrayBuffer();
    return {
      id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: 'pdf',
      title: baseTitle,
      subtitle: `${(file.size / (1024 * 1024)).toFixed(2)} MB PDF`,
      author: 'Local PDF Document',
      badge: 'PDF',
      coverGradient: pickCover(baseTitle),
      pdfData,
    };
  }

  if (lower.endsWith('.epub')) {
    return parseEpubFile(file);
  }

  const text = await file.text();
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return parseMarkdownBook(text, baseTitle);
  }
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return parseArticleFromHtml(text, `https://local.file/${encodeURIComponent(name)}`, baseTitle);
  }
  return parsePlainTextBook(text, baseTitle, 'Local File');
}

export async function loadBookFromUrl(rawInput) {
  let url = (rawInput || '').trim();
  if (!url) throw new Error('Please paste a website URL first.');
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  const res = await fetch(`/api/extract?url=${encodeURIComponent(url)}`);
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let errMsg = `Could not load that URL (HTTP ${res.status}).`;
    if (contentType.includes('application/json')) {
      try {
        const errData = await res.json();
        if (errData?.message) errMsg = errData.message;
      } catch {
        // Fallback to HTTP status message
      }
    }
    throw new Error(errMsg);
  }
  if (!contentType.includes('application/json')) {
    throw new Error('The extractor returned an unexpected response. Try pasting the text directly.');
  }
  const data = await res.json();

  if (!data.ok) {
    throw new Error(data.message || 'Could not load that URL.');
  }

  if (data.kind === 'scribd') {
    return {
      id: `scribd-${data.scribdId || Date.now()}`,
      kind: 'scribd',
      title: data.title || 'Scribd Document',
      subtitle: data.originalUrl,
      author: 'Scribd Document Viewer',
      badge: 'Scribd',
      scribdId: data.scribdId,
      originalUrl: data.originalUrl,
      embedUrl: data.embedUrl,
      coverGradient: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
    };
  }

  if (data.kind === 'pdf') {
    return {
      id: `pdf-url-${btoa(unescape(encodeURIComponent(data.finalUrl))).slice(0, 22)}`,
      kind: 'pdf-url',
      title: data.title || 'Web PDF',
      subtitle: data.finalUrl,
      author: new URL(data.finalUrl).hostname,
      badge: 'Web PDF',
      proxyUrl: data.proxyUrl,
      originalUrl: data.finalUrl,
      coverGradient: pickCover(data.title),
    };
  }

  if (data.kind === 'text') {
    return parsePlainTextBook(data.text, data.title || url, new URL(data.finalUrl).hostname);
  }

  return parseArticleFromHtml(data.html, data.finalUrl, url);
}
