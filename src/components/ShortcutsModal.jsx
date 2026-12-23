import { X } from 'lucide-react';

const SHORTCUTS = [
  ['Next page / step', '→ / Space'],
  ['Previous page', '← / Shift+Space'],
  ['Toggle Fullscreen', 'F'],
  ['Show / hide controls', 'H'],
  ['Bookmark current page', 'B'],
  ['Reading focus ruler', 'R'],
  ['Search inside book', 'Ctrl + F'],
  ['Settings panel (Aa)', 'S'],
  ['Exit drawer / reader', 'Esc'],
  ['Shortcut guide', '?'],
];

export default function ShortcutsModal({ onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card reader-themed" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Keyboard Shortcuts</h3>
          <button className="hud-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="kbd-grid">
          {SHORTCUTS.map(([label, keys]) => (
            <div className="kbd-row" key={label}>
              <span>{label}</span>
              <kbd>{keys}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
