import { useState, type FormEvent } from "react";
import type { AdminMediaItem, PaginationMeta } from "@jq/shared-types";
import { ErrorNote, Loading, Pagination, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, uploadFile } from "../../services/api";

interface MediaAsset {
  id: string;
  mediaType: "IMAGE" | "AUDIO";
}

/** P-02: downscale oversized uploads to WebP cleanly on client before upload when supported. */
async function optimizeImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof document === "undefined" || file.size < 350_000) {
    return file;
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxWidth = 1400;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size < file.size) {
            const base = file.name.replace(/\.[^.]+$/, "");
            resolve(new File([blob], `${base}.webp`, { type: "image/webp" }));
          } else {
            resolve(file);
          }
        },
        "image/webp",
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export function AdminMediaLibrary() {
  const [page, setPage] = useState(1);
  const { data: statusData } = useApi<{ configured: boolean }>("/admin/media/status");
  const { data: listData, error: listError, reload } = useApi<{
    assets: AdminMediaItem[];
    configured: boolean;
    pagination: PaginationMeta;
  }>(`/admin/media?page=${page}&pageSize=10`);

  const [mediaType, setMediaType] = useState<"IMAGE" | "AUDIO">("IMAGE");
  const [assetId, setAssetId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const storageReady = statusData?.configured ?? listData?.configured ?? true;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!storageReady) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const rawFile = form.get("file");
    if (!(rawFile instanceof File) || !rawFile.size) {
      setError("Choose a media file.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    setAssetId("");
    try {
      const file = mediaType === "IMAGE" ? await optimizeImageIfNeeded(rawFile) : rawFile;
      const metadata =
        mediaType === "IMAGE"
          ? {
              mediaType,
              contentType: file.type,
              sizeBytes: file.size,
              altText: String(form.get("altText")),
            }
          : {
              mediaType,
              contentType: file.type,
              sizeBytes: file.size,
              transcript: String(form.get("transcript")),
            };
      const { asset } = await api<{ asset: MediaAsset }>("/admin/media/uploads", {
        method: "POST",
        body: metadata,
      });
      await uploadFile(`/admin/media/uploads/${asset.id}/content`, file);
      setAssetId(asset.id);
      setMessage("Media uploaded. Use this ID as mediaAssetId in a curriculum question.");
      formElement.reset();
      setMediaType("IMAGE");
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeAsset(id: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/admin/media/${id}`, { method: "DELETE" });
      setMessage("Media asset deleted.");
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Title>Media library</Title>
      <p className="card">
        Upload private image or audio content for curriculum questions. Images need descriptive alt text; audio needs a
        transcript.
      </p>

      {!storageReady && (
        <p role="status" className="card border-crimson/50 bg-glacier-soft font-semibold">
          Private media storage is not configured on this server. Uploads are disabled until S3 settings are added.
        </p>
      )}

      <form className="card space-y-4" onSubmit={submit}>
        {error && <ErrorNote message={error} />}
        {message && (
          <p role="status" className="rounded-xl bg-glacier-soft p-3">
            {message} {assetId && <code className="font-bold">{assetId}</code>}
          </p>
        )}
        <label className="block space-y-1.5 font-semibold">
          <span>Media type</span>
          <select
            className="field"
            name="mediaType"
            value={mediaType}
            disabled={!storageReady || busy}
            onChange={(event) => setMediaType(event.target.value === "AUDIO" ? "AUDIO" : "IMAGE")}
          >
            <option value="IMAGE">Image</option>
            <option value="AUDIO">Audio</option>
          </select>
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>File ({mediaType === "IMAGE" ? "maximum 5 MB" : "maximum 15 MB"})</span>
          <input
            className="field"
            name="file"
            type="file"
            disabled={!storageReady || busy}
            accept={mediaType === "IMAGE" ? "image/jpeg,image/png,image/webp" : "audio/mpeg,audio/ogg,audio/wav"}
            required
          />
        </label>
        {mediaType === "IMAGE" ? (
          <label className="block space-y-1.5 font-semibold">
            <span>Alternative text</span>
            <textarea className="field min-h-20" name="altText" maxLength={500} disabled={!storageReady || busy} required />
          </label>
        ) : (
          <label className="block space-y-1.5 font-semibold">
            <span>Audio transcript</span>
            <textarea
              className="field min-h-28"
              name="transcript"
              maxLength={10000}
              disabled={!storageReady || busy}
              required
            />
          </label>
        )}
        <button className="btn" disabled={!storageReady || busy}>
          {busy ? "Working…" : "Upload media"}
        </button>
      </form>

      <section className="card space-y-3">
        <h2 className="card-head font-bold">Uploaded assets</h2>
        {listError && <ErrorNote message={listError} onRetry={reload} />}
        {!listData && !listError && <Loading />}
        {listData && !listData.assets.length && <p className="text-sm">No uploaded media files yet.</p>}
        {listData && listData.assets.length > 0 && (
          <div className="space-y-2">
            {listData.assets.map((item) => (
              <article
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-glacier p-3 text-sm"
              >
                <div>
                  <p className="font-bold">
                    {item.mediaType} · <code>{item.id}</code> · {item.status}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {Math.max(1, Math.round(item.sizeBytes / 1024))} KB · {item.contentType} ·{" "}
                    {item.questionCount} question{item.questionCount === 1 ? "" : "s"}
                  </p>
                  <p className="mt-1 text-xs">{item.altText ?? item.transcript ?? ""}</p>
                </div>
                <button
                  type="button"
                  className="min-h-12 rounded-xl border border-glacier px-4 text-xs font-semibold disabled:opacity-50"
                  disabled={busy || item.questionCount > 0}
                  onClick={() => void removeAsset(item.id)}
                >
                  {item.questionCount > 0 ? "In use" : "Delete"}
                </button>
              </article>
            ))}
            <Pagination
              page={listData.pagination.page}
              totalPages={listData.pagination.totalPages}
              total={listData.pagination.total}
              onPageChange={setPage}
            />
          </div>
        )}
      </section>
    </div>
  );
}
