import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface Usage {
  days: number;
  limits: { perUserPerDay: number; platformPerDay: number };
  totalEstimatedCostUsd: number;
  perModel: { model: string; calls: number; tokens: number; estimatedCostUsd: number; priceSet: boolean }[];
}
interface Draft {
  id: string;
  kind: "QUESTIONS" | "SUMMARY";
  status: "DRAFT" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "PUBLISHED";
  createdAt: string;
  promptVersion: string;
  model: string;
  reviews: number;
  target: string;
  summary: string;
  questions: { content: string; options: string[]; correctIndex: number }[];
  publishable: boolean;
}
interface Targets {
  outcomes: { id: string; code: string; description: string; lessons: { id: string; title: string }[] }[];
}
interface PublishResult {
  version: { id: string; name: string; version: string; status: string };
  outcomesChanged: number;
  draftsAdded: number;
  questionsAdded: number;
  skipped: { id: string; label: string }[];
}

const STATUS_LABEL: Record<Draft["status"], string> = {
  DRAFT: "Waiting for review",
  IN_REVIEW: "In review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PUBLISHED: "Added to a version",
};

/** JQ-609: AI usage and cost, draft review, and adding approved questions to a new draft version. */
export function AdminAiManagement() {
  const usage = useApi<Usage>("/admin/ai/usage?days=30");
  const drafts = useApi<{ generations: Draft[] }>("/admin/ai/generations");
  const targets = useApi<Targets>("/admin/ai/targets");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState<PublishResult | null>(null);

  async function run(key: string, work: () => Promise<unknown>, done: string) {
    setBusy(key);
    setMessage("");
    try {
      await work();
      setMessage(done);
      drafts.reload();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const outcomeId = String(form.get("outcomeId") ?? "");
    if (outcomeId)
      void run(
        "generate",
        () => api("/admin/ai/generations", { method: "POST", body: { outcomeId } }),
        "Draft questions saved. Review them below.",
      );
  }
  function summarise(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const lessonId = String(new FormData(e.currentTarget).get("lessonId") ?? "");
    if (lessonId)
      void run(
        "summarise",
        () => api("/admin/ai/lesson-summaries", { method: "POST", body: { lessonId } }),
        "Summary saved. Review it below.",
      );
  }
  function review(id: string, decision: "APPROVED" | "REJECTED") {
    void run(
      id,
      () => api(`/admin/ai/generations/${id}/review`, { method: "POST", body: { decision } }),
      `Draft ${decision.toLowerCase()}.`,
    );
  }
  function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const version = String(new FormData(e.currentTarget).get("version") ?? "").trim();
    if (!version) return;
    void run(
      "publish",
      async () => setResult(await api<PublishResult>("/admin/ai/publish", { method: "POST", body: { version } })),
      "A new draft version was created.",
    );
  }

  const approvedReady = drafts.data?.generations.filter((d) => d.status === "APPROVED" && d.publishable).length ?? 0;

  return (
    <div className="space-y-4">
      <Title>AI management</Title>
      <p className="card">
        AI output is always a draft. Nothing here reaches learners: approved questions go into a new draft curriculum
        version, and every lesson in it must be approved before it can be published.
      </p>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}

      <section className="card space-y-2" aria-labelledby="usage-h">
        <h2 id="usage-h" className="card-head font-bold">
          Use and cost, last 30 days
        </h2>
        {usage.error ? (
          <ErrorNote message={usage.error} onRetry={usage.reload} />
        ) : !usage.data ? (
          <Loading />
        ) : (
          <>
            <p className="text-sm">
              Daily limits: {usage.data.limits.perUserPerDay} requests per person, {usage.data.limits.platformPerDay}{" "}
              for the whole platform. Estimated cost: ${usage.data.totalEstimatedCostUsd.toFixed(4)}.
            </p>
            {usage.data.perModel.length === 0 ? (
              <p>No AI calls yet.</p>
            ) : (
              <table className="w-full text-left">
                <caption className="sr-only">AI calls, tokens and estimated cost for each model</caption>
                <thead>
                  <tr>
                    <th scope="col">Model</th>
                    <th scope="col">Calls</th>
                    <th scope="col">Tokens</th>
                    <th scope="col">Estimated cost (USD)</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.data.perModel.map((m) => (
                    <tr key={m.model}>
                      <th scope="row">{m.model}</th>
                      <td>{m.calls}</td>
                      <td>{m.tokens}</td>
                      <td>{m.priceSet ? m.estimatedCostUsd.toFixed(4) : "No price set"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </section>

      <section className="card space-y-3" aria-labelledby="make-h">
        <h2 id="make-h" className="card-head font-bold">
          Make a draft
        </h2>
        {targets.error ? (
          <ErrorNote message={targets.error} onRetry={targets.reload} />
        ) : !targets.data ? (
          <Loading />
        ) : targets.data.outcomes.length === 0 ? (
          <p>No published curriculum yet.</p>
        ) : (
          <>
            <form onSubmit={generate} className="space-y-2">
              <label className="block">
                <span>Learning outcome</span>
                <select className="field" name="outcomeId" required>
                  {targets.data.outcomes.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.code}: {o.description.slice(0, 80)}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn" disabled={busy === "generate"}>
                {busy === "generate" ? "Working..." : "Draft practice questions"}
              </button>
            </form>
            <form onSubmit={summarise} className="space-y-2">
              <label className="block">
                <span>Lesson</span>
                <select className="field" name="lessonId" required>
                  {targets.data.outcomes.flatMap((o) =>
                    o.lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {o.code}: {l.title}
                      </option>
                    )),
                  )}
                </select>
              </label>
              <button className="btn" disabled={busy === "summarise"}>
                {busy === "summarise" ? "Working..." : "Draft a lesson summary"}
              </button>
            </form>
          </>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="drafts-h">
        <h2 id="drafts-h" className="text-xl font-bold">
          Drafts
        </h2>
        {drafts.error ? (
          <ErrorNote message={drafts.error} onRetry={drafts.reload} />
        ) : !drafts.data ? (
          <Loading />
        ) : drafts.data.generations.length === 0 ? (
          <EmptyNote title="No drafts yet">Make a draft above, then review it here.</EmptyNote>
        ) : (
          drafts.data.generations.map((d) => (
            <article key={d.id} className="card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold">{d.kind === "QUESTIONS" ? "Practice questions" : "Lesson summary"}</h3>
                <span className="font-semibold">{STATUS_LABEL[d.status]}</span>
              </div>
              <p className="text-sm">
                {d.target} · {d.model} · {d.promptVersion} · {new Date(d.createdAt).toLocaleString()}
              </p>
              {d.kind === "SUMMARY" ? (
                <p className="whitespace-pre-wrap">{d.summary}</p>
              ) : (
                <ol className="list-decimal space-y-2 pl-6">
                  {d.questions.map((q, i) => (
                    <li key={i}>
                      <p>{q.content}</p>
                      <ul className="pl-4">
                        {q.options.map((o, j) => (
                          <li key={j}>
                            {o}
                            {j === q.correctIndex && <strong> (correct answer)</strong>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              )}
              {d.kind === "QUESTIONS" && !d.publishable && d.status === "APPROVED" && (
                <p className="text-sm">
                  This draft cannot be added to a curriculum (for example, it is test output from the mock provider).
                </p>
              )}
              {(d.status === "DRAFT" || d.status === "IN_REVIEW") && (
                <div className="flex flex-wrap gap-2">
                  <button className="btn" disabled={busy === d.id} onClick={() => review(d.id, "APPROVED")}>
                    Approve
                  </button>
                  <button
                    className="min-h-11 rounded-xl border-2 border-glacier px-4 font-semibold"
                    disabled={busy === d.id}
                    onClick={() => review(d.id, "REJECTED")}
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </section>

      <section className="card space-y-3" aria-labelledby="pub-h">
        <h2 id="pub-h" className="card-head font-bold">
          Add approved questions to a new draft version
        </h2>
        <p>
          {approvedReady} approved question {approvedReady === 1 ? "draft is" : "drafts are"} ready. This copies the
          published curriculum into a new draft version and adds the questions as a practice activity. Lessons that
          change need approving again under{" "}
          <Link className="underline font-semibold" to="/admin/content">
            Content approval
          </Link>
          , then publish the version under{" "}
          <Link className="underline font-semibold" to="/admin/curriculum">
            Curriculum
          </Link>
          . Lesson summaries are for reading and are not added to lessons.
        </p>
        <form onSubmit={publish} className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span>New version number</span>
            <input className="field" name="version" required maxLength={40} placeholder="for example 2026.2" />
          </label>
          <button className="btn" disabled={busy === "publish" || approvedReady === 0}>
            {busy === "publish" ? "Working..." : "Create draft version"}
          </button>
        </form>
        {result && (
          <div role="status" className="space-y-1">
            <p>
              Created draft {result.version.name} {result.version.version}: {result.questionsAdded} questions added to{" "}
              {result.outcomesChanged} outcomes from {result.draftsAdded} drafts.
            </p>
            {result.skipped.length > 0 && (
              <>
                <p className="font-semibold">Not added:</p>
                <ul className="list-disc pl-6">
                  {result.skipped.map((s) => (
                    <li key={s.id}>{s.label}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
