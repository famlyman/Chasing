import Icon from './Icons'

export default function Toast({ toast, onDismiss }) {
  if (!toast?.message) return null
  return (
    <div className={`toast toast--${toast.tone || 'info'}`} role="status" aria-live="polite">
      {toast.tone === 'error' ? (
        <Icon name="info" size={16} />
      ) : (
        <Icon name="check" size={16} />
      )}
      <span>{toast.message}</span>
      <button className="toast__close" onClick={onDismiss} aria-label="Dismiss">
        <Icon name="close" size={14} />
      </button>
    </div>
  )
}
