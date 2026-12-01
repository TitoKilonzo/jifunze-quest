export const Loading = () => (
  <p role="status" className="p-4">
    Loading…
  </p>
);
export const ErrorNote = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="rounded-xl border-2 border-racing bg-surface p-3 font-semibold text-racing-dark">
    <p>
      <span aria-hidden="true">⚠ </span>
      {message}
    </p>
    {onRetry && (
      <button type="button" className="btn mt-2" onClick={onRetry}>
        Try again
      </button>
    )}
  </div>
);
/** Friendly empty state: says what is missing and what happens next. */
export const EmptyNote = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="card border-dashed">
    <p className="font-bold">{title}</p>
    {children && <p className="mt-1">{children}</p>}
  </div>
);
export const Title = ({ children }: { children: React.ReactNode }) => (
  <h1 className="mb-4 text-2xl font-bold">{children}</h1>
);
export const ComingSoon = ({ title, ticket, owner }: { title: string; ticket: string; owner: string }) => (
  <div className="card border-dashed">
    <Title>{title}</Title>
    <p>
      Not built yet. Ticket <strong>{ticket}</strong>, owner: {owner}. See <code>docs/BACKLOG.md</code>.
    </p>
  </div>
);
