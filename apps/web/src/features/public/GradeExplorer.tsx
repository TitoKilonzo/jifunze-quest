import { useState } from "react";
import { Link } from "react-router-dom";
import type { PublicOutline } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function GradeExplorer() {
  const { data, error, reload } = useApi<PublicOutline>("/public/curriculum");
  const [level, setLevel] = useState("");
  const [areaName, setAreaName] = useState("");
  const grade = data?.grades.find((g) => g.level === Number(level));
  const area = grade?.learningAreas.find((a) => a.name === areaName);

  return (
    <section id="grades" className="card">
      <div className="card-head">
        <h2 className="text-xl font-bold">Browse grades and subjects</h2>
      </div>
      {error ? (
        <div role="alert">
          <p>⚠ We could not load the subject list.</p>
          <button className="btn mt-2" onClick={reload}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status">Loading subjects…</p>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="font-semibold">Grade</span>
              <select
                className="field"
                value={level}
                onChange={(e) => {
                  setLevel(e.target.value);
                  setAreaName("");
                }}
              >
                <option value="">Choose a grade…</option>
                {GRADES.map((n) => (
                  <option key={n} value={n}>
                    Grade {n}
                    {data.grades.some((g) => g.level === n) ? "" : " (no lessons yet)"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="font-semibold">Subject</span>
              <select
                className="field"
                value={areaName}
                disabled={!grade}
                onChange={(e) => setAreaName(e.target.value)}
              >
                <option value="">Choose a subject…</option>
                {grade?.learningAreas.map((a) => (
                  <option key={a.name}>{a.name}</option>
                ))}
              </select>
            </label>
          </div>
          <div aria-live="polite">
            {level && !grade && <p>Lessons for Grade {level} have not been published yet.</p>}
            {area && (
              <div className="rounded-xl bg-glacier-soft p-3">
                <p className="font-bold">
                  Grade {level}: {area.name}
                </p>
                <ul className="list-inside list-disc">
                  {area.topics.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <p className="mt-2">
                  <Link className="font-semibold underline" to="/auth/sign-in">
                    Sign in to open lessons
                  </Link>
                </p>
              </div>
            )}
          </div>
          {data.sourceNote?.startsWith("DEMO") && <p className="text-sm">{data.sourceNote}</p>}
        </div>
      )}
    </section>
  );
}
