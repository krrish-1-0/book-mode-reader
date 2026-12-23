(function () {
  'use strict';

  const GLOBAL_KEY = '__BOOKMODE_EXT_INSTANCE__';
  if (window[GLOBAL_KEY] && typeof window[GLOBAL_KEY].toggle === 'function') {
    window[GLOBAL_KEY].toggle();
    return;
  }

  const THEMES = {
    paper: { label: 'Paper', bg: '#dfd4c0', bgOuter: '#c8b99e', glow: 'rgba(255,250,238,0.75)', line: 'rgba(96,74,48,0.16)', page: '#fcf8f0', cover: '#4a3525', ink: '#231f1a', muted: '#6b6257', border: '#ddd2bf', accent: '#b45309', filter: 'sepia(0.1)' },
    sepia: { label: 'Sepia', bg: '#cfb892', bgOuter: '#af9469', glow: 'rgba(250,232,198,0.6)', line: 'rgba(74,49,25,0.2)', page: '#f4e8d1', cover: '#3e2716', ink: '#3a2b1d', muted: '#745e47', border: '#d1be9b', accent: '#9a4710', filter: 'sepia(0.35) brightness(0.96)' },
    daylight: { label: 'Light', bg: '#e3e7ee', bgOuter: '#cfd5df', glow: 'rgba(255,255,255,0.85)', line: 'rgba(24,34,54,0.1)', page: '#ffffff', cover: '#2c3e55', ink: '#18181b', muted: '#646872', border: '#dde1e7', accent: '#2563eb', filter: 'none' },
    slate: { label: 'Slate', bg: '#171c26', bgOuter: '#0d1016', glow: 'rgba(96,165,250,0.14)', line: 'rgba(148,163,184,0.14)', page: '#222732', cover: '#11151d', ink: '#e2e8f0', muted: '#94a3b8', border: '#343c4c', accent: '#60a5fa', filter: 'invert(0.88) hue-rotate(180deg) brightness(0.95)' },
    midnight: { label: 'Dark', bg: '#08090c', bgOuter: '#020305', glow: 'rgba(245,158,11,0.12)', line: 'rgba(245,158,11,0.14)', page: '#111319', cover: '#0a0b0e', ink: '#d8d8dc', muted: '#8a8a93', border: '#242730', accent: '#f59e0b', filter: 'invert(0.92) hue-rotate(180deg) brightness(0.9)' },
  };

  const DOC_SELECTORS = [
    '.document_scroller',
    '.outer_page_container',
    '[data-testid="document-viewer"]',
    '.scribd_viewer',
    'iframe[src*="scribd.com/embeds"]',
    'embed[type="application/pdf"]',
    'object[type="application/pdf"]',
    '#viewerContainer',
  ];

  const ARTICLE_SELECTORS = [
    '#mw-content-text',
    'article',
    '[role="main"]',
    'main',
    '.post-content',
    '.entry-content',
    '.article-content',
    '.article-body',
    '.story-body',
    '#content',
    '.content',
  ];

  let active = false;
  let hostEl = null;
  let shadow = null;
  let styleTag = null;
  let targetEl = null;
  let savedMutations = [];
  let hiddenEls = [];
  let ancestorEls = [];
  let picking = false;
  let pickHoverEl = null;
  let pickBoxEl = null;
  let hudHideTimer = null;
  let autoScrollTimer = null;
  let speaking = false;
  let savedScrollY = 0;

  const state = {
    mode: 'isolate', // isolate | clean
    theme: 'paper',
    width: 76, // %
    zoom: 100, // %
    fontSize: 20, // px
    lineHeight: 1.75,
    fontFamily: 'serif', // serif | sans | hindi
    brightness: 100,
    warmth: 0,
    ruler: false,
    autoScroll: false,
    scrollSpeed: 1.2,
    applyFilterToDoc: false,
    hudVisible: true,
    settingsOpen: false,
    rulerY: Math.round(window.innerHeight * 0.45),
  };

  function isLikelyDocSite() {
    const h = location.hostname.toLowerCase();
    return h.includes('scribd.com') || h.includes('slideshare') || h.includes('issuu') || h.includes('archive.org');
  }

  function detectTarget() {
    for (const sel of DOC_SELECTORS) {
      const el = document.querySelector(sel);
      if (el && isVisibleBig(el, 220, 220)) {
        return { el, suggestedMode: 'isolate' };
      }
    }

    if (isLikelyDocSite()) {
      const bestCanvas = findLargestScrollableOrTall();
      if (bestCanvas) return { el: bestCanvas, suggestedMode: 'isolate' };
    }

    for (const sel of ARTICLE_SELECTORS) {
      const el = document.querySelector(sel);
      if (el && (el.innerText || '').trim().length > 260 && isVisibleBig(el, 250, 150)) {
        return { el, suggestedMode: 'clean' };
      }
    }

    // Score visible blocks by paragraph text length
    let best = null;
    let bestScore = 0;
    const candidates = document.querySelectorAll('div, section, main, article');
    for (const el of candidates) {
      if (el === document.body || el === document.documentElement) continue;
      if (!isVisibleBig(el, 260, 140)) continue;
      const pTextLen = Array.from(el.querySelectorAll(':scope > p, :scope > div > p'))
        .reduce((acc, p) => acc + (p.innerText || '').trim().length, 0);
      const areaPenalty = el.querySelectorAll('nav, header, footer, aside').length * 150;
      const score = pTextLen - areaPenalty;
      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (best) return { el: best, suggestedMode: 'clean' };

    const tall = findLargestScrollableOrTall();
    return { el: tall || document.body, suggestedMode: tall ? 'isolate' : 'clean' };
  }

  function findLargestScrollableOrTall() {
    let best = null;
    let bestScore = 0;
    const all = document.querySelectorAll('div, section, main, iframe, embed, object');
    for (const el of all) {
      if (el === hostEl || (hostEl && hostEl.contains(el))) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 280 || rect.height < 260) continue;
      const area = Math.min(rect.width, window.innerWidth) * Math.min(rect.height, 4000);
      const score = area * (el.scrollHeight > el.clientHeight + 200 ? 1.5 : 1);
      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  function isVisibleBig(el, minW, minH) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width >= minW && rect.height >= minH;
  }

  function injectPageStyles() {
    if (styleTag) styleTag.remove();
    styleTag = document.createElement('style');
    styleTag.id = 'bm-ext-page-styles';
    styleTag.textContent = `
      html.bm-ext-active, body.bm-ext-active {
        margin: 0 !important;
        padding: 0 !important;
        background:
          radial-gradient(ellipse 75% 70% at 50% 48%, var(--bm-page-glow, rgba(255,250,238,0.75)) 0%, transparent 72%),
          radial-gradient(circle at 50% 50%, var(--bm-page-bg, #dfd4c0) 35%, var(--bm-page-outer, #c8b99e) 100%) !important;
        background-attachment: fixed !important;
        overflow-x: hidden !important;
      }
      .bm-ext-blanked {
        display: none !important;
        visibility: hidden !important;
      }
      .bm-ext-ancestor {
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        box-shadow: none !important;
        background: transparent !important;
        max-width: none !important;
        width: 100% !important;
        min-height: 0 !important;
        transform: none !important;
        position: static !important;
        float: none !important;
        grid-template-columns: 1fr !important;
        overflow: visible !important;
      }
      .bm-ext-target {
        margin: 0 auto !important;
        max-width: none !important;
        float: none !important;
        position: relative !important;
        z-index: 10 !important;
        display: block !important;
        visibility: visible !important;
        opacity: 1 !important;
        box-sizing: border-box !important;
        box-shadow: 0 18px 60px rgba(0,0,0,0.22) !important;
        transition: width 0.2s ease, filter 0.2s ease !important;
      }
      body.bm-ext-clean-mode > *:not(#bm-ext-host):not(#bm-ext-page-styles) {
        display: none !important;
      }
      #bm-ext-pick-box {
        position: fixed;
        pointer-events: none;
        z-index: 2147483645;
        border: 2.5px solid #f59e0b;
        background: rgba(245, 158, 11, 0.14);
        border-radius: 6px;
        transition: all 0.06s linear;
        box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.25);
      }
    `;
    document.head.appendChild(styleTag);
  }

  function clearIsolation() {
    hiddenEls.forEach((el) => el.classList.remove('bm-ext-blanked'));
    hiddenEls = [];
    ancestorEls.forEach((el) => el.classList.remove('bm-ext-ancestor'));
    ancestorEls = [];
    savedMutations.forEach(({ el, style }) => {
      if (style === null) el.removeAttribute('style');
      else el.setAttribute('style', style);
    });
    savedMutations = [];
    if (targetEl) targetEl.classList.remove('bm-ext-target');
    document.body.classList.remove('bm-ext-clean-mode');
  }

  function saveInlineStyle(el) {
    if (!savedMutations.some((m) => m.el === el)) {
      savedMutations.push({ el, style: el.getAttribute('style') });
    }
  }

  function applyIsolation() {
    clearIsolation();
    const theme = THEMES[state.theme];
    document.documentElement.style.setProperty('--bm-page-bg', theme.bg);
    document.documentElement.style.setProperty('--bm-page-outer', theme.bgOuter);
    document.documentElement.style.setProperty('--bm-page-glow', theme.glow);
    document.documentElement.classList.add('bm-ext-active');
    document.body.classList.add('bm-ext-active');

    if (state.mode === 'clean') {
      document.body.classList.add('bm-ext-clean-mode');
      return;
    }

    if (!targetEl || targetEl === document.body) {
      targetEl = document.body;
      return;
    }

    // Blank every sibling branch along ancestor chain up to <body>
    let node = targetEl;
    while (node && node !== document.body && node.parentElement) {
      const parent = node.parentElement;
      for (const sibling of parent.children) {
        if (sibling === node) continue;
        if (sibling === hostEl || sibling === styleTag || sibling === pickBoxEl) continue;
        const tag = sibling.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') continue;
        sibling.classList.add('bm-ext-blanked');
        hiddenEls.push(sibling);
      }
      if (parent !== document.body) {
        parent.classList.add('bm-ext-ancestor');
        ancestorEls.push(parent);
      }
      node = parent;
    }

    saveInlineStyle(targetEl);
    targetEl.classList.add('bm-ext-target');
    updateTargetVisuals();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function updateTargetVisuals() {
    const theme = THEMES[state.theme];
    document.documentElement.style.setProperty('--bm-page-bg', theme.bg);
    document.documentElement.style.setProperty('--bm-page-outer', theme.bgOuter);
    document.documentElement.style.setProperty('--bm-page-glow', theme.glow);
    if (!targetEl || state.mode !== 'isolate' || targetEl === document.body) return;

    const isEmbeddedFrame = ['IFRAME', 'EMBED', 'OBJECT'].includes(targetEl.tagName);
    targetEl.style.setProperty('width', `${state.width}vw`, 'important');
    if (isEmbeddedFrame) {
      targetEl.style.setProperty('height', '100vh', 'important');
      targetEl.style.setProperty('min-height', '100vh', 'important');
      targetEl.style.setProperty('padding-top', '0', 'important');
      targetEl.style.setProperty('padding-bottom', '0', 'important');
    } else {
      if (state.zoom !== 100) {
        targetEl.style.setProperty('zoom', `${state.zoom}%`, 'important');
      } else {
        targetEl.style.removeProperty('zoom');
      }
      targetEl.style.setProperty('padding-top', '76px', 'important');
      targetEl.style.setProperty('padding-bottom', '84px', 'important');
      targetEl.style.setProperty('margin-top', '20px', 'important');
      targetEl.style.setProperty('margin-bottom', '24px', 'important');
      targetEl.style.setProperty('border-radius', '14px', 'important');
    }

    const filters = [];
    if (state.applyFilterToDoc && theme.filter !== 'none') {
      filters.push(theme.filter);
    }
    if (state.brightness !== 100) {
      filters.push(`brightness(${state.brightness / 100})`);
    }
    targetEl.style.setProperty('filter', filters.length ? filters.join(' ') : 'none', 'important');
  }

  function extractCleanHtml(el) {
    const source = el || document.body;
    const clone = source.cloneNode(true);
    const junk = clone.querySelectorAll(
      'script, style, noscript, iframe, nav, aside, footer, form, button, svg[class*="icon"], [aria-hidden="true"], .ad, .ads, .advertisement, .cookie, .popup, .newsletter, .share, .comments, #bm-ext-host'
    );
    junk.forEach((n) => n.remove());
    // Strip inline event handlers
    clone.querySelectorAll('*').forEach((n) => {
      for (const attr of Array.from(n.attributes)) {
        if (attr.name.toLowerCase().startsWith('on')) n.removeAttribute(attr.name);
      }
      if (n.tagName === 'IMG') {
        n.style.maxWidth = '100%';
        n.style.height = 'auto';
        n.style.borderRadius = '8px';
        n.style.display = 'block';
        n.style.margin = '1em auto';
      }
    });
    const title = document.title || 'BookMode Reader';
    const hasHeading = !!clone.querySelector('h1');
    return `${hasHeading ? '' : `<h1>${escapeHtml(title)}</h1>`}${clone.innerHTML}`;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function buildHost() {
    if (hostEl) hostEl.remove();
    hostEl = document.createElement('div');
    hostEl.id = 'bm-ext-host';
    shadow = hostEl.attachShadow({ mode: 'open' });
    document.body.appendChild(hostEl);
    renderShadow();
  }

  function getFontCss() {
    if (state.fontFamily === 'sans') return "'Inter', 'Noto Sans Devanagari', system-ui, sans-serif";
    if (state.fontFamily === 'hindi') return "'Noto Serif Devanagari', 'Noto Sans Devanagari', Georgia, serif";
    return "Georgia, 'Noto Serif Devanagari', 'Lora', serif";
  }

  function renderShadow() {
    if (!shadow) return;
    const t = THEMES[state.theme];
    const cleanHtml = state.mode === 'clean' ? extractCleanHtml(targetEl) : '';
    const brightnessFilter = state.mode === 'clean' ? `brightness(${state.brightness / 100})` : 'none';

    shadow.innerHTML = `
      <style>
        * { box-sizing: border-box; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
        .warmth {
          position: fixed; inset: 0; pointer-events: none; z-index: 2147483644;
          background: rgb(255, 166, 77); mix-blend-mode: multiply;
          opacity: ${(state.warmth / 100) * 0.6};
        }
        .ruler {
          position: fixed; left: 0; right: 0; height: 42px; top: ${state.rulerY}px;
          transform: translateY(-50%); pointer-events: none; z-index: 2147483643;
          background: rgba(245, 158, 11, 0.16);
          border-top: 1px solid rgba(180, 83, 9, 0.4);
          border-bottom: 1px solid rgba(180, 83, 9, 0.4);
          display: ${state.ruler ? 'block' : 'none'};
        }
        .clean-backdrop {
          position: fixed; inset: 0; z-index: 2147483640; overflow-y: auto;
          background:
            radial-gradient(ellipse 75% 70% at 50% 48%, ${t.glow} 0%, transparent 72%),
            radial-gradient(circle at 50% 50%, ${t.bg} 35%, ${t.bgOuter} 100%);
          color: ${t.ink};
          padding: 74px 86px 92px;
          filter: ${brightnessFilter};
        }
        .outer-frame {
          position: fixed; inset: 14px; border: 1px solid ${t.line};
          border-radius: 18px; pointer-events: none; z-index: 2147483642;
        }
        .corner {
          position: fixed; width: 40px; height: 40px; pointer-events: none;
          z-index: 2147483642; border: 0 solid ${t.line};
        }
        .corner.tl { top: 22px; left: 22px; border-top-width: 2px; border-left-width: 2px; border-top-left-radius: 8px; }
        .corner.tr { top: 22px; right: 22px; border-top-width: 2px; border-right-width: 2px; border-top-right-radius: 8px; }
        .corner.bl { bottom: 22px; left: 22px; border-bottom-width: 2px; border-left-width: 2px; border-bottom-left-radius: 8px; }
        .corner.br { bottom: 22px; right: 22px; border-bottom-width: 2px; border-right-width: 2px; border-bottom-right-radius: 8px; }
        .side-arrow {
          position: fixed; top: 50%; transform: translateY(-50%);
          z-index: 2147483646; width: 52px; height: 72px;
          border-radius: 18px; border: 1px solid ${t.border};
          background: ${t.page}; color: ${t.ink};
          box-shadow: 0 10px 28px rgba(0,0,0,0.2);
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
          cursor: pointer; font-size: 22px; font-weight: 700; opacity: 0.85;
          transition: transform 0.18s ease, opacity 0.18s ease, color 0.18s ease;
        }
        .side-arrow span { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; opacity: 0.72; }
        .side-arrow:hover { opacity: 1; color: ${t.accent}; transform: translateY(-50%) scale(1.07); }
        .side-arrow.left { left: 22px; }
        .side-arrow.right { right: 22px; opacity: ${state.settingsOpen ? '0' : '0.85'}; pointer-events: ${state.settingsOpen ? 'none' : 'auto'}; }
        .clean-sheet {
          max-width: min(${Math.round(560 + (state.width / 100) * 480)}px, 95vw);
          margin: 0 auto; background: ${t.page}; color: ${t.ink};
          border: 1px solid ${t.border}; border-radius: 12px;
          padding: 46px clamp(24px, 5vw, 68px);
          box-shadow: 0 0 0 10px ${t.cover}, 0 30px 75px rgba(0,0,0,0.28);
          font-family: ${getFontCss()};
          font-size: ${state.fontSize}px;
          line-height: ${state.lineHeight};
        }
        .clean-sheet * { font-family: inherit; }
        .clean-sheet h1, .clean-sheet h2, .clean-sheet h3 { line-height: 1.28; margin: 0.7em 0 0.45em; }
        .clean-sheet p { margin: 0 0 1em; }
        .clean-sheet a { color: ${t.accent}; }
        .clean-sheet blockquote { border-left: 3px solid ${t.accent}; padding-left: 1em; margin: 1em 0; color: ${t.muted}; font-style: italic; }
        .toolbar {
          position: fixed; top: 12px; left: 50%; transform: translateX(-50%) ${state.hudVisible ? 'translateY(0)' : 'translateY(-140%)'};
          z-index: 2147483646;
          background: ${t.page}; color: ${t.ink}; border: 1px solid ${t.border};
          border-radius: 999px; padding: 6px 10px;
          display: flex; align-items: center; gap: 5px; flex-wrap: nowrap;
          box-shadow: 0 12px 36px rgba(0,0,0,0.22);
          transition: transform 0.24s ease, opacity 0.24s ease;
          opacity: ${state.hudVisible ? '1' : '0'};
          max-width: calc(100vw - 24px); overflow-x: auto;
        }
        .btn {
          border: 1px solid transparent; background: transparent; color: ${t.ink};
          padding: 7px 11px; border-radius: 999px; font-size: 12.5px; font-weight: 600;
          cursor: pointer; white-space: nowrap; transition: background 0.14s, color 0.14s;
        }
        .btn:hover { background: rgba(180,83,9,0.12); color: ${t.accent}; }
        .btn.active { background: ${t.accent}; color: #fff; }
        .btn.exit { color: #dc2626; }
        .btn.exit:hover { background: rgba(220,38,38,0.12); color: #dc2626; }
        .sep { width: 1px; height: 20px; background: ${t.border}; flex-shrink: 0; }
        .panel {
          position: fixed; top: 66px; right: 16px; width: min(310px, calc(100vw - 32px));
          max-height: calc(100vh - 96px); overflow-y: auto;
          z-index: 2147483647; background: ${t.page}; color: ${t.ink};
          border: 1px solid ${t.border}; border-radius: 16px; padding: 16px;
          box-shadow: 0 18px 50px rgba(0,0,0,0.26);
          display: ${state.settingsOpen ? 'flex' : 'none'}; flex-direction: column; gap: 13px;
          font-size: 12.5px;
        }
        .row { display: flex; flex-direction: column; gap: 5px; }
        .row-head { display: flex; justify-content: space-between; font-weight: 600; color: ${t.muted}; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
        .theme-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
        .swatch {
          border: 2px solid ${t.border}; border-radius: 9px; padding: 6px 2px;
          font-size: 10.5px; font-weight: 600; cursor: pointer; text-align: center;
        }
        .swatch.active { border-color: ${t.accent}; }
        input[type="range"] { width: 100%; accent-color: ${t.accent}; }
        .fab-reveal {
          position: fixed; top: 10px; right: 14px; z-index: 2147483645;
          background: ${t.page}; color: ${t.ink}; border: 1px solid ${t.border};
          border-radius: 999px; padding: 5px 12px; font-size: 11.5px; font-weight: 600;
          cursor: pointer; opacity: ${state.hudVisible ? '0' : '0.72'};
          pointer-events: ${state.hudVisible ? 'none' : 'auto'};
          box-shadow: 0 6px 20px rgba(0,0,0,0.18);
        }
        .fab-reveal:hover { opacity: 1; }
        .edge-nav {
          position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
          z-index: 2147483646; display: flex; gap: 6px;
          background: ${t.page}; border: 1px solid ${t.border}; border-radius: 999px;
          padding: 4px 8px; box-shadow: 0 10px 28px rgba(0,0,0,0.2);
          opacity: ${state.hudVisible ? '1' : '0'}; pointer-events: ${state.hudVisible ? 'auto' : 'none'};
          transition: opacity 0.2s ease;
        }
      </style>

      ${state.mode === 'clean' ? `<div class="clean-backdrop" id="bm-clean-scroll"><div class="clean-sheet">${cleanHtml}</div></div>` : ''}
      <div class="outer-frame"></div>
      <div class="corner tl"></div>
      <div class="corner tr"></div>
      <div class="corner bl"></div>
      <div class="corner br"></div>
      <button class="side-arrow left" id="bm-side-prev" title="Previous screen (←)">‹<span>Prev</span></button>
      <button class="side-arrow right" id="bm-side-next" title="Next screen (→ / Space)">›<span>Next</span></button>
      <div class="ruler" id="bm-ruler"></div>
      <div class="warmth"></div>

      <button class="fab-reveal" id="bm-show-hud">Book Controls</button>

      <div class="toolbar" id="bm-toolbar">
        <button class="btn ${state.mode === 'isolate' ? 'active' : ''}" id="bm-mode-isolate" title="Keep exact book layout and blank everything else">Original Book</button>
        <button class="btn ${state.mode === 'clean' ? 'active' : ''}" id="bm-mode-clean" title="Re-typeset text into clean serif pages">Clean Text</button>
        <div class="sep"></div>
        <button class="btn ${picking ? 'active' : ''}" id="bm-pick" title="Click any book container on the website to isolate it">Pick Area</button>
        <button class="btn ${state.ruler ? 'active' : ''}" id="bm-ruler-btn" title="Toggle reading focus ruler">Ruler</button>
        <button class="btn ${state.autoScroll ? 'active' : ''}" id="bm-autoscroll" title="Toggle auto-scroll">${state.autoScroll ? 'Pause' : 'Auto'}</button>
        <button class="btn ${speaking ? 'active' : ''}" id="bm-tts" title="Read aloud">${speaking ? 'Stop Audio' : 'Listen'}</button>
        <div class="sep"></div>
        <button class="btn ${state.settingsOpen ? 'active' : ''}" id="bm-settings-btn" title="Book Controls & Theme">Aa</button>
        <button class="btn" id="bm-full" title="Toggle Fullscreen (F)">Full</button>
        <button class="btn exit" id="bm-exit" title="Restore original website (Esc)">Exit</button>
      </div>

      <div class="panel" id="bm-panel">
        <div class="row">
          <div class="row-head"><span>Theme</span></div>
          <div class="theme-row">
            ${Object.entries(THEMES).map(([key, th]) => `
              <button class="swatch ${state.theme === key ? 'active' : ''}" data-theme="${key}" style="background:${th.page};color:${th.ink};">${th.label}</button>
            `).join('')}
          </div>
        </div>
        ${state.mode === 'isolate' ? `
          <div class="row">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500;">
              <input type="checkbox" id="bm-doc-filter" ${state.applyFilterToDoc ? 'checked' : ''} />
              Apply theme color filter to book pages
            </label>
          </div>
          <div class="row">
            <div class="row-head"><span>Book Zoom</span><span>${state.zoom}%</span></div>
            <input type="range" id="bm-zoom" min="70" max="160" step="5" value="${state.zoom}" />
          </div>
        ` : `
          <div class="row">
            <div class="row-head"><span>Font Size</span><span>${state.fontSize}px</span></div>
            <input type="range" id="bm-fontsize" min="14" max="34" step="1" value="${state.fontSize}" />
          </div>
          <div class="row">
            <div class="row-head"><span>Line Spacing</span><span>${state.lineHeight}</span></div>
            <input type="range" id="bm-lineheight" min="1.3" max="2.3" step="0.05" value="${state.lineHeight}" />
          </div>
          <div class="row">
            <div class="row-head"><span>Font Style</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;">
              <button class="swatch ${state.fontFamily === 'serif' ? 'active' : ''}" data-font="serif">Serif</button>
              <button class="swatch ${state.fontFamily === 'sans' ? 'active' : ''}" data-font="sans">Sans</button>
              <button class="swatch ${state.fontFamily === 'hindi' ? 'active' : ''}" data-font="hindi">हिंदी</button>
            </div>
          </div>
        `}
        <div class="row">
          <div class="row-head"><span>Page Width</span><span>${state.width}%</span></div>
          <input type="range" id="bm-width" min="48" max="100" step="2" value="${state.width}" />
        </div>
        <div class="row">
          <div class="row-head"><span>Brightness</span><span>${state.brightness}%</span></div>
          <input type="range" id="bm-brightness" min="45" max="120" step="5" value="${state.brightness}" />
        </div>
        <div class="row">
          <div class="row-head"><span>Night Warmth</span><span>${state.warmth}%</span></div>
          <input type="range" id="bm-warmth" min="0" max="60" step="5" value="${state.warmth}" />
        </div>
        <div class="row">
          <div class="row-head"><span>Auto-Scroll Speed</span><span>${state.scrollSpeed.toFixed(1)}x</span></div>
          <input type="range" id="bm-speed" min="0.4" max="5" step="0.2" value="${state.scrollSpeed}" />
        </div>
      </div>

      <div class="edge-nav">
        <button class="btn" id="bm-prev-page" title="Scroll Up one screen">← Prev</button>
        <button class="btn" id="bm-top" title="Jump to Top">Top</button>
        <button class="btn" id="bm-next-page" title="Scroll Down one screen">Next →</button>
      </div>
    `;

    bindShadowEvents();
  }

  function getScrollContainer() {
    if (state.mode === 'clean') {
      return shadow?.getElementById('bm-clean-scroll') || window;
    }
    if (targetEl && targetEl.scrollHeight > targetEl.clientHeight + 80) {
      const ov = getComputedStyle(targetEl).overflowY;
      if (ov === 'auto' || ov === 'scroll') return targetEl;
    }
    return window;
  }

  function stepScroll(dir) {
    const sc = getScrollContainer();
    const amount = Math.round(window.innerHeight * 0.85) * dir;
    if (sc === window) window.scrollBy({ top: amount, behavior: 'smooth' });
    else sc.scrollBy({ top: amount, behavior: 'smooth' });
  }

  function stopAutoScroll() {
    if (autoScrollTimer) {
      cancelAnimationFrame(autoScrollTimer);
      autoScrollTimer = null;
    }
  }

  function tickAutoScroll() {
    if (!state.autoScroll || !active) return;
    const sc = getScrollContainer();
    if (sc === window) window.scrollBy(0, state.scrollSpeed);
    else sc.scrollTop += state.scrollSpeed;
    autoScrollTimer = requestAnimationFrame(tickAutoScroll);
  }

  function stopSpeech() {
    speaking = false;
    try {
      window.speechSynthesis?.cancel();
    } catch {}
  }

  function toggleSpeech() {
    if (!('speechSynthesis' in window)) return;
    if (speaking) {
      stopSpeech();
      renderShadow();
      return;
    }
    const text = (targetEl?.innerText || document.body.innerText || '').trim().slice(0, 12000);
    if (!text) return;
    const utt = new SpeechSynthesisUtterance(text);
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    utt.lang = hasDevanagari ? 'hi-IN' : 'en-US';
    utt.rate = 0.98;
    utt.onend = () => {
      speaking = false;
      renderShadow();
    };
    utt.onerror = () => {
      speaking = false;
      renderShadow();
    };
    speaking = true;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utt);
    renderShadow();
  }

  function bindShadowEvents() {
    const $ = (id) => shadow.getElementById(id);

    $('bm-show-hud')?.addEventListener('click', () => {
      state.hudVisible = true;
      renderShadow();
      scheduleHudHide();
    });
    $('bm-mode-isolate')?.addEventListener('click', () => {
      state.mode = 'isolate';
      applyIsolation();
      renderShadow();
    });
    $('bm-mode-clean')?.addEventListener('click', () => {
      state.mode = 'clean';
      applyIsolation();
      renderShadow();
    });
    $('bm-pick')?.addEventListener('click', () => togglePicking());
    $('bm-ruler-btn')?.addEventListener('click', () => {
      state.ruler = !state.ruler;
      renderShadow();
    });
    $('bm-autoscroll')?.addEventListener('click', () => {
      state.autoScroll = !state.autoScroll;
      stopAutoScroll();
      if (state.autoScroll) tickAutoScroll();
      renderShadow();
    });
    $('bm-tts')?.addEventListener('click', toggleSpeech);
    $('bm-settings-btn')?.addEventListener('click', () => {
      state.settingsOpen = !state.settingsOpen;
      renderShadow();
    });
    $('bm-full')?.addEventListener('click', toggleFullscreen);
    $('bm-exit')?.addEventListener('click', deactivate);
    $('bm-side-prev')?.addEventListener('click', () => stepScroll(-1));
    $('bm-side-next')?.addEventListener('click', () => stepScroll(1));
    $('bm-prev-page')?.addEventListener('click', () => stepScroll(-1));
    $('bm-next-page')?.addEventListener('click', () => stepScroll(1));
    $('bm-top')?.addEventListener('click', () => {
      const sc = getScrollContainer();
      if (sc === window) window.scrollTo({ top: 0, behavior: 'smooth' });
      else sc.scrollTo({ top: 0, behavior: 'smooth' });
    });

    shadow.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.theme = btn.dataset.theme;
        updateTargetVisuals();
        renderShadow();
      });
    });
    shadow.querySelectorAll('[data-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.fontFamily = btn.dataset.font;
        renderShadow();
      });
    });
    $('bm-doc-filter')?.addEventListener('change', (e) => {
      state.applyFilterToDoc = e.target.checked;
      updateTargetVisuals();
    });
    $('bm-zoom')?.addEventListener('input', (e) => {
      state.zoom = Number(e.target.value);
      updateTargetVisuals();
      e.target.previousElementSibling.lastElementChild.textContent = `${state.zoom}%`;
    });
    $('bm-width')?.addEventListener('input', (e) => {
      state.width = Number(e.target.value);
      if (state.mode === 'isolate') {
        updateTargetVisuals();
      } else {
        const sheet = shadow.querySelector('.clean-sheet');
        if (sheet) sheet.style.maxWidth = `min(${Math.round(560 + (state.width / 100) * 480)}px, 95vw)`;
      }
      const lbl = e.target.previousElementSibling?.lastElementChild;
      if (lbl) lbl.textContent = `${state.width}%`;
    });
    $('bm-fontsize')?.addEventListener('input', (e) => {
      state.fontSize = Number(e.target.value);
      const sheet = shadow.querySelector('.clean-sheet');
      if (sheet) sheet.style.fontSize = `${state.fontSize}px`;
      e.target.previousElementSibling.lastElementChild.textContent = `${state.fontSize}px`;
    });
    $('bm-lineheight')?.addEventListener('input', (e) => {
      state.lineHeight = Number(e.target.value);
      const sheet = shadow.querySelector('.clean-sheet');
      if (sheet) sheet.style.lineHeight = String(state.lineHeight);
      e.target.previousElementSibling.lastElementChild.textContent = String(state.lineHeight);
    });
    $('bm-brightness')?.addEventListener('input', (e) => {
      state.brightness = Number(e.target.value);
      if (state.mode === 'isolate') updateTargetVisuals();
      else {
        const bd = shadow.querySelector('.clean-backdrop');
        if (bd) bd.style.filter = `brightness(${state.brightness / 100})`;
      }
      e.target.previousElementSibling.lastElementChild.textContent = `${state.brightness}%`;
    });
    $('bm-warmth')?.addEventListener('input', (e) => {
      state.warmth = Number(e.target.value);
      const w = shadow.querySelector('.warmth');
      if (w) w.style.opacity = String((state.warmth / 100) * 0.6);
      e.target.previousElementSibling.lastElementChild.textContent = `${state.warmth}%`;
    });
    $('bm-speed')?.addEventListener('input', (e) => {
      state.scrollSpeed = Number(e.target.value);
      e.target.previousElementSibling.lastElementChild.textContent = `${state.scrollSpeed.toFixed(1)}x`;
    });
  }

  function scheduleHudHide() {
    clearTimeout(hudHideTimer);
    if (state.settingsOpen || picking) return;
    hudHideTimer = setTimeout(() => {
      if (!active || state.settingsOpen || picking) return;
      state.hudVisible = false;
      const tb = shadow?.getElementById('bm-toolbar');
      const en = shadow?.querySelector('.edge-nav');
      const fab = shadow?.getElementById('bm-show-hud');
      if (tb) {
        tb.style.transform = 'translateX(-50%) translateY(-140%)';
        tb.style.opacity = '0';
      }
      if (en) {
        en.style.opacity = '0';
        en.style.pointerEvents = 'none';
      }
      if (fab) {
        fab.style.opacity = '0.72';
        fab.style.pointerEvents = 'auto';
      }
    }, 3400);
  }

  function showHudTemporarily() {
    if (!state.hudVisible) {
      state.hudVisible = true;
      const tb = shadow?.getElementById('bm-toolbar');
      const en = shadow?.querySelector('.edge-nav');
      const fab = shadow?.getElementById('bm-show-hud');
      if (tb) {
        tb.style.transform = 'translateX(-50%) translateY(0)';
        tb.style.opacity = '1';
      }
      if (en) {
        en.style.opacity = '1';
        en.style.pointerEvents = 'auto';
      }
      if (fab) {
        fab.style.opacity = '0';
        fab.style.pointerEvents = 'none';
      }
    }
    scheduleHudHide();
  }

  function onMouseMove(e) {
    if (!active) return;
    if (state.ruler && shadow) {
      state.rulerY = e.clientY;
      const r = shadow.getElementById('bm-ruler');
      if (r) r.style.top = `${e.clientY}px`;
    }
    if (e.clientY < 72 || e.clientY > window.innerHeight - 68) {
      showHudTemporarily();
    }
    if (picking) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el !== hostEl && el !== pickBoxEl && !hostEl?.contains(el)) {
        pickHoverEl = el;
        const rect = el.getBoundingClientRect();
        if (!pickBoxEl) {
          pickBoxEl = document.createElement('div');
          pickBoxEl.id = 'bm-ext-pick-box';
          document.body.appendChild(pickBoxEl);
        }
        pickBoxEl.style.left = `${rect.left}px`;
        pickBoxEl.style.top = `${rect.top}px`;
        pickBoxEl.style.width = `${rect.width}px`;
        pickBoxEl.style.height = `${rect.height}px`;
      }
    }
  }

  function onPickClick(e) {
    if (!picking) return;
    if (e.target === hostEl || hostEl?.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (pickHoverEl && pickHoverEl !== document.documentElement) {
      targetEl = pickHoverEl;
      state.mode = 'isolate';
    }
    stopPicking();
    applyIsolation();
    renderShadow();
  }

  function togglePicking() {
    if (picking) {
      stopPicking();
      renderShadow();
      return;
    }
    clearIsolation();
    picking = true;
    state.settingsOpen = false;
    state.hudVisible = true;
    document.addEventListener('click', onPickClick, true);
    renderShadow();
  }

  function stopPicking() {
    picking = false;
    pickHoverEl = null;
    document.removeEventListener('click', onPickClick, true);
    if (pickBoxEl) {
      pickBoxEl.remove();
      pickBoxEl = null;
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function onKeyDown(e) {
    if (!active) return;
    if (e.key === 'Escape') {
      if (picking) {
        stopPicking();
        applyIsolation();
        renderShadow();
      } else if (state.settingsOpen) {
        state.settingsOpen = false;
        renderShadow();
      } else {
        deactivate();
      }
      return;
    }
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    if (e.key === 'r' || e.key === 'R') {
      state.ruler = !state.ruler;
      renderShadow();
    }
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      stepScroll(1);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepScroll(-1);
    }
  }

  function activate() {
    if (active) return;
    active = true;
    savedScrollY = window.scrollY;
    const detected = detectTarget();
    targetEl = detected.el;
    state.mode = detected.suggestedMode;
    injectPageStyles();
    applyIsolation();
    buildHost();
    document.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('keydown', onKeyDown, true);
    scheduleHudHide();
  }

  function deactivate() {
    if (!active) return;
    active = false;
    clearTimeout(hudHideTimer);
    stopAutoScroll();
    stopSpeech();
    stopPicking();
    clearIsolation();
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('keydown', onKeyDown, true);
    document.documentElement.classList.remove('bm-ext-active');
    document.body.classList.remove('bm-ext-active');
    document.documentElement.style.removeProperty('--bm-page-bg');
    document.documentElement.style.removeProperty('--bm-page-outer');
    document.documentElement.style.removeProperty('--bm-page-glow');
    if (hostEl) {
      hostEl.remove();
      hostEl = null;
      shadow = null;
    }
    if (styleTag) {
      styleTag.remove();
      styleTag = null;
    }
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    window.scrollTo({ top: savedScrollY, behavior: 'auto' });
  }

  window[GLOBAL_KEY] = {
    activate,
    deactivate,
    toggle() {
      if (active) deactivate();
      else activate();
    },
    isActive() {
      return active;
    },
  };

  activate();
})();
