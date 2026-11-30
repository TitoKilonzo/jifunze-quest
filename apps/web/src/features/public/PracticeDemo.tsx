import { useState, type FormEvent } from "react";

/**
 * A taste of the platform for visitors. These samples are public and checked in the browser,
 * so they must never be copied from real assessments. Nothing is saved and no XP is given.
 */
const SAMPLES = {
  Hygiene: {
    question: "What do we use to brush our teeth?",
    options: ["A comb", "A toothbrush", "A towel"],
    correct: 1,
  },
  Numbers: { question: "What is 4 + 3?", options: ["6", "7", "8"], correct: 1 },
  English: { question: "Which word names an animal?", options: ["Run", "Blue", "Goat"], correct: 2 },
};
type Topic = keyof typeof SAMPLES;

export function PracticeDemo() {
  const [topic, setTopic] = useState<Topic | "">("");
  const [choice, setChoice] = useState("");
  const [checked, setChecked] = useState(false);
  const sample = topic ? SAMPLES[topic] : null;

  function check(e: FormEvent) {
    e.preventDefault();
    setChecked(true);
  }
  return (
    <section id="practice" className="card">
      <div className="card-head">
        <h2 className="text-xl font-bold">Try a practice question</h2>
      </div>
      <form onSubmit={check} className="space-y-3">
        <label className="block">
          <span className="font-semibold">Topic</span>
          <select
            className="field"
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value as Topic | "");
              setChoice("");
              setChecked(false);
            }}
          >
            <option value="">Choose a topic…</option>
            {Object.keys(SAMPLES).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {sample && (
          <>
            <label className="block">
              <span className="font-semibold">{sample.question}</span>
              <select
                className="field"
                value={choice}
                onChange={(e) => {
                  setChoice(e.target.value);
                  setChecked(false);
                }}
              >
                <option value="">Choose your answer…</option>
                {sample.options.map((o, i) => (
                  <option key={o} value={i}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" disabled={!choice}>
              Check answer
            </button>
          </>
        )}
        <p role="status" className={checked ? "rounded-xl bg-glacier-soft p-3 font-bold" : ""}>
          {checked &&
            sample &&
            (Number(choice) === sample.correct ? "★ Correct. Well done!" : "Not yet. Try another answer.")}
        </p>
        <p className="text-sm">Sample questions only. Nothing is saved and no XP is awarded.</p>
      </form>
    </section>
  );
}
