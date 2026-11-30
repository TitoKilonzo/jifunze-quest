export const Loading = () => (
  <p role="status" className="p-4">
    Loading…
  </p>
);
export const ErrorNote = ({ message }: { message: string }) => (
  <p role="alert" className="rounded-xl border-2 border-racing bg-surface p-3 font-semibold text-racing-dark">
    <span aria-hidden="true">⚠ </span>
    {message}
  </p>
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
