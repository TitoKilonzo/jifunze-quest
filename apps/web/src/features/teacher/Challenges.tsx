import { useState, type FormEvent } from "react";
import type { ChallengeResults, TeacherChallenge } from "@jq/shared-types";
import { api } from "../../services/api";
import { useApi } from "../../hooks/useApi";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";

interface Classroom {
  id: string;
  name: string;
  gradeLevel: number;
}
const day = (iso: string) => new Date(iso).toLocaleDateString();
const RULES = {
  passed_activities: { label: "Pass this many different activities", field: "count" },
  completed_lessons: { label: "Finish this many lessons", field: "count" },
  xp_earned: { label: "Earn this much XP", field: "points" },
} as const;
type RuleType = keyof typeof RULES;

function Results({ id }: { id: string }) {
  const { data, error } = useApi<ChallengeResults>(`/teacher/challenges/${id}/results`);
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <ul className="mt-2">
      {data.learners.map((l) => (
        <li key={l.learnerId} className="py-1">
          {l.displayName}:{" "}
          {l.completed ? "Done" : l.progress ? `${l.progress.current} of ${l.progress.target}` : "No data"}
        </li>
      ))}
      {!data.learners.length && <li>No learners are enrolled in this classroom.</li>}
    </ul>
  );
}

function ChallengeList({ classroomId, version }: { classroomId: string; version: number }) {
  const { data, error, reload } = useApi<{ challenges: TeacherChallenge[] }>(
    `/teacher/classrooms/${classroomId}/challenges?v=${version}`,
  );
  const [open, setOpen] = useState<string | null>(null);
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!data.challenges.length) return <EmptyNote title="No challenges for this class yet" />;
  return (
    <div className="space-y-4">
      {data.challenges.map((c) => (
        <article key={c.id} className="card">
          <h3 className="card-head font-bold">{c.title}</h3>
          <p>{c.description}</p>
          <p className="mt-1 text-sm">
            {c.state === "ACTIVE" ? "Running now" : c.state === "UPCOMING" ? "Not started" : "Finished"} ·{" "}
            {day(c.startsAt)} to {day(c.endsAt)} · {c.completedCount} of {c.learnerCount} learners done
          </p>
          <button className="btn mt-2" onClick={() => setOpen(open === c.id ? null : c.id)}>
            {open === c.id ? "Hide results" : "View results"}
          </button>
          {open === c.id && <Results id={c.id} />}
        </article>
      ))}
    </div>
  );
}

/** JQ-508: a teacher sets a challenge for a class they teach. The API checks that again on every request. */
export function TeacherChallenges() {
  const { data, error, reload } = useApi<{ classrooms: Classroom[] }>("/teacher/classrooms");
  const [classroomId, setClassroomId] = useState("");
  const [rule, setRule] = useState<RuleType>("passed_activities");
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!data.classrooms.length) {
    return (
      <>
        <Title>Class challenges</Title>
        <EmptyNote title="No classrooms assigned yet">An administrator adds you to a classroom first.</EmptyNote>
      </>
    );
  }
  const selected = classroomId || data.classrooms[0].id;

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const target = Number(form.get("target"));
    setBusy(true);
    setMessage("");
    try {
      await api("/teacher/challenges", {
        method: "POST",
        body: {
          classroomId: selected,
          title: String(form.get("title")),
          description: String(form.get("description")),
          criteria: { type: rule, [RULES[rule].field]: target },
          rewardXp: Number(form.get("rewardXp")),
          startsAt: new Date(String(form.get("startsAt"))).toISOString(),
          endsAt: new Date(String(form.get("endsAt"))).toISOString(),
        },
      });
      e.currentTarget.reset();
      setVersion((v) => v + 1);
      setMessage("Challenge created.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Title>Class challenges</Title>
      <label className="block">
        <span className="font-bold">Classroom</span>
        <select className="field" value={selected} onChange={(e) => setClassroomId(e.target.value)}>
          {data.classrooms.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} (Grade {c.gradeLevel})
            </option>
          ))}
        </select>
      </label>

      <form onSubmit={create} className="card space-y-3">
        <h2 className="card-head font-bold">Set a new challenge</h2>
        <label className="block">
          <span>Title</span>
          <input className="field" name="title" minLength={3} maxLength={100} required />
        </label>
        <label className="block">
          <span>What should the class do?</span>
          <textarea className="field" name="description" minLength={3} maxLength={500} required />
        </label>
        <label className="block">
          <span>Goal</span>
          <select className="field" value={rule} onChange={(e) => setRule(e.target.value as RuleType)}>
            {(Object.keys(RULES) as RuleType[]).map((k) => (
              <option key={k} value={k}>
                {RULES[k].label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span>Target number</span>
          <input
            className="field"
            name="target"
            type="number"
            min={1}
            max={rule === "xp_earned" ? 5000 : 100}
            defaultValue={3}
            required
          />
        </label>
        <label className="block">
          <span>Reward XP for each learner who finishes (0 to 100)</span>
          <input className="field" name="rewardXp" type="number" min={0} max={100} defaultValue={10} required />
        </label>
        <label className="block">
          <span>Starts</span>
          <input className="field" name="startsAt" type="datetime-local" required />
        </label>
        <label className="block">
          <span>Ends (at most 60 days after the start)</span>
          <input className="field" name="endsAt" type="datetime-local" required />
        </label>
        <button className="btn" disabled={busy}>
          Create challenge
        </button>
        {message && <p role="status">{message}</p>}
      </form>

      <ChallengeList classroomId={selected} version={version} />
    </div>
  );
}
