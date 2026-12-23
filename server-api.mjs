import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_HTML_BYTES = process.env.VERCEL ? 3.8 * 1024 * 1024 : 5 * 1024 * 1024;
const MAX_PDF_BYTES = process.env.VERCEL ? 4 * 1024 * 1024 : 25 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12000;
const MAX_REDIRECTS = 5;

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function isPrivateIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && parts[2] === 2) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateIPv4(ip);
  if (kind === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIPv4(lower.slice(7));
    }
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
      return true;
    }
    return false;
  }
  return true;
}

function parseScribdUrl(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  if (host !== 'scribd.com' && !host.endsWith('.scribd.com')) {
    return null;
  }
  const match = u.pathname.match(/^\/(?:document|doc|read|presentation|book)\/(\d+)(?:\/([^/?#]+))?/i);
  if (!match) {
    return {
      isScribd: true,
      scribdId: null,
      title: 'Scribd Document',
      originalUrl: u.toString(),
      embedUrl: null,
    };
  }
  const scribdId = match[1];
  const rawSlug = match[2] ? decodeURIComponent(match[2]) : '';
  const title = rawSlug
    ? rawSlug.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    : `Scribd Document ${scribdId}`;
  return {
    isScribd: true,
    scribdId,
    title,
    originalUrl: u.toString(),
    embedUrl: `https://www.scribd.com/embeds/${scribdId}/content?start_page=1&view_mode=scroll`,
  };
}

async function validatePublicUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Please enter a valid web URL (starting with https:// or http://).');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// web URLs are supported.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.localhost') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or private network addresses cannot be fetched.');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Private IP addresses cannot be fetched.');
    }
    return parsed;
  }
  let records;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve hostname "${host}".`);
  }
  if (!records || records.length === 0) {
    throw new Error(`Could not resolve hostname "${host}".`);
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error('Target address resolves to a private network and was blocked.');
    }
  }
  return parsed;
}

async function safeFetch(rawUrl, acceptHeader) {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const valid = await validatePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let response;
    try {
      response = await fetch(valid.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'BookModeReader/1.0 (+local distraction-free reader)',
          Accept: acceptHeader,
          'Accept-Language': 'en,hi;q=0.9,*;q=0.5',
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Redirect response had no target location.');
      }
      currentUrl = new URL(location, valid).toString();
      continue;
    }

    return { response, finalUrl: valid.toString() };
  }
  throw new Error('Too many redirects while loading URL.');
}

async function readBodyCapped(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) {
    return Buffer.alloc(0);
  }
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      reader.cancel().catch(() => {});
      throw new Error(`Content exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB safety limit.`);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

function looksLikeChallengeOrGate(html, status) {
  if (status === 401 || status === 403 || status === 429) {
    return {
      blocked: true,
      reason: status === 401 ? 'auth_required' : status === 429 ? 'rate_limited' : 'access_denied',
      message: `This site returned HTTP ${status} and does not allow direct reader extraction. Open it in your browser and use the BookMode Bookmarklet or Extension instead.`,
    };
  }
  const sample = html.slice(0, 12000).toLowerCase();
  if (
    sample.includes('cf-turnstile') ||
    sample.includes('challenge-platform') ||
    sample.includes('verify you are human') ||
    sample.includes('just a moment...') ||
    sample.includes('g-recaptcha') ||
    sample.includes('hcaptcha')
  ) {
    return {
      blocked: true,
      reason: 'bot_gate',
      message:
        'This website is protected by a human-verification check. Open it directly in your browser and activate the BookMode Bookmarklet or Extension once it loads.',
    };
  }
  return { blocked: false };
}

export function createApiMiddleware() {
  return async function apiMiddleware(req, res, next) {
    if (!req.url || !req.url.startsWith('/api/')) {
      return next();
    }

    const reqUrl = new URL(req.url, 'http://localhost');
    const pathname = reqUrl.pathname;

    if (pathname === '/api/health') {
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/extension.zip') {
      const zipCandidates = [
        path.join(__dirname, 'public', 'bookmode-extension.zip'),
        path.join(__dirname, 'dist', 'bookmode-extension.zip'),
      ];
      const zipPath = zipCandidates.find((p) => fs.existsSync(p));
      if (!zipPath) {
        return sendJson(res, 404, { ok: false, message: 'Extension archive not built yet.' });
      }
      const stat = fs.statSync(zipPath);
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="bookmode-extension.zip"',
        'Content-Length': stat.size,
        'X-Content-Type-Options': 'nosniff',
      });
      fs.createReadStream(zipPath).pipe(res);
      return;
    }

    if (pathname === '/api/extract') {
      const target = reqUrl.searchParams.get('url')?.trim();
      if (!target) {
        return sendJson(res, 400, { ok: false, message: 'Missing URL parameter.' });
      }

      // Handle Scribd cleanly without scraping or bypassing its viewer/limits
      const scribdInfo = parseScribdUrl(target);
      if (scribdInfo) {
        return sendJson(res, 200, {
          ok: true,
          kind: 'scribd',
          ...scribdInfo,
        });
      }

      try {
        const { response, finalUrl } = await safeFetch(
          target,
          'text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9,*/*;q=0.8'
        );
        const contentType = (response.headers.get('content-type') || '').toLowerCase();

        if (contentType.includes('application/pdf') || finalUrl.toLowerCase().endsWith('.pdf')) {
          if (!response.ok) {
            return sendJson(res, 200, {
              ok: false,
              kind: 'blocked',
              message: `Could not load this PDF (HTTP ${response.status}).`,
              originalUrl: finalUrl,
            });
          }
          return sendJson(res, 200, {
            ok: true,
            kind: 'pdf',
            finalUrl,
            proxyUrl: `/api/pdf?url=${encodeURIComponent(finalUrl)}`,
            title: decodeURIComponent(path.basename(new URL(finalUrl).pathname) || 'Document.pdf'),
          });
        }

        if (contentType.includes('text/plain') || contentType.includes('text/markdown')) {
          const buf = await readBodyCapped(response, MAX_HTML_BYTES);
          return sendJson(res, 200, {
            ok: true,
            kind: 'text',
            finalUrl,
            title: decodeURIComponent(path.basename(new URL(finalUrl).pathname) || finalUrl),
            text: buf.toString('utf-8'),
          });
        }

        const buf = await readBodyCapped(response, MAX_HTML_BYTES);
        const html = buf.toString('utf-8');
        const gate = looksLikeChallengeOrGate(html, response.status);
        if (gate.blocked) {
          return sendJson(res, 200, {
            ok: false,
            kind: 'blocked',
            reason: gate.reason,
            message: gate.message,
            originalUrl: finalUrl,
          });
        }

        if (!response.ok) {
          return sendJson(res, 200, {
            ok: false,
            kind: 'error',
            message: `Website returned HTTP ${response.status}. Try opening it directly and using the BookMode Extension or Bookmarklet.`,
            originalUrl: finalUrl,
          });
        }

        return sendJson(res, 200, {
          ok: true,
          kind: 'html',
          finalUrl,
          html,
        });
      } catch (err) {
        return sendJson(res, 200, {
          ok: false,
          kind: 'error',
          message: err.name === 'AbortError'
            ? 'The website took too long to respond.'
            : err.message || 'Could not load that URL.',
          originalUrl: target,
        });
      }
    }

    if (pathname === '/api/pdf') {
      const target = reqUrl.searchParams.get('url')?.trim();
      if (!target) {
        return sendJson(res, 400, { ok: false, message: 'Missing URL parameter.' });
      }
      try {
        const { response } = await safeFetch(target, 'application/pdf,*/*;q=0.5');
        if (!response.ok) {
          return sendJson(res, response.status, {
            ok: false,
            message: `PDF request returned HTTP ${response.status}.`,
          });
        }
        const buf = await readBodyCapped(response, MAX_PDF_BYTES);
        res.writeHead(200, {
          'Content-Type': 'application/pdf',
          'Content-Length': buf.byteLength,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, max-age=300',
        });
        res.end(buf);
      } catch (err) {
        return sendJson(res, 502, {
          ok: false,
          message: err.message || 'Failed to fetch PDF.',
        });
      }
      return;
    }

    return sendJson(res, 404, { ok: false, message: 'Unknown API endpoint.' });
  };
}
