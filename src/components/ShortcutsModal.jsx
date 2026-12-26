import { X } from 'lucide-react';

const SHORTCUTS = [
  ['Next page', '→ / Space'],
  ['Previous page', '← / Shift+Space'],
  ['Toggle fullscreen', 'F'],
  ['Show / hide toolbar', 'H'],
  ['Bookmark page', 'B'],
  ['Reading ruler', 'R'],
  ['Search in book', 'Ctrl + F'],
  ['Reader settings', 'S'],
  ['Close drawer / exit', 'Esc'],
  ['Shortcuts guide', '?'],
];

export default function ShortcutsModal({ onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card reader-themed shortcuts-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3 className="modal-title">Keyboard Shortcuts</h3>
          <button className="hud-btn" onClick={onClose} aria-label="Close">
            <X size={17} strokeWidth={1.9} />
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
