import { useEffect, useRef } from 'react';

export default function ConfirmModal({
  open,
  title = 'ખાતરી કરો',
  message = '',
  confirmLabel = 'હા, આગળ વધો',
  cancelLabel = 'રદ કરો',
  danger = false,
  onConfirm,
  onCancel,
}) {
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    cancelBtnRef.current?.focus();
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="cart-confirm-overlay no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel?.();
      }}
    >
      <div className="cart-confirm-modal">
        <h3 id="confirm-modal-title">{title}</h3>
        {message && <p>{message}</p>}
        <div className="cart-confirm-actions">
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'} btn-full`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
          <button
            ref={cancelBtnRef}
            type="button"
            className="btn btn-secondary btn-full"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
