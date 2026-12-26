import { useState } from 'react';
import { X, BookOpen } from 'lucide-react';

export default function PasteModal({ onClose, onCreate }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onCreate(title.trim() || 'My Pasted Book', text);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3 className="modal-title">Paste Text or Chapters</h3>
          <button className="icon-btn-soft" onClick={onClose} aria-label="Close">
            <X size={15} strokeWidth={1.9} />
          </button>
        </div>
        <p className="modal-desc">
          Paste any Hindi or English article, notes, or book chapters below. Lines starting with
          &ldquo;Chapter 1&rdquo; or &ldquo;अध्याय 1&rdquo; are automatically split into chapters.
        </p>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            className="text-input"
            type="text"
            placeholder="Book title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
          <textarea
            className="textarea-input"
            placeholder="Paste your text here..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={!text.trim()}>
              <BookOpen size={16} />
              Open in Book Mode
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
