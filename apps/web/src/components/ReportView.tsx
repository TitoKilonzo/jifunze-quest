import type { LearnerReport } from "@jq/shared-types";

const MASTERY_LABEL = {
  NOT_ENOUGH_EVIDENCE: "Not enough evidence yet",
  DEVELOPING: "Developing",
  PROFICIENT: "Proficient",
  MASTERED: "Mastered",
};

export function ReportView({ report }: { report: LearnerReport }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl bg-racing p-5 text-white shadow-sm md:col-span-2">
        <p className="text-3xl font-bold">{report.totalXp} XP</p>
        <p>
          Level: <strong>{report.level ?? "-"}</strong>
          {report.nextLevel && ` · ${report.nextLevel.xpThreshold - report.totalXp} XP to ${report.nextLevel.name}`}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Badges">
          {report.badges.map((b) => (
            <li key={b.code} className="rounded-full bg-polar text-ink px-3 py-1 font-semibold">
              ★ {b.name}
            </li>
          ))}
          {!report.badges.length && <li>No badges yet.</li>}
        </ul>
      </section>
      <section className="card">
        <h2 className="card-head font-bold">Lessons</h2>
        {!report.lessons.length && <p>No lessons started.</p>}
        <ul>
          {report.lessons.map((l) => (
            <li key={l.id}>
              {l.title}: {l.status === "COMPLETED" ? "Completed" : "In progress"}
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="card-head font-bold">Mastery</h2>
        <p className="mb-3 text-sm">
          3+ pieces of evidence required · Developing: &lt;60% · Proficient: 60–79% · Mastered: 80%+
        </p>
        {!report.mastery.length && <p>No evidence yet.</p>}
        <ul className="space-y-2">
          {report.mastery.map((m) => (
            <li key={m.code}>
              {m.description}
              <br />
              <strong>{MASTERY_LABEL[m.level]}</strong> ({m.evidenceCount} piece{m.evidenceCount === 1 ? "" : "s"} of
              evidence)
            </li>
          ))}
        </ul>
      </section>
      <section className="card overflow-x-auto md:col-span-2">
        <h2 className="card-head font-bold">Assessment results</h2>
        {!report.results.length ? (
          <p>No results yet.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr>
                <th>Activity</th>
                <th>Try</th>
                <th>Score</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {report.results.map((r) => (
                <tr key={r.attemptId} className="border-t border-glacier">
                  <td className="py-2">{r.activity}</td>
                  <td>{r.attemptNumber}</td>
                  <td>{r.score}%</td>
                  <td>{r.passed ? "Passed" : "Not yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
