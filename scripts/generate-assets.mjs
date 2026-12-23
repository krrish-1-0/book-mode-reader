import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const PUBLIC_DIR = path.join(ROOT, 'public');

// Minimal pure-Node PNG generator for crisp amber rounded-square book icon
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const r = size * 0.22;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      // Rounded square mask
      const dx = Math.max(r - x, 0, x - (size - 1 - r));
      const dy = Math.max(r - y, 0, y - (size - 1 - r));
      const dist = Math.hypot(dx, dy);
      if (dist > r + 0.5) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // Draw warm cream open-book silhouette inside amber rounded badge
      const nx = x / size;
      const ny = y / size;
      const inBookY = ny >= 0.27 && ny <= 0.74;
      const inLeftPage = nx >= 0.2 && nx <= 0.47 && inBookY;
      const inRightPage = nx >= 0.53 && nx <= 0.8 && inBookY;
      const pageCurve =
        inBookY &&
        ((inLeftPage && ny > 0.27 + (nx - 0.2) * 0.08 && ny < 0.74 - (0.47 - nx) * 0.08) ||
          (inRightPage && ny > 0.27 + (0.8 - nx) * 0.08 && ny < 0.74 - (nx - 0.53) * 0.08));

      if (pageCurve) {
        raw[px] = 252;
        raw[px + 1] = 248;
        raw[px + 2] = 240;
        raw[px + 3] = 255;
      } else {
        // Subtle gradient terracotta/amber
        const grad = (nx + ny) / 2;
        raw[px] = Math.round(196 - grad * 38);
        raw[px + 1] = Math.round(108 - grad * 36);
        raw[px + 2] = Math.round(24 - grad * 12);
        raw[px + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function escapePdfText(str) {
  let out = '';
  for (const ch of String(str)) {
    if (ch === '\\') out += '\\\\';
    else if (ch === '(') out += '\\(';
    else if (ch === ')') out += '\\)';
    else if (ch === '\u2014') out += '\\227'; // WinAnsi em-dash (—)
    else if (ch === '\u2013') out += '\\226'; // WinAnsi en-dash (–)
    else if (ch === '\u00b7') out += '\\267'; // WinAnsi middle dot (·)
    else if (ch === '\u2019') out += '\\222'; // WinAnsi right single quote (’)
    else if (ch === '\u2018') out += '\\221'; // WinAnsi left single quote (‘)
    else if (ch === '\u201c') out += '\\223'; // WinAnsi left double quote (“)
    else if (ch === '\u201d') out += '\\224'; // WinAnsi right double quote (”)
    else if (ch.charCodeAt(0) < 128) out += ch;
    else out += ' ';
  }
  return out;
}

function toPdfUtf16Hex(str) {
  const buf = Buffer.from(String(str), 'utf16le');
  // Swap little-endian UTF-16 code units to big-endian for PDF UTF-16BE string
  const be = Buffer.alloc(buf.length + 2);
  be[0] = 0xfe;
  be[1] = 0xff;
  for (let i = 0; i < buf.length; i += 2) {
    be[2 + i] = buf[i + 1];
    be[2 + i + 1] = buf[i];
  }
  return `<${be.toString('hex').toUpperCase()}>`;
}

function wrapText(text, maxChars = 62) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if (line.length + 1 + w.length <= maxChars) line += ' ' + w;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function buildSamplePdfBuffer() {
  // Classic 6.5 x 9 in trade-paperback pages (468 x 648 pt)
  const W = 468;
  const H = 648;
  const pagesData = [
    {
      cover: true,
      title: 'The Art of Calm Reading',
      subtitle: 'A Pocket BookMode Sample PDF Edition',
      author: 'BookMode Library · 8 Pages',
      note: 'Open this PDF inside BookMode to test 2-page hardcover spreads, 3D page flipping, zoom, themes, bookmarks, thumbnails, and text search.',
    },
    {
      header: 'CONTENTS',
      heading: 'Inside This Edition',
      isToc: true,
      items: [
        ['Chapter 1 — Clear the Desk', 'Page 3'],
        ['Chapter 2 — The Rhythm of Pages', 'Page 4'],
        ['Chapter 3 — Margins, Light & Comfort', 'Page 5'],
        ['Chapter 4 — Turning Ideas Into Habits', 'Page 6'],
        ['Chapter 5 — Bookmarking What Matters', 'Page 7'],
        ['Afterword — Reading Anywhere', 'Page 8'],
      ],
    },
    {
      header: 'CHAPTER 1',
      heading: 'Clear the Desk',
      paras: [
        'Every great reading session begins with removal. Before a single paragraph can settle into memory, the distractions competing for your eyes must step quietly out of view.',
        'Physical books solved this centuries ago. When you open a paperback, your phone screen fades from peripheral vision and the edges of the room soften. Only crisp ink and warm paper remain.',
        'Digital PDFs often forget that lesson. Cluttered toolbars, cramped side panels, and stark white backgrounds turn thoughtful books into spreadsheets. BookMode restores the feeling of a quiet desk where only the book matters.',
        'Try clicking the Left or Right arrows flanking this book, or simply tap the left or right page directly to flip effortlessly from spread to spread.',
      ],
    },
    {
      header: 'CHAPTER 2',
      heading: 'The Rhythm of Pages',
      paras: [
        'Scrolling is designed for feeds that never end. Pagination is designed for understanding. When a book is divided into distinct pages, your mind maps ideas spatially — remembering that an insight sat near the top of a left-hand page or beside the turn of a chapter.',
        'Notice how two-page open spreads create natural pacing. With Cover Page enabled in Book Controls (Aa), page 1 stands alone like a real printed cover, while pages 2-3, 4-5, and 6-7 pair together seamlessly.',
        'Prefer single-page focus on a smaller laptop or tablet? Switch to Single Page mode at any moment, or toggle Fit Width when inspecting dense diagrams and textbooks.',
      ],
    },
    {
      header: 'CHAPTER 3',
      heading: 'Margins, Light & Comfort',
      paras: [
        'Good light invites long reading. Harsh blue glare late at night does the opposite, forcing your eyes to squint even when the text is sharp. Open the Aa Control Drawer and test the five reading palettes: Paper, Sepia, Light, Slate, and Night.',
        'In Sepia mode, bright white PDF pages soften into antique cream. In Slate and Night modes, pages gently invert with balanced contrast so midnight reading feels effortless.',
        'Slide Night Warmth upward to add a subtle amber reading-lamp filter, or adjust Brightness until the pages match the room around you.',
      ],
    },
    {
      header: 'CHAPTER 4',
      heading: 'Turning Ideas Into Habits',
      paras: [
        'Small consistent sessions outlast rare marathons. Reading just eight calm pages each morning totals nearly three thousand pages over a single year — more than ten complete non-fiction books.',
        'Because BookMode saves your opened PDFs privately inside your browser storage, returning tomorrow drops you straight back onto the exact page where you stopped tonight, with your preferred theme and zoom intact.',
        'Use the auto-flip timer inside Book Controls when reading leisurely essays hands-free, or toggle the Reading Focus Ruler (press R) to keep tired eyes anchored on a single line.',
      ],
    },
    {
      header: 'CHAPTER 5',
      heading: 'Bookmarking What Matters',
      paras: [
        'A marked book is a conversation with your future self. Press B at any moment — or click the bookmark icon in the top bar — to drop a marker on the current page. You can even attach a brief note from the Aa Control Drawer.',
        'Open the left Contents drawer to browse visual Page Thumbnails, jump instantly to any page, view embedded chapter outlines, or run Search (Ctrl+F) across every text page inside a PDF.',
        'Every thumbnail renders lazily on demand so even long reference manuals stay responsive and snappy.',
      ],
    },
    {
      header: 'AFTERWORD',
      heading: 'Reading Anywhere',
      paras: [
        'This sample edition is only a warm-up. Click Open PDF on the home page — or drag and drop any PDF book, textbook, novel, manual, or report straight onto the browser window.',
        'Scanned sideways? Use Rotate 90 degrees inside Book Controls. Want to blank out clutter on live websites like Wikipedia or Scribd? Switch to the Extension & Bookmarklet tab and activate 1-Click Book Mode.',
        'May your desk stay quiet, your pages turn smoothly, and your reading remain unhurried.',
      ],
      ending: '— END OF EDITION —',
    },
  ];

  // Build object table (1-indexed PDF object IDs)
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesRootId = addObj(''); // placeholder 2
  const fontRoman = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>');
  const fontBold = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
  const fontItalic = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>');
  const fontSans = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const pageIds = [];
  pagesData.forEach((p, idx) => {
    const ops = [];
    // Soft warm cream page background
    ops.push('0.992 0.980 0.953 rg');
    ops.push(`0 0 ${W} ${H} re f`);

    if (p.cover) {
      // Classic decorative cover border
      ops.push('0.29 0.21 0.14 RG 2 w');
      ops.push(`34 34 ${W - 68} ${H - 68} re S`);
      ops.push('0.71 0.33 0.04 RG 0.8 w');
      ops.push(`42 42 ${W - 84} ${H - 84} re S`);

      // Accent top band
      ops.push('0.71 0.33 0.04 rg');
      ops.push(`${W / 2 - 48} ${H - 138} 96 3 re f`);

      // Small eyebrow
      ops.push('0.45 0.36 0.27 rg');
      ops.push(`BT /F4 10 Tf 162 ${H - 122} Td (BOOKMODE EDITION) Tj ET`);

      // Title
      ops.push('0.14 0.11 0.09 rg');
      ops.push(`BT /F2 30 Tf 68 ${H - 228} Td (The Art of) Tj ET`);
      ops.push(`BT /F2 30 Tf 68 ${H - 266} Td (Calm Reading) Tj ET`);

      // Subtitle
      ops.push('0.35 0.29 0.23 rg');
      ops.push(`BT /F3 14 Tf 68 ${H - 308} Td (${escapePdfText(p.subtitle)}) Tj ET`);

      // Decorative rule
      ops.push('0.71 0.33 0.04 RG 1 w');
      ops.push(`68 ${H - 336} m ${W - 68} ${H - 336} l S`);

      // Cover note wrapped
      const noteLines = wrapText(p.note, 52);
      ops.push('0.32 0.27 0.22 rg');
      let ny = H - 380;
      for (const ln of noteLines) {
        ops.push(`BT /F1 11.5 Tf 68 ${ny} Td (${escapePdfText(ln)}) Tj ET`);
        ny -= 19;
      }

      // Author footer
      ops.push('0.29 0.21 0.14 rg');
      ops.push(`BT /F4 10 Tf 148 92 Td (${escapePdfText(p.author.toUpperCase())}) Tj ET`);
    } else {
      // Running header & hairline rule
      ops.push('0.48 0.41 0.34 rg');
      ops.push(`BT /F4 8.5 Tf 54 ${H - 48} Td (${escapePdfText(p.header)}) Tj ET`);
      ops.push(`BT /F3 9 Tf ${W - 178} ${H - 48} Td (The Art of Calm Reading) Tj ET`);
      ops.push('0.84 0.78 0.69 RG 0.6 w');
      ops.push(`54 ${H - 58} m ${W - 54} ${H - 58} l S`);

      // Chapter heading
      ops.push('0.14 0.11 0.09 rg');
      ops.push(`BT /F2 21 Tf 54 ${H - 102} Td (${escapePdfText(p.heading)}) Tj ET`);

      // Accent short underline
      ops.push('0.71 0.33 0.04 RG 1.8 w');
      ops.push(`54 ${H - 114} m 108 ${H - 114} l S`);

      if (p.isToc) {
        let y = H - 162;
        for (const [label, pg] of p.items) {
          ops.push('0.18 0.15 0.12 rg');
          ops.push(`BT /F1 12.5 Tf 54 ${y} Td (${escapePdfText(label)}) Tj ET`);
          ops.push('0.48 0.41 0.34 rg');
          ops.push(`BT /F4 10.5 Tf ${W - 98} ${y} Td (${escapePdfText(pg)}) Tj ET`);
          ops.push('0.88 0.83 0.76 RG 0.4 w');
          ops.push(`54 ${y - 10} m ${W - 54} ${y - 10} l S`);
          y -= 42;
        }
      } else {
        let y = H - 152;
        ops.push('0.16 0.13 0.11 rg');
        for (const para of p.paras) {
          const lines = wrapText(para, 58);
          for (const ln of lines) {
            ops.push(`BT /F1 12 Tf 54 ${y} Td (${escapePdfText(ln)}) Tj ET`);
            y -= 20;
          }
          y -= 13;
        }
        if (p.ending) {
          ops.push('0.55 0.33 0.14 rg');
          ops.push(`BT /F4 9.5 Tf 172 ${y - 26} Td (${escapePdfText(p.ending)}) Tj ET`);
        }
      }

      // Page footer rule & number
      ops.push('0.84 0.78 0.69 RG 0.5 w');
      ops.push(`54 56 m ${W - 54} 56 l S`);
      ops.push('0.45 0.39 0.32 rg');
      ops.push(`BT /F1 10 Tf ${W / 2 - 4} 38 Td (${idx + 1}) Tj ET`);
    }

    const stream = ops.join('\n');
    const contentId = addObj(`<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesRootId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${fontRoman} 0 R /F2 ${fontBold} 0 R /F3 ${fontItalic} 0 R /F4 ${fontSans} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  // Add real embedded PDF Outline (Table of Contents bookmarks!)
  const outlineItems = [
    ['Cover', 0],
    ['Contents', 1],
    ['Chapter 1 — Clear the Desk', 2],
    ['Chapter 2 — The Rhythm of Pages', 3],
    ['Chapter 3 — Margins, Light & Comfort', 4],
    ['Chapter 4 — Turning Ideas Into Habits', 5],
    ['Chapter 5 — Bookmarking What Matters', 6],
    ['Afterword — Reading Anywhere', 7],
  ];
  const outlineRootId = addObj(''); // placeholder
  const itemIds = [];
  for (let i = 0; i < outlineItems.length; i++) {
    itemIds.push(addObj(''));
  }
  outlineItems.forEach(([title, pIdx], i) => {
    const prev = i > 0 ? `/Prev ${itemIds[i - 1]} 0 R ` : '';
    const next = i < itemIds.length - 1 ? `/Next ${itemIds[i + 1]} 0 R ` : '';
    objects[itemIds[i] - 1] = `<< /Title ${toPdfUtf16Hex(title)} /Parent ${outlineRootId} 0 R ${prev}${next}/Dest [${pageIds[pIdx]} 0 R /Fit] >>`;
  });
  objects[outlineRootId - 1] = `<< /Type /Outlines /First ${itemIds[0]} 0 R /Last ${itemIds[itemIds.length - 1]} 0 R /Count ${itemIds.length} >>`;

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesRootId} 0 R /Outlines ${outlineRootId} 0 R >>`;
  objects[pagesRootId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  // Assemble PDF bytes with accurate xref offsets
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

async function main() {
  fs.mkdirSync(EXT_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  // 1. Generate crisp extension PNG icons
  for (const s of [16, 48, 128]) {
    fs.writeFileSync(path.join(EXT_DIR, `icon${s}.png`), createIconPng(s));
  }

  // 2. Generate real 8-page sample PDF book with embedded bookmarks/outline
  const pdfBuf = buildSamplePdfBuffer();
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sample-book.pdf'), pdfBuf);

  // 3. Copy shared engine into public/ for the live noisy-site demo page
  const engineSrc = path.join(EXT_DIR, 'bookmode-engine.js');
  if (fs.existsSync(engineSrc)) {
    fs.copyFileSync(engineSrc, path.join(PUBLIC_DIR, 'bookmode-engine.js'));
  }

  // 4. Zip the extension folder into public/bookmode-extension.zip
  const zip = new JSZip();
  const extFiles = fs.readdirSync(EXT_DIR);
  for (const file of extFiles) {
    const full = path.join(EXT_DIR, file);
    if (fs.statSync(full).isFile()) {
      zip.file(file, fs.readFileSync(full));
    }
  }
  const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(path.join(PUBLIC_DIR, 'bookmode-extension.zip'), zipBuf);

  console.log(`Generated icons, sample-book.pdf (${pdfBuf.length} bytes), bookmode-engine.js, and bookmode-extension.zip (${zipBuf.length} bytes).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
