import { useState, useEffect } from 'react';
import {
  X,
  BookOpen,
  FileText,
  AlignLeft,
  AlignJustify,
  ScrollText,
  Play,
  Pause,
  Volume2,
  Square,
  Eye,
  BookmarkPlus,
  Minus,
  Plus,
  RotateCw,
} from 'lucide-react';

const THEMES = [
  { id: 'paper', label: 'Paper', bg: '#fcf8f0', ink: '#231f1a' },
  { id: 'sepia', label: 'Sepia', bg: '#f4e8d1', ink: '#382a1c' },
  { id: 'daylight', label: 'Light', bg: '#ffffff', ink: '#18181b' },
  { id: 'slate', label: 'Slate', bg: '#222732', ink: '#e2e8f0' },
  { id: 'midnight', label: 'Night', bg: '#0f1116', ink: '#d4d4d8' },
];

const FONTS = [
  { id: 'serif', label: 'Serif (Lora)', css: 'var(--font-serif)' },
  { id: 'sans', label: 'Sans (Inter)', css: 'var(--font-sans)' },
  { id: 'hi-serif', label: 'हिंदी Serif', css: 'var(--font-hi-serif)' },
  { id: 'hi-sans', label: 'हिंदी Sans', css: 'var(--font-hi-sans)' },
  { id: 'mono', label: 'Mono', css: 'var(--font-mono)' },
];

export default function ControlDrawer({
  isOpen,
  onClose,
  book,
  settings,
  onUpdate,
  currentPage,
  isSpeaking,
  onToggleSpeech,
  onStopSpeech,
  onAddBookmarkNote,
}) {
  const [voices, setVoices] = useState([]);
  const [noteText, setNoteText] = useState('');

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices() || []);
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
  }, []);

  if (!isOpen) return null;

  const isText = book.kind === 'text';
  const isPdf = book.kind === 'pdf' || book.kind === 'pdf-url';
  const isScribd = book.kind === 'scribd';

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer-panel right" aria-label="Reading Controls">
        <div className="drawer-header">
          <h3>Book Controls</h3>
          <button className="hud-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Themes */}
          <div className="ctrl-section">
            <div className="ctrl-label">
              <span>Theme</span>
            </div>
            <div className="theme-swatch-grid">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  className={`theme-swatch ${settings.theme === t.id ? 'active' : ''}`}
                  style={{ background: t.bg, color: t.ink }}
                  onClick={() => onUpdate({ theme: t.id })}
                >
                  <span style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-serif)' }}>
                    Aa
                  </span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Layout (Text & PDF) */}
          {(isText || isPdf) && (
            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>Book Layout</span>
              </div>
              <div className="segmented">
                <button
                  className={`seg-btn ${settings.layout === 'single' ? 'active' : ''}`}
                  onClick={() => onUpdate({ layout: 'single' })}
                >
                  <FileText size={14} /> Single
                </button>
                <button
                  className={`seg-btn ${settings.layout === 'spread' ? 'active' : ''}`}
                  onClick={() => onUpdate({ layout: 'spread' })}
                >
                  <BookOpen size={14} /> 2-Page
                </button>
                <button
                  className={`seg-btn ${settings.layout === 'scroll' ? 'active' : ''}`}
                  onClick={() => onUpdate({ layout: 'scroll' })}
                >
                  <ScrollText size={14} /> Scroll
                </button>
              </div>

              <div className="ctrl-label" style={{ marginTop: 8 }}>
                <span>Book Frame &amp; Binding</span>
              </div>
              <div className="segmented two">
                <button
                  className={`seg-btn ${settings.bookFrameStyle !== 'minimal' ? 'active' : ''}`}
                  onClick={() => onUpdate({ bookFrameStyle: 'classic' })}
                >
                  Classic Hardcover
                </button>
                <button
                  className={`seg-btn ${settings.bookFrameStyle === 'minimal' ? 'active' : ''}`}
                  onClick={() => onUpdate({ bookFrameStyle: 'minimal' })}
                >
                  Minimal Clean
                </button>
              </div>

              {settings.layout !== 'scroll' && (
                <>
                  <div className="ctrl-label" style={{ marginTop: 8 }}>
                    <span>Page-Flip Controls</span>
                  </div>
                  <div className="segmented">
                    <button
                      className={`seg-btn ${settings.showFlipArrows !== false ? 'active' : ''}`}
                      onClick={() => onUpdate({ showFlipArrows: !(settings.showFlipArrows !== false) })}
                    >
                      Arrows
                    </button>
                    <button
                      className={`seg-btn ${settings.flipAnimation !== false ? 'active' : ''}`}
                      onClick={() => onUpdate({ flipAnimation: !(settings.flipAnimation !== false) })}
                    >
                      3D Flip
                    </button>
                    <button
                      className={`seg-btn ${settings.flipSound ? 'active' : ''}`}
                      onClick={() => onUpdate({ flipSound: !settings.flipSound })}
                    >
                      Sound
                    </button>
                  </div>
                  <div className="segmented two" style={{ marginTop: 4 }}>
                    <button
                      className={`seg-btn ${settings.wheelFlip !== false ? 'active' : ''}`}
                      onClick={() => onUpdate({ wheelFlip: !(settings.wheelFlip !== false) })}
                    >
                      Mouse Wheel Flip
                    </button>
                    {isPdf && settings.layout === 'spread' && (
                      <button
                        className={`seg-btn ${settings.pdfCoverSingle !== false ? 'active' : ''}`}
                        onClick={() => onUpdate({ pdfCoverSingle: !(settings.pdfCoverSingle !== false) })}
                      >
                        Single Cover
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Text Typography */}
          {isText && (
            <>
              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>Font Family</span>
                </div>
                <div className="font-grid">
                  {FONTS.map((f) => (
                    <button
                      key={f.id}
                      className={`seg-btn ${settings.fontFamily === f.id ? 'active' : ''}`}
                      style={{ fontFamily: f.css }}
                      onClick={() => onUpdate({ fontFamily: f.id })}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ctrl-section">
                <div className="ctrl-label">
                  <span>Font Size</span>
                  <span>{settings.fontSize}px</span>
                </div>
                <div className="slider-row">
                  <button
                    className="hud-btn"
                    onClick={() => onUpdate({ fontSize: Math.max(13, settings.fontSize - 1) })}
                  >
                    <Minus size={15} />
                  </button>
                  <input
                    type="range"
                    min={13}
                    max={34}
                    step={1}
                    value={settings.fontSize}
                    onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
                  />
                  <button
                    className="hud-btn"
                    onClick={() => onUpdate({ fontSize: Math.min(34, settings.fontSize + 1) })}
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <div className="ctrl-label" style={{ marginTop: 6 }}>
                  <span>Line Spacing</span>
                  <span>{settings.lineHeight.toFixed(2)}</span>
                </div>
                <div className="slider-row">
                  <input
                    type="range"
                    min={1.3}
                    max={2.4}
                    step={0.05}
                    value={settings.lineHeight}
                    onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
                  />
                </div>

                {settings.layout !== 'spread' && (
                  <>
                    <div className="ctrl-label" style={{ marginTop: 6 }}>
                      <span>Page Width</span>
                      <span>{settings.maxWidth}px</span>
                    </div>
                    <div className="slider-row">
                      <input
                        type="range"
                        min={520}
                        max={1080}
                        step={20}
                        value={settings.maxWidth}
                        onChange={(e) => onUpdate({ maxWidth: Number(e.target.value) })}
                      />
                    </div>
                  </>
                )}

                <div className="ctrl-label" style={{ marginTop: 6 }}>
                  <span>Text Alignment</span>
                </div>
                <div className="segmented two">
                  <button
                    className={`seg-btn ${settings.textAlign === 'left' ? 'active' : ''}`}
                    onClick={() => onUpdate({ textAlign: 'left' })}
                  >
                    <AlignLeft size={14} /> Left
                  </button>
                  <button
                    className={`seg-btn ${settings.textAlign === 'justify' ? 'active' : ''}`}
                    onClick={() => onUpdate({ textAlign: 'justify' })}
                  >
                    <AlignJustify size={14} /> Justify
                  </button>
                </div>
              </div>
            </>
          )}

          {/* PDF Fit, Zoom & Rotate */}
          {isPdf && (
            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>PDF View &amp; Fit</span>
                <span>{Math.round(settings.pdfZoom * 100)}%</span>
              </div>
              <div className="segmented">
                <button
                  className={`seg-btn ${(settings.pdfFit || 'page') === 'page' ? 'active' : ''}`}
                  onClick={() => onUpdate({ pdfFit: 'page', pdfZoom: 1.0 })}
                >
                  Fit Page
                </button>
                <button
                  className={`seg-btn ${settings.pdfFit === 'width' ? 'active' : ''}`}
                  onClick={() => onUpdate({ pdfFit: 'width', pdfZoom: 1.0 })}
                >
                  Fit Width
                </button>
                <button
                  className="seg-btn"
                  onClick={() => onUpdate({ pdfRotate: ((settings.pdfRotate || 0) + 90) % 360 })}
                  title="Rotate PDF 90 degrees"
                >
                  <RotateCw size={13} /> {settings.pdfRotate || 0}°
                </button>
              </div>
              <div className="slider-row" style={{ marginTop: 4 }}>
                <button
                  className="hud-btn"
                  onClick={() => onUpdate({ pdfZoom: Math.max(0.5, +(settings.pdfZoom - 0.1).toFixed(2)) })}
                >
                  <Minus size={15} />
                </button>
                <input
                  type="range"
                  min={0.5}
                  max={2.2}
                  step={0.1}
                  value={settings.pdfZoom}
                  onChange={(e) => onUpdate({ pdfZoom: Number(e.target.value) })}
                />
                <button
                  className="hud-btn"
                  onClick={() => onUpdate({ pdfZoom: Math.min(2.2, +(settings.pdfZoom + 0.1).toFixed(2)) })}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          )}

          {/* Scribd Controls */}
          {isScribd && (
            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>Book Frame Width</span>
                <span>{settings.scribdWidth}%</span>
              </div>
              <div className="slider-row">
                <input
                  type="range"
                  min={55}
                  max={100}
                  step={1}
                  value={settings.scribdWidth}
                  onChange={(e) => onUpdate({ scribdWidth: Number(e.target.value) })}
                />
              </div>
              <div className="ctrl-label" style={{ marginTop: 6 }}>
                <span>Page Color Filter</span>
              </div>
              <div className="segmented two">
                {[
                  ['original', 'Original'],
                  ['theme', 'Match Theme'],
                  ['sepia', 'Warm Sepia'],
                  ['invert', 'Dark Invert'],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    className={`seg-btn ${settings.scribdFilter === val ? 'active' : ''}`}
                    onClick={() => onUpdate({ scribdFilter: val })}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Eye Comfort */}
          <div className="ctrl-section">
            <div className="ctrl-label">
              <span>Brightness</span>
              <span>{settings.brightness}%</span>
            </div>
            <div className="slider-row">
              <input
                type="range"
                min={45}
                max={115}
                step={5}
                value={settings.brightness}
                onChange={(e) => onUpdate({ brightness: Number(e.target.value) })}
              />
            </div>
            <div className="ctrl-label" style={{ marginTop: 6 }}>
              <span>Night Warmth (Blue-Light Filter)</span>
              <span>{settings.warmth}%</span>
            </div>
            <div className="slider-row">
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={settings.warmth}
                onChange={(e) => onUpdate({ warmth: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Focus & Auto-flip */}
          <div className="ctrl-section">
            <div className="ctrl-label">
              <span>Reading Assistants</span>
            </div>
            <div className="segmented two">
              <button
                className={`seg-btn ${settings.rulerEnabled ? 'active' : ''}`}
                onClick={() => onUpdate({ rulerEnabled: !settings.rulerEnabled })}
              >
                <Eye size={14} /> Reading Ruler
              </button>
              <button
                className={`seg-btn ${settings.autoHideHud ? 'active' : ''}`}
                onClick={() => onUpdate({ autoHideHud: !settings.autoHideHud })}
              >
                Auto-Hide Bar
              </button>
            </div>

            {!isScribd && (
              <>
                <div className="ctrl-label" style={{ marginTop: 8 }}>
                  <span>Auto-Flip Timer</span>
                  <span>{settings.autoFlipSeconds}s / page</span>
                </div>
                <div className="slider-row">
                  <button
                    className={`seg-btn ${settings.autoFlipEnabled ? 'active' : ''}`}
                    style={{ minWidth: 88 }}
                    onClick={() => onUpdate({ autoFlipEnabled: !settings.autoFlipEnabled })}
                  >
                    {settings.autoFlipEnabled ? <Pause size={13} /> : <Play size={13} />}
                    {settings.autoFlipEnabled ? 'On' : 'Off'}
                  </button>
                  <input
                    type="range"
                    min={5}
                    max={90}
                    step={1}
                    value={settings.autoFlipSeconds}
                    onChange={(e) => onUpdate({ autoFlipSeconds: Number(e.target.value) })}
                  />
                </div>
              </>
            )}
          </div>

          {/* Text to Speech */}
          {isText && (
            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>Read Aloud (Audio)</span>
                <span>{settings.ttsRate.toFixed(1)}x</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="seg-btn" style={{ flex: 1 }} onClick={onToggleSpeech}>
                  <Volume2 size={14} /> {isSpeaking ? 'Pause Audio' : 'Read This Page'}
                </button>
                {isSpeaking && (
                  <button className="seg-btn" onClick={onStopSpeech} title="Stop">
                    <Square size={14} />
                  </button>
                )}
              </div>
              <div className="slider-row">
                <span style={{ fontSize: 11.5, color: 'var(--r-ink-muted)' }}>Speed</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.1}
                  value={settings.ttsRate}
                  onChange={(e) => onUpdate({ ttsRate: Number(e.target.value) })}
                />
              </div>
              {voices.length > 0 && (
                <select
                  className="text-input"
                  style={{
                    background: 'transparent',
                    color: 'var(--r-ink)',
                    borderColor: 'var(--r-border)',
                    padding: '8px 10px',
                    fontSize: 12.5,
                  }}
                  value={settings.ttsVoice}
                  onChange={(e) => onUpdate({ ttsVoice: e.target.value })}
                >
                  <option value="">Auto voice (Hindi / English)</option>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name} style={{ color: '#111' }}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Quick Bookmark Note */}
          {!isScribd && (
            <div className="ctrl-section">
              <div className="ctrl-label">
                <span>Save Bookmark on Page {currentPage + 1}</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="text-input"
                  style={{
                    background: 'transparent',
                    color: 'var(--r-ink)',
                    borderColor: 'var(--r-border)',
                    padding: '8px 10px',
                    fontSize: 12.5,
                  }}
                  placeholder="Optional short note..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <button
                  className="seg-btn active"
                  onClick={() => {
                    onAddBookmarkNote(noteText.trim());
                    setNoteText('');
                  }}
                  title="Save bookmark"
                >
                  <BookmarkPlus size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
