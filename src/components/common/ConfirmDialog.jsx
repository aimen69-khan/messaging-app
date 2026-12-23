import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';

/**
 * Confirmation dialog for destructive or important actions.
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmText = 'Confirm',
  danger = true,
  loading = false,
}) {
  return (
    <Modal open={open} onClose={loading ? undefined : onClose} title={title} width={400}>
      <div className="confirm-body">
        {danger ? (
          <span className="confirm-icon">
            <AlertTriangle size={22} />
          </span>
        ) : null}
        <p>{message}</p>
      </div>
      <div className="confirm-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'Working…' : confirmText}
        </button>
      </div>
    </Modal>
  );
}
