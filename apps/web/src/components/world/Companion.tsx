import { useState } from "react";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { ErrorNote } from "../ui";

export interface CompanionState {
  avatar: {
    selected: string;
    totalXp: number;
    options: { key: string; name: string; color: string; xpRequired: number; unlocked: boolean }[];
  };
  daily: { learnedToday: boolean; daysThisWeek: number; weekDays: boolean[]; totalDaysLearned: number };
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function useFur(): string | undefined {
  const { data } = useApi<CompanionState>("/learner/companion");
  return data?.avatar.options.find((o) => o.key === data.avatar.selected)?.color;
}

/** Today's quest. Days are only ever added up, so a missed day takes nothing away. */
export function DailyCard() {
  const { data } = useApi<CompanionState>("/learner/companion");
  if (!data) return null;
  const { daily } = data;
  return (
    <section className="card space-y-3" aria-labelledby="daily-title">
      <h2 id="daily-title" className="text-xl font-bold">
        Today's quest
      </h2>
      <p className="text-lg font-semibold">
        {daily.learnedToday ? "★ Done! You passed a quiz today." : "Pass one quiz today to light up a star."}
      </p>
      <ol className="flex gap-2" aria-label={`${daily.daysThisWeek} days learned this week`}>
        {daily.weekDays.map((done, i) => (
          <li
            key={DAYS[i]}
            className={`grid h-12 w-12 place-items-center rounded-full text-sm font-bold ${done ? "bg-[#ffb703] text-ink" : "bg-glacier-soft"}`}
          >
            <span aria-hidden="true">{done ? "★" : DAYS[i]!.slice(0, 1)}</span>
            <span className="sr-only">
              {DAYS[i]} {done ? "learned" : "not yet"}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm">
        {daily.daysThisWeek} {daily.daysThisWeek === 1 ? "day" : "days"} this week · {daily.totalDaysLearned} in total
      </p>
    </section>
  );
}

/** Choose how Zuri looks. Which ones are open is decided by the server from XP earned. */
export function AvatarPicker() {
  const { data, reload } = useApi<CompanionState>("/learner/companion");
  const [error, setError] = useState("");
  if (!data) return null;

  async function choose(key: string) {
    setError("");
    try {
      await api("/learner/avatar", { method: "PUT", body: { key } });
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section className="card space-y-3" aria-labelledby="avatar-title">
      <h2 id="avatar-title" className="text-xl font-bold">
        Choose your Zuri
      </h2>
      {error && <ErrorNote message={error} />}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {data.avatar.options.map((o) => (
          <li key={o.key}>
            <button
              type="button"
              disabled={!o.unlocked}
              aria-pressed={data.avatar.selected === o.key}
              onClick={() => void choose(o.key)}
              className="flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-glacier bg-surface p-3 text-left font-bold disabled:opacity-60 aria-pressed:border-leaf aria-pressed:bg-[#e6f6ec]"
            >
              <span className="h-9 w-9 shrink-0 rounded-full" style={{ background: o.color }} aria-hidden="true" />
              <span>
                {o.name}
                <small className="block font-normal">
                  {o.unlocked
                    ? data.avatar.selected === o.key
                      ? "Chosen"
                      : "Tap to choose"
                    : `Unlocks at ${o.xpRequired} XP`}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-sm">You have {data.avatar.totalXp} XP.</p>
    </section>
  );
}
