import type { QuestionView } from "@jq/shared-types";

export type Answer = { choice?: string; pairs?: Record<string, string> };

export const isComplete = (q: QuestionView, a?: Answer) =>
  q.questionType === "MATCHING"
    ? q.options.filter((o) => o.side === "PROMPT").every((p) => a?.pairs?.[p.key])
    : Boolean(a?.choice);

interface Props {
  question: QuestionView;
  value?: Answer;
  onChange(a: Answer): void;
}

/** Add new question types here. Native controls keep this keyboard and screen-reader friendly. */
export function QuestionInput({ question, value, onChange }: Props) {
  if (question.questionType === "MATCHING") {
    const targets = question.options.filter((o) => o.side === "TARGET");
    const pairs = value?.pairs ?? {};
    return (
      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold">{question.content}</legend>
        {question.options
          .filter((o) => o.side === "PROMPT")
          .map((p) => (
            <label key={p.key} className="grid items-center gap-2 sm:grid-cols-2">
              <span className="rounded-xl bg-glacier-soft p-3">{p.content}</span>
              <select
                className="field"
                value={pairs[p.key] ?? ""}
                onChange={(e) => {
                  // A target can be used once: choosing it frees any other prompt that had it.
                  const next = Object.fromEntries(
                    Object.entries(pairs).filter(([k, t]) => k !== p.key && t !== e.target.value),
                  );
                  if (e.target.value) next[p.key] = e.target.value;
                  onChange({ pairs: next });
                }}
              >
                <option value="">Choose…</option>
                {targets.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.content}
                  </option>
                ))}
              </select>
            </label>
          ))}
      </fieldset>
    );
  }
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-semibold">{question.content}</legend>
      {question.options.map((o) => (
        <label
          key={o.key}
          className="flex min-h-11 items-center gap-3 rounded-xl border border-glacier px-3 has-checked:border-ink has-checked:bg-glacier-soft"
        >
          <input
            type="radio"
            name={question.id}
            checked={value?.choice === o.key}
            onChange={() => onChange({ choice: o.key })}
          />
          {o.content}
        </label>
      ))}
    </fieldset>
  );
}
