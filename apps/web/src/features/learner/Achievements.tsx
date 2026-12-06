import type { AchievementSummary } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { BackButton, ErrorNote, Loading, Title } from "../../components/ui";
import { AvatarPicker } from "../../components/world/Companion";

/** JQ-506: shows badges. What is earned is decided on the server; nothing here can change it. */
export function LearnerAchievements() {
  const { data, error } = useApi<{ achievements: AchievementSummary[] }>("/learner/achievements");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  const earned = data.achievements.filter((a) => a.earned);
  return (
    <div className="space-y-4">
      <BackButton fallbackTo="/learner/dashboard" />
      <Title>My achievements</Title>
      <AvatarPicker />
      {!data.achievements.length && <p>No badges yet. Check back soon!</p>}
      {!!data.achievements.length && (
        <p>
          You have earned {earned.length} of {data.achievements.length} badges.
        </p>
      )}
      <div className="space-y-4">
        {data.achievements.map((a) => (
          <article key={a.code} className="card">
            <h2 className="card-head font-bold">
              {a.name} {a.earned && <span aria-label="earned">✅</span>}
            </h2>
            <p>{a.description}</p>
            {a.earned ? (
              <p className="mt-1 text-sm">Earned on {new Date(a.awardedAt ?? "").toLocaleDateString()}</p>
            ) : (
              <p className="mt-1 text-sm">
                Not yet earned · {a.progress.current} of {a.progress.target}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
