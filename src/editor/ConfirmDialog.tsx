type ConfirmDialogProps = {
  title: string
  message: string
  confirmLabel: string
  showDownload: boolean
  onConfirm: () => void
  onCancel: () => void
  onDownload?: () => void
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  showDownload,
  onConfirm,
  onCancel,
  onDownload,
}: ConfirmDialogProps) {
  return (
    <div className="editor-dialog-backdrop" role="presentation">
      <div
        className="editor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-dialog-title"
      >
        <h2 id="editor-dialog-title">{title}</h2>
        <p>{message}</p>
        <div className="editor-dialog-actions">
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          {showDownload && onDownload ? (
            <button type="button" className="btn-primary" onClick={onDownload}>
              Download
            </button>
          ) : null}
          <button type="button" className="btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
