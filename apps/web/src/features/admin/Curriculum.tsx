import { useState } from "react";
import { Link } from "react-router-dom";
import type { CurriculumApprovalSummary } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { ErrorNote, Loading, Title } from "../../components/ui";

interface Version {
  id: string;
  name: string;
  version: string;
  status: string;
  sourceNote: string;
  approvalSummary?: CurriculumApprovalSummary;
}

export function AdminCurriculum() {
  const { data, error, reload } = useApi<{ versions: Version[] }>("/admin/curriculum/versions");
  const [message, setMessage] = useState("");

  async function run(work: () => Promise<unknown>, done: string) {
    try {
      await work();
      setMessage(done);
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  const importFile = (file: File) =>
    run(async () => {
      await api("/admin/curriculum/import", { method: "POST", body: JSON.parse(await file.text()) });
    }, "Imported as a draft. Review it, then publish.");

  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <Title>Curriculum versions</Title>
      <label className="card block">
        <span className="mb-2 block font-bold">Import curriculum (JSON)</span>
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
            e.target.value = "";
          }}
        />
        <span className="mt-2 block text-sm">
          Format: prisma/seed/content/grade1-demo.json. Upload image/audio files in Media library and include the
          returned mediaAssetId in the question.
        </span>
      </label>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
      {data.versions.map((v) => (
        <section key={v.id} className="card">
          <h2 className="card-head font-bold">
            {v.name} · v{v.version} <span className="ml-2 rounded-full bg-glacier-soft px-2 text-sm">{v.status}</span>
          </h2>
          <p className="text-sm">{v.sourceNote}</p>
          {v.approvalSummary && (
            <p className="mt-2 text-sm">
              Lesson approvals: {v.approvalSummary.approvedLessons} / {v.approvalSummary.totalLessons} approved
              {v.approvalSummary.pendingLessons > 0 && ` · ${v.approvalSummary.pendingLessons} pending`}
              {v.approvalSummary.rejectedLessons > 0 && ` · ${v.approvalSummary.rejectedLessons} rejected`}
            </p>
          )}
          {v.status === "DRAFT" && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                className="btn"
                disabled={
                  v.approvalSummary !== undefined &&
                  v.approvalSummary.totalLessons > 0 &&
                  v.approvalSummary.approvedLessons < v.approvalSummary.totalLessons
                }
                onClick={() => {
                  if (confirm("Publish this version? The current published version will be archived.")) {
                    void run(() => api(`/admin/curriculum/versions/${v.id}/publish`, { method: "POST" }), "Published.");
                  }
                }}
              >
                Publish
              </button>
              <Link className="underline font-semibold" to="/admin/content">
                Review lessons
              </Link>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
