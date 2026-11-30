import { Link } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { ErrorNote, Loading, Title } from "../../components/ui";

export function ParentDashboard() {
  const { data, error } = useApi<{ children: { learner: { id: string; displayName: string } }[] }>("/parent/children");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <Title>My children</Title>
      {!data.children.length && <p>No linked children.</p>}
      {data.children.map((c) => (
        <Link key={c.learner.id} className="btn mr-2" to={`/parent/children/${c.learner.id}`}>
          {c.learner.displayName}
        </Link>
      ))}
    </>
  );
}
