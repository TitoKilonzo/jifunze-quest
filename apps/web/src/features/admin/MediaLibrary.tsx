import { useState, type FormEvent } from "react";
import type { AdminMediaItem, PaginationMeta } from "@jq/shared-types";
import { ErrorNote, Loading, Pagination, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, uploadFile } from "../../services/api";

interface MediaAsset {
  id: string;
  mediaType: "IMAGE" | "AUDIO";
  sizeBytes: number;
}

const IMAGE_TARGET_BYTES = 300_000;

/** P-02: downscale oversized images toward 300 KB before upload when WebP is supported. */
async function optimizeImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof document === "undefined" || file.size <= IMAGE_TARGET_BYTES) {
    return file;
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDimension = Math.max(img.naturalWidth, img.naturalHeight);
      if (!maxDimension) {
        resolve(file);
        return;
      }
      const maxSizes = [...new Set([1400, 1200, 1000, 800, 600].map((size) => Math.min(size, maxDimension)))];
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      void (async () => {
        let best = file;
        const base = file.name.replace(/\.[^.]+$/, "");
        for (const maxSize of maxSizes) {
          const scale = maxSize / maxDimension;
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          for (const quality of [0.82, 0.68, 0.58]) {
            const blob = await new Promise<Blob | null>((toBlobResolve) =>
              canvas.toBlob(toBlobResolve, "image/webp", quality),
            );
            if (!blob) {
              resolve(best);
              return;
            }
            if (blob.size < best.size) {
              const extension = blob.type === "image/webp" ? "webp" : "png";
              best = new File([blob], `${base}.${extension}`, { type: blob.type });
            }
            if (blob.size <= IMAGE_TARGET_BYTES) {
              resolve(best);
              return;
            }
          }
        }
        resolve(best);
      })().catch(reject);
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

  const storageConfigured = statusData?.configured ?? listData?.configured;
  const storageReady = storageConfigured === true;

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
      const { asset: storedAsset } = await uploadFile<{ asset: MediaAsset }>(
        `/admin/media/uploads/${asset.id}/content`,
        file,
      );
      setAssetId(asset.id);
      const storedSizeKb = Math.max(1, Math.round(storedAsset.sizeBytes / 1024));
      setMessage(
        `Media uploaded (${storedSizeKb} KB stored). Use this ID as mediaAssetId in a curriculum question.${
          mediaType === "IMAGE" && storedAsset.sizeBytes > IMAGE_TARGET_BYTES
            ? " The 300 KB image target could not be reached without more aggressive quality loss."
            : ""
        }`,
      );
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
        Upload private image or audio content for curriculum questions. Images are optimized toward 300 KB and need
        descriptive alt text; audio needs a transcript.
      </p>

      {storageConfigured === false && (
        <p role="status" className="card border-crimson/50 bg-glacier-soft font-semibold">
          Private media storage is not configured on this server. Uploads are disabled until S3 settings are added.
        </p>
      )}

      {storageReady && (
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
              disabled={busy}
              onChange={(event) => setMediaType(event.target.value === "AUDIO" ? "AUDIO" : "IMAGE")}
            >
              <option value="IMAGE">Image</option>
              <option value="AUDIO">Audio</option>
            </select>
          </label>
          <label className="block space-y-1.5 font-semibold">
            <span>File ({mediaType === "IMAGE" ? "maximum 5 MB; optimized toward 300 KB" : "maximum 15 MB"})</span>
            <input
              className="field"
              name="file"
              type="file"
              disabled={busy}
              accept={mediaType === "IMAGE" ? "image/jpeg,image/png,image/webp" : "audio/mpeg,audio/ogg,audio/wav"}
              required
            />
          </label>
          {mediaType === "IMAGE" ? (
            <label className="block space-y-1.5 font-semibold">
              <span>Alternative text</span>
              <textarea className="field min-h-20" name="altText" maxLength={500} disabled={busy} required />
            </label>
          ) : (
            <label className="block space-y-1.5 font-semibold">
              <span>Audio transcript</span>
              <textarea className="field min-h-28" name="transcript" maxLength={10000} disabled={busy} required />
            </label>
          )}
          <button className="btn" disabled={busy}>
            {busy ? "Working…" : "Upload media"}
          </button>
        </form>
      )}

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
