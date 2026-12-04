import type { LearnerChallenge } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { BackButton, EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";

const day = (iso: string) => new Date(iso).toLocaleDateString();
const stateText = { UPCOMING: "Starts soon", ACTIVE: "Running now", ENDED: "Finished" } as const;

/** JQ-508: class challenges set by the teacher. Progress and completion are decided on the server. */
export function LearnerChallenges() {
  const { data, error, reload } = useApi<{ challenges: LearnerChallenge[] }>("/learner/challenges");
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <BackButton fallbackTo="/learner/dashboard" />
      <Title>Class challenges</Title>
      {!data.challenges.length && (
        <EmptyNote title="No challenges yet">
          When your teacher sets a challenge for your class, it shows up here.
        </EmptyNote>
      )}
      <div className="space-y-4">
        {data.challenges.map((c) => (
          <article key={c.id} className="card">
            <h2 className="card-head font-bold">
              {c.title} {c.completed && <span aria-label="completed">✅</span>}
            </h2>
            <p>{c.description}</p>
            <p className="mt-1 text-sm">
              {stateText[c.state]} · {day(c.startsAt)} to {day(c.endsAt)}
              {c.rewardXp > 0 && ` · Reward: ${c.rewardXp} XP`}
            </p>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={c.progress.target}
              aria-valuenow={c.progress.current}
              aria-label={`${c.title} progress`}
              className="mt-2 h-3 w-full overflow-hidden rounded-full bg-glacier-soft"
            >
              <div className="h-full bg-racing" style={{ width: `${c.progress.percent}%` }} />
            </div>
            <p className="mt-1 text-sm">{c.completed ? "Done!" : `${c.progress.current} of ${c.progress.target}`}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
