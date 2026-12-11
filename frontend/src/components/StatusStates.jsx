export function LoadingNotice({ label = 'Loading box office listings...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="border-2 border-ink bg-paper-light p-6 text-center font-mono text-sm uppercase tracking-wider"
    >
      {label}
    </div>
  );
}

export function ErrorAlert({ message, onRetry }) {
  if (!message) {
    return null;
  }
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 border-2 border-vermilion bg-vermilion-wash p-4 text-ink sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion">
          Notice // Action Failed
        </p>
        <p className="mt-1 text-sm font-medium">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start border-2 border-ink bg-paper-light px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider hover:bg-paper-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function StatusBanner({ message, onDismiss }) {
  if (!message) {
    return null;
  }
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-4 border-2 border-ink bg-paper-dark px-4 py-3 poster-rule-sm"
    >
      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink">{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss status message"
          className="border border-ink bg-paper-light px-2 py-0.5 font-mono text-xs uppercase hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
        >
          Close
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="border-2 border-dashed border-ink bg-paper-light p-8 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">Box Office Empty</p>
      <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide text-ink">
        {title}
      </h2>
      {description && <p className="mt-2 text-sm text-ink-muted">{description}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 border-2 border-ink bg-vermilion px-4 py-2 font-display text-base font-bold uppercase tracking-wider text-paper hover:bg-vermilion-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
