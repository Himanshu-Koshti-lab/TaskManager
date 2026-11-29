import { useEffect, useRef, useState } from 'react'

/**
 * Confirmation dialog used instead of window.confirm().
 *
 * Closes on Cancel, Escape or a click on the backdrop. Focus starts on
 * Cancel (the safe choice for a destructive action), stays inside the
 * dialog while it is open, and returns to the triggering element afterwards.
 */
export default function ConfirmModal({ title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false)
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement
    cancelRef.current?.focus()
    return () => previouslyFocused?.focus?.()
  }, [])

  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && !busy) {
      e.stopPropagation()
      onCancel()
      return
    }
    if (e.key === 'Tab') {
      // Keep keyboard focus inside the dialog.
      const focusable = dialogRef.current.querySelectorAll('button:not(:disabled)')
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
  }

  const handleConfirm = async () => {
    setBusy(true)
    try {
      await onConfirm()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onCancel() }}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={dialogRef}
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
      >
        <div className="modal-icon" aria-hidden="true">🗑️</div>
        <h2 id="confirm-modal-title" className="modal-title">{title}</h2>
        <p id="confirm-modal-message" className="modal-message">{message}</p>
        <div className="modal-actions">
          <button ref={cancelRef} className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-danger-solid" onClick={handleConfirm} disabled={busy}>
            {busy ? 'Deleting…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
