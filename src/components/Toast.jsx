export default function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="toast-pill" role="status" aria-live="polite">
      {message}
    </div>
  );
}
