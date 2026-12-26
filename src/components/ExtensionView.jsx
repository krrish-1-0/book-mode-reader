import { useMemo, useState } from 'react';
import { BookOpen, Copy, Check, Download, Play } from 'lucide-react';
import { getBookmarkletHref } from '../utils/bookmarkletBuilder.js';

const EXTENSION_PATH = 'C:\\Users\\kapta\\GitHub\\book-mode-reader\\extension';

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
    <main className="home-main ext-main">
      <section className="hero-block ext-hero">
        <div className="hero-eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          Scribd, Wikipedia, essays &amp; any open tab
        </div>
        <h1 className="hero-title ext-hero-title">
          One-click Book Mode on any live website.
        </h1>
        <p className="hero-subtitle">
          Open any page in Chrome, Edge, Brave, or Firefox. Click <strong>BookMode</strong> —
          everything else fades away so only the book fills your screen with themes, zoom, reading
          ruler, auto-scroll, and <strong>Pick Area</strong>.
        </p>
        <div className="quick-actions">
          <a href="/demo-noisy-site.html" className="btn-primary">
            <Play size={14} strokeWidth={2} /> Try Live Demo
          </a>
        </div>
      </section>

      {/* Option 1: Chrome / Edge Extension */}
      <section className="ext-card">
        <div className="ext-card-head">
          <span className="how-step">01</span>
          <h2>Chrome, Edge &amp; Brave Extension</h2>
        </div>
        <p>
          Bundled inside this repository with a toolbar button and shortcut (<code>Alt+B</code>)
          that turns any active tab into full-screen Book Mode.
        </p>

        <div className="code-path-box">
          <span>{EXTENSION_PATH}</span>
          <button
            type="button"
            className="btn-secondary btn-compact"
            onClick={copyExtPath}
          >
            {copiedPath ? <Check size={13} /> : <Copy size={13} />}
            {copiedPath ? 'Copied' : 'Copy Path'}
          </button>
        </div>

        <div className="ext-actions-row">
          <a href="/bookmode-extension.zip" className="btn-primary" download="bookmode-extension.zip">
            <Download size={15} strokeWidth={2} /> Download Extension (.zip)
          </a>
        </div>

        <ol className="step-list">
          <li>
            Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) in your
            browser.
          </li>
          <li>
            Enable <strong>Developer mode</strong> in the top-right corner.
          </li>
          <li>
            Click <strong>Load unpacked</strong> and choose the folder path above (or unzip the
            downloaded archive and select that folder).
          </li>
          <li>
            Open any website (Scribd, Wikipedia, or a long article), click the{' '}
            <strong>BookMode</strong> icon (or press <code>Alt+B</code>) to clear the page.
          </li>
        </ol>
      </section>

      {/* Option 2: Instant Bookmarklet */}
      <section className="ext-card">
        <div className="ext-card-head">
          <span className="how-step">02</span>
          <h2>Instant Bookmarklet (No Install)</h2>
        </div>
        <p>
          Drag the button below onto your Bookmarks Bar. Works across Chrome, Edge, Brave, Safari,
          and Firefox.
        </p>

        <div className="ext-actions-row">
          <a
            href={bookmarkletHref}
            className="bookmarklet-drag"
            onClick={(e) => {
              e.preventDefault();
              onNotify('Drag this button onto your Bookmarks Bar (Ctrl+Shift+B to show bar).');
            }}
            title="Drag me to your Bookmarks Bar"
          >
            <BookOpen size={15} strokeWidth={2} /> Convert to Book Mode
          </a>

          <button type="button" className="btn-secondary" onClick={copyBookmarklet}>
            {copiedCode ? <Check size={14} /> : <Copy size={14} />}
            {copiedCode ? 'Copied Code' : 'Copy Code'}
          </button>
        </div>

        <ol className="step-list">
          <li>
            Press <code>Ctrl+Shift+B</code> to reveal your Bookmarks Bar if hidden.
          </li>
          <li>
            Drag <strong>Convert to Book Mode</strong> onto the bar (or copy and paste the code
            into a new bookmark&rsquo;s URL field).
          </li>
          <li>
            Click the bookmark on any page to toggle Book Mode. For custom viewers, choose{' '}
            <strong>Pick Area</strong> and click the book container.
          </li>
        </ol>
      </section>

      {/* Honest note */}
      <section className="ext-card ext-card-note">
        <h2 className="ext-note-title">A note on logins &amp; paywalled pages</h2>
        <p style={{ marginBottom: 0 }}>
          BookMode only simplifies content that is already visible in your own browser tab. It does
          not bypass logins, paywalls, CAPTCHAs, or download restrictions. For PDF, EPUB, TXT, or
          Markdown files you already own, import them on the Library page for offline two-page
          spreads, Hindi &amp; English fonts, search, and read-aloud.
        </p>
      </section>
    </main>
  );
}
