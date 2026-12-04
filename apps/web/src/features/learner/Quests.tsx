import type { QuestSummary } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { BackButton, ErrorNote, Loading, Title } from "../../components/ui";

/** JQ-505: shows quests. All progress numbers come from the server; nothing here can change them. */
export function LearnerQuests() {
  const { data, error } = useApi<{ quests: QuestSummary[] }>("/learner/quests");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <BackButton fallbackTo="/learner/dashboard" />
      <Title>My quests</Title>
      {!data.quests.length && <p>No quests yet. Check back soon!</p>}
      <div className="space-y-4">
        {data.quests.map((q) => (
          <article key={q.id} className="card">
            <h2 className="card-head font-bold">
              {q.title} {q.status === "COMPLETED" && <span aria-label="completed">✅</span>}
            </h2>
            <p>{q.description}</p>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={q.progress.target}
              aria-valuenow={q.progress.current}
              aria-label={`${q.title} progress`}
              className="mt-2 h-3 w-full overflow-hidden rounded-full bg-glacier-soft"
            >
              <div className="h-full bg-leaf" style={{ width: `${q.progress.percent}%` }} />
            </div>
            <p className="mt-1 text-sm">
              {q.progress.current} of {q.progress.target}
              {q.rewardXp > 0 && ` · Reward: ${q.rewardXp} XP`}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
