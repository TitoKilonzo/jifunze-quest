import { useState, type FormEvent } from "react";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { ErrorNote, Field, Loading, Title } from "../../components/ui";

interface Version {
  id: string;
  name: string;
  version: string;
  status: string;
  sourceNote: string;
}

export function AdminCurriculum() {
  const { data, error, reload } = useApi<{ versions: Version[] }>("/admin/curriculum/versions");
  const [message, setMessage] = useState("");
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [cloneVersion, setCloneVersion] = useState("");
  const [cloneNote, setCloneNote] = useState("");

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
    }, "Imported as a draft. Review lessons in Content approval, then publish.");

  function submitClone(sourceId: string, e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await api(`/admin/curriculum/versions/${sourceId}/clone`, {
        method: "POST",
        body: {
          version: cloneVersion.trim(),
          ...(cloneNote.trim() ? { sourceNote: cloneNote.trim() } : {}),
        },
      });
      setCloningId(null);
      setCloneVersion("");
      setCloneNote("");
    }, "Cloned into a new draft version.");
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <Title>Curriculum versions</Title>
      <p className="card text-sm">
        Sample curriculum v0.1.0 is marked as demo content aligned to CBC strands for review. Clone a version into a new
        draft to update lessons safely without changing past learner records.
      </p>
      <label className="card block space-y-2">
        <span className="block font-bold">Import curriculum (JSON)</span>
        <input
          type="file"
          accept="application/json,.json"
          className="min-h-12"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
            e.target.value = "";
          }}
        />
        <span className="block text-sm">
          Upload image or audio files in Media library and reference each returned mediaAssetId inside your JSON import.
        </span>
      </label>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
      {data.versions.map((v) => (
        <section key={v.id} className="card space-y-3">
          <h2 className="card-head font-bold">
            {v.name} · v{v.version}{" "}
            <span className="ml-2 rounded-lg bg-glacier-soft px-2 py-0.5 text-sm">{v.status}</span>
          </h2>
          <p className="text-sm">{v.sourceNote}</p>
          <div className="flex flex-wrap gap-2">
            {v.status === "DRAFT" && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (window.confirm("Publish this version? The current published version will be archived.")) {
                    void run(() => api(`/admin/curriculum/versions/${v.id}/publish`, { method: "POST" }), "Published.");
                  }
                }}
              >
                Publish
              </button>
            )}
            {v.status !== "ARCHIVED" && (
              <button
                type="button"
                className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
                onClick={() => {
                  if (window.confirm(`Archive ${v.name} v${v.version}?`)) {
                    void run(() => api(`/admin/curriculum/versions/${v.id}/archive`, { method: "POST" }), "Archived.");
                  }
                }}
              >
                Archive
              </button>
            )}
            <button
              type="button"
              className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
              onClick={() => {
                setCloningId(v.id);
                setCloneVersion(`${v.version}-draft`);
                setCloneNote(v.sourceNote);
              }}
            >
              Clone to draft
            </button>
          </div>
          {cloningId === v.id && (
            <form onSubmit={(e) => submitClone(v.id, e)} className="space-y-3 rounded-xl border border-ink p-3">
              <label className="block space-y-1 text-sm font-semibold">
                <span>New version number</span>
                <Field
                  value={cloneVersion}
                  onChange={(e) => setCloneVersion(e.target.value)}
                  placeholder="e.g. 0.2.0"
                  required
                />
              </label>
              <label className="block space-y-1 text-sm font-semibold">
                <span>Source note (optional)</span>
                <Field value={cloneNote} onChange={(e) => setCloneNote(e.target.value)} maxLength={500} />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn">
                  Create draft clone
                </button>
                <button
                  type="button"
                  className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
                  onClick={() => setCloningId(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      ))}
    </div>
  );
}
