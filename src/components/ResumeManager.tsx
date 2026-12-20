import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { publishResume, updateResumeReference, validateResume } from "../content/resumeManagement";
import { useSignedMediaUrl } from "../content/useSignedMediaUrl";

type Props = { mediaId: string; legacyUrl: string; onChanged: (id: string | null) => void };
export function ResumeManager({ mediaId, legacyUrl, onChanged }: Props) {
  const operation = useRef(false);
  const selection = useRef(0);
  const [file, setFile] = useState<File | null>(null),
    [preview, setPreview] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false),
    [metadata, setMetadata] = useState<{ storage_path: string; updated_at: string } | null>(null);
  const url = useSignedMediaUrl(mediaId || undefined) || (!mediaId ? legacyUrl : "");
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const object = URL.createObjectURL(file);
    setPreview(object);
    return () => URL.revokeObjectURL(object);
  }, [file]);
  useEffect(() => {
    setMetadata(null);
    if (!mediaId) return;
    let current = true;
    void supabase!
      .from("media_assets")
      .select("storage_path,updated_at")
      .eq("id", mediaId)
      .maybeSingle()
      .then(({ data }) => {
        if (current) setMetadata(data);
      });
    return () => {
      current = false;
    };
  }, [mediaId]);
  async function select(next: File | undefined) {
    if (!next) return;
    const current = ++selection.current;
    setFile(null);
    try {
      await validateResume(next);
      if (selection.current !== current) return;
      setFile(next);
      setMessage("Ready to publish. The current resume remains active.");
    } catch (e) {
      if (selection.current !== current) return;
      setMessage(e instanceof Error ? e.message : "Invalid PDF.");
    }
  }
  async function publish() {
    if (!file || operation.current) return;
    operation.current = true;
    setBusy(true);
    try {
      const id = await publishResume(supabase!, file, setMessage);
      onChanged(id);
      setFile(null);
      setMessage("Resume published.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Publication failed. Please retry.");
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }
  async function remove() {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    try {
      await updateResumeReference(supabase!, null);
      onChanged(null);
      setConfirm(false);
      setMessage("Resume removed from the profile.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Removal failed.");
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }
  const filename =
    metadata?.storage_path?.split("/").pop() ||
    (legacyUrl ? decodeURIComponent(legacyUrl.split("?")[0].split("/").pop() || "") : "");
  return (
    <div className="md:col-span-2 rounded-lg border border-slate-300 p-4 space-y-3">
      <h3 className="font-semibold">Resume PDF</h3>
      {mediaId || legacyUrl ? (
        <div>
          <p>PDF · {filename || "Current resume"} · Published</p>
          {metadata?.updated_at && (
            <p className="text-sm text-slate-600">
              Updated {new Date(metadata.updated_at).toLocaleDateString()}
            </p>
          )}
          {url && (
            <div className="flex gap-4">
              <a className="underline" href={url} target="_blank" rel="noreferrer">
                Preview PDF
              </a>
              <a className="underline" href={url} download>
                Download
              </a>
            </div>
          )}
          {!confirm ? (
            <button
              type="button"
              className="underline text-red-700"
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              Remove PDF
            </button>
          ) : (
            <div>
              <p>Remove the active resume from the profile?</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove()}
                className="underline text-red-700"
              >
                Confirm removal
              </button>{" "}
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirm(false)}
                className="underline"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      ) : (
        <p>No resume PDF assigned.</p>
      )}
      <label
        className="block rounded border border-dashed border-slate-400 p-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!busy) void select(e.dataTransfer.files[0]);
        }}
      >
        Choose or drop a PDF (maximum 50 MiB)
        <input
          type="file"
          accept=".pdf,application/pdf"
          disabled={busy}
          className="block mt-2 w-full"
          onChange={(e) => {
            void select(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {file && (
        <div>
          <p>
            {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MiB
          </p>
          <a className="underline" href={preview} target="_blank" rel="noreferrer">
            Preview selected PDF
          </a>
          <div className="flex gap-3 mt-2">
            <button
              type="button"
              className="rounded bg-indigo-700 text-white px-3 py-2 disabled:opacity-50"
              disabled={busy}
              onClick={() => void publish()}
            >
              {busy ? "Publishing…" : "Publish PDF"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="underline"
              onClick={() => {
                setFile(null);
                setMessage("Replacement cancelled.");
              }}
            >
              Cancel replacement
            </button>
          </div>
        </div>
      )}
      <p role="status" className="text-sm text-slate-700">
        {message}
      </p>
    </div>
  );
}
