import { useState } from "react";
import { Link } from "react-router-dom";

// Keep "now" honest: move items from "soon" only when they work.
const ROLES = {
  Learner: {
    now: [
      "Open lessons for your grade",
      "Do matching, multiple-choice and true or false activities",
      "Earn XP and badges and see your progress",
    ],
    soon: ["Quests and more activity types"],
  },
  Teacher: {
    now: ["See your classrooms", "View each learner's results and progress"],
    soon: ["Assignments and class reports", "Recording practical assessment evidence"],
  },
  Parent: { now: ["View a linked child's progress and results"], soon: ["Notifications"] },
  "School administrator": {
    now: ["Import and publish curriculum versions"],
    soon: ["Managing users, schools and classrooms", "Platform analytics"],
  },
};
type RoleName = keyof typeof ROLES;

export function RoleGuide() {
  const [role, setRole] = useState<RoleName | "">("");
  const info = role ? ROLES[role] : null;
  return (
    <section id="roles" className="card">
      <div className="card-head">
        <h2 className="text-xl font-bold">Who it is for</h2>
      </div>
      <label className="block">
        <span className="font-semibold">I am a…</span>
        <select className="field" value={role} onChange={(e) => setRole(e.target.value as RoleName | "")}>
          <option value="">Choose one…</option>
          {Object.keys(ROLES).map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        {info && (
          <div className="mt-3 space-y-3">
            {(
              [
                ["You can now", info.now],
                ["Coming later", info.soon],
              ] as const
            ).map(([heading, items]) => (
              <div key={heading}>
                <h3 className="font-bold">{heading}</h3>
                <ul className="list-inside list-disc">
                  {items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            ))}
            <p>
              <Link className="underline" to={`/contact?role=${encodeURIComponent(role)}`}>
                Ask us a question
              </Link>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
