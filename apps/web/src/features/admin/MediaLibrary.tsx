import { useState, type FormEvent } from "react";
import { ErrorNote, Title } from "../../components/ui";
import { api, uploadFile } from "../../services/api";

interface MediaAsset {
  id: string;
  mediaType: "IMAGE" | "AUDIO";
}

export function AdminMediaLibrary() {
  const [mediaType, setMediaType] = useState<"IMAGE" | "AUDIO">("IMAGE");
  const [assetId, setAssetId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) {
      setError("Choose a media file.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    setAssetId("");
    try {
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
            accept={mediaType === "IMAGE" ? "image/jpeg,image/png,image/webp" : "audio/mpeg,audio/ogg,audio/wav"}
            required
          />
        </label>
        {mediaType === "IMAGE" ? (
          <label className="block space-y-1.5 font-semibold">
            <span>Alternative text</span>
            <textarea className="field min-h-20" name="altText" maxLength={500} required />
          </label>
        ) : (
          <label className="block space-y-1.5 font-semibold">
            <span>Audio transcript</span>
            <textarea className="field min-h-28" name="transcript" maxLength={10000} required />
          </label>
        )}
        <button className="btn" disabled={busy}>
          {busy ? "Uploading..." : "Upload media"}
        </button>
      </form>
      <p className="text-sm">
        The bucket stays private. Include the returned asset ID as <code>mediaAssetId</code> on an <code>IMAGE</code> or{" "}
        <code>AUDIO</code> question in a curriculum import.
      </p>
    </div>
  );
}
