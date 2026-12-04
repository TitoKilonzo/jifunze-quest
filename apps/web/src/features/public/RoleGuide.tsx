import { useState } from "react";
import { Link } from "react-router-dom";

const ROLES = {
  Learner: {
    now: [
      "Open lessons for your grade and listen with optional read-aloud support",
      "Complete matching, ordering, multiple-choice, true/false, image, and audio activities",
      "Earn XP, quests, and badges, and review your past quiz answers",
    ],
  },
  Teacher: {
    now: [
      "Manage assigned classrooms and track learner progress",
      "Create classroom assignments and classroom challenges",
      "Record practical assessment evidence and grant extra activity tries",
    ],
  },
  Parent: {
    now: [
      "View each linked child's progress, mastery, and quiz scores",
      "Manage granular data-processing consent and read consent history",
      "Submit and track child data deletion requests and alert preferences",
    ],
  },
  "School administrator": {
    now: [
      "Import, review, clone, archive, and publish curriculum versions",
      "Manage user accounts, schools, classrooms, media assets, and content reports",
      "Process guardian data deletion requests and review contact inquiries",
    ],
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
            <div>
              <h3 className="font-bold">What you can do</h3>
              <ul className="list-inside list-disc space-y-1">
                {info.now.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <p>
              <Link className="underline" to="/contact">
                Ask us a question
              </Link>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
