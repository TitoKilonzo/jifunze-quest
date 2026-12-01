import { Link } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";

export function ParentDashboard() {
  const { data, error, reload } = useApi<{ children: { learner: { id: string; displayName: string } }[] }>(
    "/parent/children",
  );
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <>
      <Title>My children</Title>
      {!data.children.length && (
        <EmptyNote title="No children are linked to your account yet">
          The school links a child to your account. Ask the school office if you expected to see one here.
        </EmptyNote>
      )}
      <ul className="flex flex-wrap gap-2" aria-label="Linked children">
        {data.children.map((c) => (
          <li key={c.learner.id}>
            <Link className="btn" to={`/parent/children/${c.learner.id}`}>
              {c.learner.displayName}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
