import type { QuestionView } from "@jq/shared-types";

export type Answer = { choice?: string; pairs?: Record<string, string>; order?: string[] };

export const isComplete = (q: QuestionView, a?: Answer) =>
  q.questionType === "MATCHING"
    ? q.options.filter((o) => o.side === "PROMPT").every((p) => a?.pairs?.[p.key])
    : q.questionType === "ORDERING"
      ? Boolean(
          a?.order &&
          a.order.length === q.options.length &&
          new Set(a.order).size === q.options.length &&
          q.options.every((option) => a.order!.includes(option.key)),
        )
      : Boolean(a?.choice);

interface Props {
  question: QuestionView;
  value?: Answer;
  onChange(a: Answer): void;
}

/** Add new question types here. Native controls keep this keyboard and screen-reader friendly. */
export function QuestionInput({ question, value, onChange }: Props) {
  const media =
    question.media?.mediaType === "IMAGE" ? (
      <img
        className="max-h-80 max-w-full rounded-xl object-contain"
        src={question.media.url}
        alt={question.media.altText}
        loading="lazy"
        decoding="async"
      />
    ) : question.media?.mediaType === "AUDIO" ? (
      <div className="space-y-2 rounded-xl bg-glacier-soft p-3">
        <audio controls preload="none" src={question.media.url} aria-label="Audio question prompt" />
        <p>
          <span className="font-semibold">Transcript: </span>
          {question.media.transcript}
        </p>
      </div>
    ) : null;

  if (question.questionType === "MATCHING") {
    const targets = question.options.filter((o) => o.side === "TARGET");
    const pairs = value?.pairs ?? {};
    return (
      <div className="space-y-3">
        {media}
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
      </div>
    );
  }
  if (question.questionType === "ORDERING") {
    const order = value?.order ?? [];
    return (
      <div className="space-y-3">
        {media}
        <fieldset className="space-y-3">
          <legend className="mb-2 font-semibold">{question.content}</legend>
          {question.options.map((_, index) => (
            <label key={index} className="grid items-center gap-2 sm:grid-cols-[8rem_1fr]">
              <span>Position {index + 1}</span>
              <select
                className="field"
                aria-label={`Position ${index + 1}`}
                value={order[index] ?? ""}
                onChange={(event) => {
                  const next = Array.from({ length: question.options.length }, (_, i) => order[i] ?? "");
                  const duplicateAt = next.findIndex((key, i) => i !== index && key === event.target.value);
                  if (duplicateAt !== -1) next[duplicateAt] = "";
                  next[index] = event.target.value;
                  onChange({ order: next });
                }}
              >
                <option value="">Choose an item…</option>
                {question.options.map((option) => (
                  <option
                    key={option.key}
                    value={option.key}
                    disabled={order.includes(option.key) && order[index] !== option.key}
                  >
                    {option.content}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {media}
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">{question.content}</legend>
        {question.options.map((o) => (
          <label
            key={o.key}
            className="flex min-h-12 items-center gap-3 rounded-xl border border-glacier px-3 has-checked:border-ink has-checked:bg-glacier-soft"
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
    </div>
  );
}
