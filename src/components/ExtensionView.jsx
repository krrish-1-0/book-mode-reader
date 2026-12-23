import { useMemo, useState } from 'react';
import { BookOpen, Copy, Check, Download, Puzzle, Sparkles, Play } from 'lucide-react';
import { getBookmarkletHref } from '../utils/bookmarkletBuilder.js';

const EXTENSION_PATH = 'C:\\Users\\kapta\\.gemini\\antigravity\\scratch\\book-mode-reader\\extension';

export default function ExtensionView({ onNotify }) {
  const bookmarkletHref = useMemo(() => getBookmarkletHref(), []);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  const copyBookmarklet = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletHref);
      setCopiedCode(true);
      onNotify('Bookmarklet code copied! Paste it as a bookmark URL.');
      setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      onNotify('Could not copy automatically — drag the button to your bookmarks bar.');
    }
  };

  const copyExtPath = async () => {
    try {
      await navigator.clipboard.writeText(EXTENSION_PATH);
      setCopiedPath(true);
      onNotify('Extension folder path copied!');
      setTimeout(() => setCopiedPath(false), 2200);
    } catch {
      onNotify('Copy path manually from the box below.');
    }
  };

  return (
    <main className="home-main" style={{ maxWidth: 900 }}>
      <section className="hero-block" style={{ marginBottom: 34 }}>
        <div className="hero-eyebrow">
          <Sparkles size={13} />
          Works on Scribd, Wikipedia, blogs, docs &amp; ANY site
        </div>
        <h1 className="hero-title" style={{ fontSize: 'clamp(28px, 4.2vw, 42px)' }}>
          1-Click Book Mode on Any Open Website
        </h1>
        <p className="hero-subtitle">
          Open any website in Chrome, Edge, Brave, or Firefox. Click <strong>BookMode</strong> —
          everything else on the page goes blank and just the book expands full screen with easy
          controls, themes, zoom, reading ruler, auto-scroll, and <strong>Pick Area</strong>.
        </p>
        <div className="quick-actions">
          <a href="/demo-noisy-site.html" className="btn-primary">
            <Play size={15} /> Try Live Demo (Cluttered Website → Book Mode)
          </a>
        </div>
      </section>

      {/* Option 1: Chrome / Edge Extension */}
      <section className="ext-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <Puzzle size={22} style={{ color: 'var(--home-accent)' }} />
          <h2 style={{ margin: 0 }}>Option 1: Chrome / Edge / Brave Extension (Recommended)</h2>
        </div>
        <p>
          Already built and ready inside this project folder. Gives you a permanent toolbar button
          and shortcut (<code>Alt+B</code>) that turns ANY website you are viewing into full-screen
          Book Mode.
        </p>

        <div className="code-path-box" style={{ marginBottom: 14 }}>
          <span>{EXTENSION_PATH}</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 12px', fontSize: 12.5, flexShrink: 0 }}
            onClick={copyExtPath}
          >
            {copiedPath ? <Check size={14} /> : <Copy size={14} />}
            {copiedPath ? 'Copied' : 'Copy Path'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <a href="/bookmode-extension.zip" className="btn-primary" download="bookmode-extension.zip">
            <Download size={16} /> Download Extension (.zip)
          </a>
        </div>

        <ol className="step-list">
          <li>
            Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) in your
            browser.
          </li>
          <li>
            Turn ON <strong>Developer mode</strong> (top-right toggle).
          </li>
          <li>
            Click <strong>Load unpacked</strong> and select the folder path copied above (or unzip
            the downloaded file and pick that folder).
          </li>
          <li>
            Open any website (for example Scribd, Wikipedia, or an article), click the{' '}
            <strong>BookMode</strong> icon (or press <code>Alt+B</code>) — everything else goes
            blank and the book fills your screen!
          </li>
        </ol>
      </section>

      {/* Option 2: Instant Bookmarklet */}
      <section className="ext-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <BookOpen size={22} style={{ color: 'var(--home-accent)' }} />
          <h2 style={{ margin: 0 }}>Option 2: Instant Bookmarklet (No Install Needed)</h2>
        </div>
        <p>
          Drag the button below directly onto your browser&rsquo;s Bookmarks Bar. Works in Chrome,
          Edge, Brave, Safari, and Firefox.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <a
            href={bookmarkletHref}
            className="bookmarklet-drag"
            onClick={(e) => {
              e.preventDefault();
              onNotify('Drag this button onto your Bookmarks Bar (Ctrl+Shift+B to show bar).');
            }}
            title="Drag me to your Bookmarks Bar"
          >
            <BookOpen size={17} /> Convert to Book Mode
          </a>

          <button type="button" className="btn-secondary" onClick={copyBookmarklet}>
            {copiedCode ? <Check size={15} /> : <Copy size={15} />}
            {copiedCode ? 'Copied Code!' : 'Copy Bookmarklet Code'}
          </button>
        </div>

        <ol className="step-list">
          <li>
            Press <code>Ctrl+Shift+B</code> to show your Bookmarks Bar if it is hidden.
          </li>
          <li>
            Drag <strong>Convert to Book Mode</strong> onto the bar (or copy the code and paste it
            into a new bookmark&rsquo;s URL field).
          </li>
          <li>
            Visit any website and click the bookmark to toggle Book Mode on/off. If the page has a
            custom viewer, click <strong>Pick Area</strong> and click the book frame — everything
            else goes blank!
          </li>
        </ol>
      </section>

      {/* Honest note */}
      <section className="ext-card" style={{ marginBottom: 0 }}>
        <h2 style={{ fontSize: 18 }}>Important Note on Paywalled / Login Pages</h2>
        <p style={{ marginBottom: 0 }}>
          BookMode only reorganizes and blanks distracting elements on content that is already
          visible in your own browser tab. It does not bypass logins, paywalls, CAPTCHAs, or website
          download restrictions. For books you already own as PDF, EPUB, TXT, or Markdown files,
          upload them on the main page for full offline 2-page spread spreads, Hindi/English font
          control, search, and read-aloud audio.
        </p>
      </section>
    </main>
  );
}
