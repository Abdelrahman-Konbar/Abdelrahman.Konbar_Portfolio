import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { CaseStudy, type CaseStudyVisualEditor } from "./CaseStudy";
import { MasarCustomPreview } from "./MasarCustomPreview";
import { editableMasarCustomContent as masarCustomContent } from "../content/masarCustomPreview";
import { PrivateMediaProvider } from "../content/useSignedMediaUrl";
import { supabaseContentRepository } from "../content/supabaseRepository";
import {
  isVisualSnapshot,
  projectFromVisualSnapshot,
  snapshotFromProject,
  validateVisualSnapshot,
  visualMediaIds,
  type VisualCaseStudySnapshot,
} from "../content/visualCaseStudy";
import {
  blankDecision,
  changeInlineText,
  commitEdit,
  editField,
  redoEdit,
  stageMasarHumanFeedback,
  replaceVisualMedia,
  startHistory,
  undoEdit,
  withMasarMediaAssignments,
  type EditHistory,
} from "../content/visualCaseStudyEditor";
import type { MediaAsset } from "../content/types";
import type { Decision, Project } from "../data/projects";
import { supabase } from "../lib/supabase";
import "./AdminVisual.css";

type Row = Record<string, any>;
type Version = {
  id: string;
  revision: number;
  status: "draft" | "published";
  snapshot: VisualCaseStudySnapshot;
  updated_at: string;
  published_at?: string;
};
const control =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-indigo-500";
const button =
  "rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-45";
const label = "block text-xs font-semibold uppercase tracking-wide text-slate-600";

function errorMessage(cause: unknown, fallback: string): string {
  if (cause && typeof cause === "object" && "message" in cause && typeof cause.message === "string")
    return cause.message;
  return fallback;
}

function baseFromRow(row: Row): Project {
  return {
    id: String(row.id),
    slug: String(row.slug),
    status: row.status ?? "draft",
    order: Number(row.display_order ?? 0),
    name: row.name ?? "",
    nameAlt: row.name_alt ?? undefined,
    index: row.project_index ?? "",
    category: row.category ?? "",
    kind: row.kind ?? "",
    tagline: row.tagline ?? "",
    description: row.description ?? "",
    focus: Array.isArray(row.focus) ? row.focus : [],
    contribution: Array.isArray(row.contribution) ? row.contribution : [],
    atmosphere: row.atmosphere ?? "architectural",
    featured: Boolean(row.featured),
    media: { gallery: [] },
    caseStudy: {},
  };
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await supabase!.auth.signInWithPassword({ email, password });
      if (result.error) setError(result.error.message);
    } catch (cause) {
      setError(errorMessage(cause, "Sign-in failed."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-h-screen place-items-center bg-slate-100 p-5 text-slate-950">
      <form
        className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow"
        onSubmit={submit}
        aria-busy={busy}
      >
        <h1 className="text-2xl font-semibold">Visual CMS sign in</h1>
        <label className={label} htmlFor="visual-email">
          Email
          <input
            id="visual-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className={`mt-2 w-full ${control}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={label} htmlFor="visual-password">
          Password
          <input
            id="visual-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={`mt-2 w-full ${control}`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button className={button} disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

export function AdminVisual() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [owner, setOwner] = useState<boolean | null>(null);
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const subscription = supabase.auth.onAuthStateChange((_event, next) => setSession(next)).data
      .subscription;
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!supabase || !session) {
      setOwner(null);
      return;
    }
    let active = true;
    void supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (active) setOwner(!error && Boolean(data));
      });
    return () => {
      active = false;
    };
  }, [session]);
  if (!supabase)
    return (
      <div role="alert" className="p-8">
        Supabase is not configured.
      </div>
    );
  if (session === undefined)
    return (
      <div role="status" className="p-8">
        Restoring session…
      </div>
    );
  if (!session) return <Login />;
  if (owner === null)
    return (
      <div role="status" className="p-8">
        Checking owner authorization…
      </div>
    );
  if (!owner)
    return (
      <div role="alert" className="p-8">
        This account is not authorized.{" "}
        <button className={button} onClick={() => void supabase!.auth.signOut()}>
          Sign out
        </button>
      </div>
    );
  return <VisualWorkspace session={session} />;
}

function VisualWorkspace({ session }: { session: Session }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [projectId, setProjectId] = useState("");
  const [base, setBase] = useState<Project | null>(null);
  const [history, setHistory] = useState<EditHistory | null>(null);
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState<Version | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [media, setMedia] = useState<Row[]>([]);
  const [signed, setSigned] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const previewFrame = useRef<HTMLIFrameElement>(null);
  const loadSequence = useRef(0);
  const [previewReady, setPreviewReady] = useState(false);
  const current = history?.present;
  const dirty = Boolean(current && JSON.stringify(current) !== saved);

  useEffect(() => {
    let active = true;
    void supabase!
      .from("projects")
      .select("*")
      .order("display_order")
      .then(({ data, error: loadError }) => {
        if (!active) return;
        if (loadError) setError(loadError.message);
        else {
          setRows(data ?? []);
          if (data?.length) setProjectId((id) => id || String(data[0].id));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadMedia = useCallback(async () => {
    const { data, error: loadError } = await supabase!
      .from("media_assets")
      .select("id,bucket,storage_path,media_type,alt_text,caption,is_public")
      .order("created_at", { ascending: false });
    if (loadError) throw loadError;
    setMedia(data ?? []);
  }, []);

  const loadProject = useCallback(
    async (id: string) => {
      const row = rows.find((item) => item.id === id);
      if (!row) return;
      const request = ++loadSequence.current;
      setBusy(true);
      setError("");
      setNotice("");
      setHistory(null);
      setDraft(null);
      setVersions([]);
      setSelected(null);
      try {
        let source: Project | undefined;
        if (row.status === "published") {
          if (!supabaseContentRepository)
            throw new Error(
              "Published content source is unavailable. Editing is paused to protect the current page.",
            );
          const result = await supabaseContentRepository.getProjectBySlug(String(row.slug));
          if (request !== loadSequence.current) return;
          if (result.state !== "ready")
            throw new Error(
              "Published project content could not be loaded. Editing is paused to protect the current page.",
            );
          source = result.data;
        }
        source ??= baseFromRow(row);
        const { data: versionRows, error: loadError } = await supabase!
          .from("case_study_versions")
          .select("id,revision,status,snapshot,updated_at,published_at")
          .eq("project_id", id)
          .order("revision", { ascending: false });
        if (loadError) throw loadError;
        if (request !== loadSequence.current) return;
        const valid = (versionRows ?? []).filter(
          (item) => isVisualSnapshot(item.snapshot) && item.snapshot.projectId === id,
        ) as Version[];
        if ((versionRows ?? []).length !== valid.length)
          throw new Error("A saved version has an invalid structure. Editing is paused.");
        const existingDraft = valid.find((item) => item.status === "draft") ?? null;
        const snapshot =
          existingDraft?.snapshot ??
          valid.find((item) => item.status === "published")?.snapshot ??
          snapshotFromProject(source);
        await loadMedia();
        if (request !== loadSequence.current) return;
        setBase(source);
        setDraft(existingDraft);
        setVersions(valid);
        setHistory(startHistory(snapshot));
        setSaved(JSON.stringify(snapshot));
      } catch (cause) {
        if (request === loadSequence.current)
          setError(errorMessage(cause, "Unable to load the case study."));
      } finally {
        if (request === loadSequence.current) setBusy(false);
      }
    },
    [rows, loadMedia],
  );

  useEffect(() => {
    if (projectId && rows.length) void loadProject(projectId);
  }, [projectId, rows, loadProject]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "z" ||
        (event.target instanceof Element &&
          event.target.closest("input,textarea,[contenteditable]"))
      )
        return;
      event.preventDefault();
      setHistory((currentHistory) =>
        currentHistory
          ? event.shiftKey
            ? redoEdit(currentHistory)
            : undoEdit(currentHistory)
          : currentHistory,
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const edit = (next: VisualCaseStudySnapshot) =>
    setHistory((previous) => {
      if (!previous) return previous;
      return commitEdit(previous, withMasarMediaAssignments(previous.present, next));
    });
  const change = (field: string, value: unknown) => {
    if (current) {
      const source =
        field.startsWith("caseStudy.customMasar.") && !current.caseStudy.customMasar
          ? editField(current, "caseStudy.customMasar", structuredClone(masarCustomContent))
          : current;
      edit(editField(source, field, value));
    }
  };
  const resolvePrivate = useCallback(
    async (id: string) => {
      const row = media.find((item) => item.id === id);
      if (!row) return "";
      const { data, error: signError } = await supabase!.storage
        .from(row.bucket)
        .createSignedUrl(row.storage_path, 300);
      if (signError) throw signError;
      return data.signedUrl;
    },
    [media],
  );
  useEffect(() => {
    if (!current) return;
    let active = true;
    const refresh = () =>
      void Promise.all(
        visualMediaIds(current).map(async (id) => [id, await resolvePrivate(id)] as const),
      )
        .then((entries) => {
          if (active) setSigned(Object.fromEntries(entries));
        })
        .catch((cause) => {
          if (active) setError(errorMessage(cause, "Private media could not be signed."));
        });
    refresh();
    const timer = window.setInterval(refresh, 240_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [current, resolvePrivate]);

  const canvasProject = useMemo(() => {
    if (!base || !current) return null;
    const mediaUrl = (asset?: MediaAsset) =>
      asset ? { ...asset, url: signed[asset.id] ?? "" } : undefined;
    const snapshot = structuredClone(current);
    snapshot.media.cover = mediaUrl(snapshot.media.cover);
    snapshot.media.gallery = snapshot.media.gallery.map((item) => mediaUrl(item)!);
    return projectFromVisualSnapshot(base, snapshot);
  }, [base, current, signed]);
  useEffect(() => {
    if (mode !== "preview") {
      setPreviewReady(false);
      return;
    }
    const receive = (event: MessageEvent<{ type?: string }>) => {
      if (
        event.origin === window.location.origin &&
        event.source === previewFrame.current?.contentWindow &&
        event.data?.type === "visual-cms-ready"
      )
        setPreviewReady(true);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [mode]);
  useEffect(() => {
    if (mode === "preview" && previewReady && current && base)
      previewFrame.current?.contentWindow?.postMessage(
        { type: "visual-cms-preview", snapshot: current, base },
        window.location.origin,
      );
  }, [mode, previewReady, current, base]);

  const visualEditor: CaseStudyVisualEditor = {
    selected,
    select: setSelected,
    changeText: (field, text) => {
      if (current) edit(changeInlineText(current, field, text));
    },
  };

  async function saveDraft(): Promise<string | null> {
    if (!current || !base || busy) return null;
    setBusy(true);
    setError("");
    setNotice("Saving draft…");
    try {
      if (current.projectId !== base.id)
        throw new Error("Project identity changed. Reload before saving.");
      let id = draft?.id;
      let updated = draft?.updated_at;
      if (id) {
        const { data, error: saveError } = await supabase!
          .from("case_study_versions")
          .update({ snapshot: current })
          .eq("id", id)
          .eq("updated_at", updated)
          .eq("status", "draft")
          .select("id,updated_at")
          .maybeSingle();
        if (saveError) throw saveError;
        if (!data)
          throw new Error("Draft changed in another session. Reload to avoid overwriting it.");
        updated = data.updated_at;
      } else {
        const { data, error: saveError } = await supabase!
          .from("case_study_versions")
          .insert({
            project_id: base.id,
            revision: 0,
            status: "draft",
            snapshot: current,
            created_by: session.user.id,
          })
          .select("id,updated_at")
          .single();
        if (saveError) throw saveError;
        id = data.id;
        updated = data.updated_at;
      }
      setDraft({ id: id!, updated_at: updated!, revision: 0, status: "draft", snapshot: current });
      setSaved(JSON.stringify(current));
      setNotice("Draft saved. The public page is unchanged.");
      return id!;
    } catch (cause) {
      setError(errorMessage(cause, "Draft could not be saved."));
      setNotice("");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function publish(sourceId?: string) {
    if (!current || !base || busy || (dirty && Boolean(sourceId))) return;
    const legacyExtras =
      (base.caseStudy.blocks?.length ?? 0) +
      Object.values(base.caseStudy.sectionBlocks ?? {}).reduce(
        (count, blocks) => count + (blocks?.length ?? 0),
        0,
      );
    if (legacyExtras && !sourceId) {
      setError(
        `${legacyExtras} legacy blocks are outside the visual template. Publication is paused so existing public content is not hidden.`,
      );
      return;
    }
    if (base.status !== "published") {
      setError("Publish this project in the existing Admin before publishing its case study.");
      return;
    }
    const errors = sourceId ? [] : validateVisualSnapshot(current);
    if (errors.length) {
      setError(errors.join(" "));
      return;
    }
    if (
      !window.confirm(
        sourceId
          ? "Restore this version as a new published revision?"
          : "Publish the complete case study now?",
      )
    )
      return;
    setBusy(true);
    setError("");
    setNotice("Preparing publication…");
    try {
      let versionId = sourceId ?? draft?.id;
      if (!sourceId && dirty) throw new Error("Save Draft before publishing.");
      if (!versionId) throw new Error("Save Draft before publishing.");
      if (!sourceId) {
        for (const id of visualMediaIds(current)) {
          const item = media.find((row) => row.id === id);
          if (!item) throw new Error(`Referenced media ${id} is unavailable.`);
          if (!item.alt_text?.trim())
            throw new Error(`Image ${id} needs alt text before publishing.`);
          if (!item.is_public) {
            const { error: promoteError } = await supabase!.functions.invoke("promote-media", {
              body: { mediaId: id },
            });
            if (promoteError) throw new Error(`Media promotion failed: ${promoteError.message}`);
          }
        }
      }
      const { error: publishError } = await supabase!.rpc("publish_case_study_version", {
        source_version_id: versionId,
        expected_updated_at: sourceId ? null : draft?.updated_at,
      });
      if (publishError) throw publishError;
      await loadMedia();
      await loadProject(base.id);
      setNotice("Published as one complete version. Refresh the public page to view it.");
    } catch (cause) {
      setError(errorMessage(cause, "Publication failed."));
      setNotice("");
    } finally {
      setBusy(false);
    }
  }

  async function restoreOriginal() {
    if (
      !base ||
      dirty ||
      busy ||
      !window.confirm(
        "Restore the original pre-V2 public case study? Published V2 versions remain in history.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const result = await supabase!.rpc("restore_legacy_case_study", {
        requested_project_id: base.id,
      });
      if (result.error) throw result.error;
      await loadProject(base.id);
      setNotice("Original case study restored. Earlier V2 versions remain available.");
    } catch (cause) {
      setError(errorMessage(cause, "Restore failed."));
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File, field: string) {
    if (
      !["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"].includes(file.type) ||
      file.size > 50 * 1024 * 1024
    ) {
      setError("Choose a JPEG, PNG, WebP, AVIF, or GIF image under 50 MiB.");
      return;
    }
    const alt = window.prompt("Describe this image for accessibility (required):")?.trim();
    if (!alt) {
      setError("Image alt text is required.");
      return;
    }
    setUploading(true);
    setError("");
    setNotice("Uploading private image…");
    const id = crypto.randomUUID();
    const path = `drafts/${id}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    try {
      const { error: storageError } = await supabase!.storage
        .from("portfolio-private")
        .upload(path, file, { contentType: file.type });
      if (storageError) throw storageError;
      const { error: metadataError } = await supabase!.from("media_assets").insert({
        id,
        bucket: "portfolio-private",
        storage_path: path,
        media_type: "image",
        alt_text: alt,
        is_public: false,
      });
      if (metadataError) {
        const cleanup = await supabase!.storage.from("portfolio-private").remove([path]);
        throw new Error(
          `Image metadata could not be saved: ${metadataError.message}. ${cleanup.error ? "The new file needs manual cleanup." : "The new upload was removed."}`,
        );
      }
      if (current) edit(replaceVisualMedia(current, field, { id, type: "image", url: "", alt }));
      await loadMedia();
      setNotice("Image uploaded privately and selected. Save Draft to keep the assignment.");
    } catch (cause) {
      setError(errorMessage(cause, "Upload failed."));
      setNotice("");
    } finally {
      setUploading(false);
    }
  }

  function selectProject(id: string) {
    if (dirty && !window.confirm("Discard unsaved changes and open another project?")) return;
    setProjectId(id);
  }

  return (
    <div className="visual-cms min-h-screen bg-slate-100 text-slate-950">
      <header className="sticky top-0 z-[80] flex flex-wrap items-center gap-3 border-b bg-white px-4 py-3 shadow-sm">
        <strong className="mr-auto">Visual CMS V2 · Case Studies</strong>
        <label className="text-sm" htmlFor="visual-project">
          Project{" "}
          <select
            id="visual-project"
            className={`ml-2 ${control}`}
            value={projectId}
            onChange={(e) => selectProject(e.target.value)}
          >
            {rows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className={button}
          disabled={!current || busy || uploading || !dirty}
          onClick={() => void saveDraft()}
        >
          {busy ? "Working…" : "Save Draft"}
        </button>
        <button
          className={button}
          disabled={!draft || busy || uploading || dirty || base?.status !== "published"}
          onClick={() => void publish()}
        >
          Publish
        </button>
        <button className={control} onClick={() => void supabase!.auth.signOut()}>
          Sign out
        </button>
      </header>
      {base?.status !== "published" && base && (
        <p className="bg-amber-100 px-4 py-2 text-sm text-amber-950">
          This project is not public. You can save and preview its case study; publish the project
          record in the existing Admin before publishing this page.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 border-b bg-white px-4 py-2 text-sm">
        <button className={mode === "edit" ? button : control} onClick={() => setMode("edit")}>
          Edit
        </button>
        <button
          className={mode === "preview" ? button : control}
          onClick={() => setMode("preview")}
        >
          Clean preview
        </button>
        <button
          className={control}
          disabled={!history?.past.length || mode !== "edit"}
          onClick={() => setHistory((h) => (h ? undoEdit(h) : h))}
        >
          Undo
        </button>
        <button
          className={control}
          disabled={!history?.future.length || mode !== "edit"}
          onClick={() => setHistory((h) => (h ? redoEdit(h) : h))}
        >
          Redo
        </button>
        <button
          className={viewport === "desktop" ? button : control}
          onClick={() => setViewport("desktop")}
        >
          Desktop
        </button>
        <button
          className={viewport === "mobile" ? button : control}
          onClick={() => setViewport("mobile")}
        >
          Mobile
        </button>
        <span className="ml-auto font-medium" role="status">
          {dirty ? "Unsaved changes" : draft ? "Draft saved" : "No draft yet"}
        </span>
      </div>
      {notice && (
        <p role="status" className="bg-emerald-100 px-4 py-2 text-sm text-emerald-900">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="bg-red-100 px-4 py-2 text-sm text-red-900">
          {error}
        </p>
      )}
      <div className="flex flex-col items-start gap-4 p-4 lg:flex-row">
        <div
          inert={busy}
          onClickCapture={(event) => {
            if (mode === "edit" && (event.target as Element).closest('a[href^="#/"]')) {
              event.preventDefault();
              setNotice(
                "Page links are disabled while editing. Use Clean preview to inspect the page.",
              );
            }
          }}
          className={`visual-cms-canvas min-w-0 flex-1 overflow-hidden bg-canvas shadow-xl ${viewport === "mobile" ? "mx-auto max-w-[390px]" : ""}`}
        >
          {mode === "preview" ? (
            <iframe
              ref={previewFrame}
              title="Private draft case study preview"
              src="/#/admin-v2-preview"
              className="min-h-[85vh] w-full border-0"
            />
          ) : canvasProject ? (
            <PrivateMediaProvider resolve={resolvePrivate}>
              {canvasProject.id === "project-masar" ? (
                <MasarCustomPreview
                  content={current?.caseStudy.customMasar ?? masarCustomContent}
                  project={canvasProject}
                  editor={visualEditor}
                />
              ) : (
                <CaseStudy project={canvasProject} visualEditor={visualEditor} />
              )}
            </PrivateMediaProvider>
          ) : (
            <p className="p-8" role="status">
              {busy ? "Loading the case study…" : "Select a project to start."}
            </p>
          )}
        </div>
        {mode === "edit" && current && (
          <aside
            inert={busy}
            className={`${selected ? "fixed inset-x-2 bottom-2 z-[70] max-h-[65vh]" : "order-first max-h-[40vh]"} w-auto shrink-0 overflow-y-auto rounded-xl bg-white p-4 shadow lg:sticky lg:top-32 lg:order-last lg:max-h-[calc(100vh-9rem)] lg:w-[min(27rem,35vw)]`}
            aria-label="Visual editor inspector"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Inspector</h2>
              {selected && (
                <button
                  className={`${control} lg:hidden`}
                  onClick={() => setSelected(null)}
                  aria-label="Close inspector"
                >
                  Close
                </button>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Select content on the page to edit it here. Changes stay private until publication.
            </p>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Template field shortcuts">
              {projectId === "project-masar" && !current.caseStudy.customMasar && (
                <button
                  className={button}
                  onClick={() => {
                    const next = editField(
                      current,
                      "caseStudy.customMasar",
                      structuredClone(masarCustomContent),
                    );
                    edit(
                      next.caseStudy.summary?.trim()
                        ? next
                        : editField(next, "caseStudy.summary", masarCustomContent.summary),
                    );
                  }}
                >
                  Stage MASAR custom story
                </button>
              )}
              {projectId === "project-masar" &&
                current.caseStudy.customMasar &&
                !current.caseStudy.customMasar.humanFeedback && (
                  <button
                    className={button}
                    onClick={() => {
                      edit(stageMasarHumanFeedback(current));
                      setNotice(
                        "Human feedback staged in this draft. Save Draft to persist it; the live page is unchanged.",
                      );
                    }}
                  >
                    Stage human feedback update
                  </button>
                )}
              {[
                ["Focus", "project.focus"],
                ["Contributions", "project.contribution"],
                ["Notice", "caseStudy.noticeText"],
                ["Responsibilities", "caseStudy.responsibilities"],
                ["Outcomes", "caseStudy.outcomes"],
              ].map(([title, field]) => (
                <button key={field} className={control} onClick={() => setSelected(field)}>
                  {title}
                </button>
              ))}
            </div>
            {selected ? (
              <Inspector
                snapshot={current}
                field={selected}
                media={media}
                signed={signed}
                onChange={change}
                onSnapshot={edit}
                onUpload={upload}
                uploading={uploading}
              />
            ) : (
              <p className="mt-5 text-sm text-slate-600">
                Choose a title, paragraph, image, Decision Explorer, or comparison on the canvas.
              </p>
            )}
            <div className="mt-8 border-t pt-4">
              <h3 className="font-semibold">Version history</h3>
              <p className="text-xs text-slate-600">
                Restore creates a new published revision; earlier versions remain available.
              </p>
              {versions
                .filter((v) => v.status === "published")
                .map((v) => (
                  <div
                    key={v.id}
                    className="mt-2 flex items-center justify-between gap-2 rounded border p-2 text-sm"
                  >
                    <span>Revision {v.revision}</span>
                    <button
                      className={control}
                      disabled={busy || dirty}
                      onClick={() => void publish(v.id)}
                    >
                      Restore
                    </button>
                  </div>
                ))}
              {versions.some((v) => v.status === "published") && (
                <button
                  className={`${control} mt-3`}
                  disabled={busy || dirty}
                  onClick={() => void restoreOriginal()}
                >
                  Restore original page
                </button>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function Inspector({
  snapshot,
  field,
  media,
  signed,
  onChange,
  onSnapshot,
  onUpload,
  uploading,
}: {
  snapshot: VisualCaseStudySnapshot;
  field: string;
  media: Row[];
  signed: Record<string, string>;
  onChange: (field: string, value: unknown) => void;
  onSnapshot: (next: VisualCaseStudySnapshot) => void;
  onUpload: (file: File, field: string) => Promise<void>;
  uploading: boolean;
}) {
  const text = (title: string, path: string, value: string) => (
    <label className={`${label} mt-4`}>
      {title}
      <textarea
        className={`mt-1 min-h-20 w-full ${control}`}
        value={value}
        onChange={(e) => onChange(path, e.target.value)}
      />
    </label>
  );
  const imageSlot = (title: string, path: string, selected?: MediaAsset) => (
    <div className="mt-4 rounded-lg border p-3">
      <h4 className="font-medium">{title}</h4>
      {selected?.id && (
        <p className="text-xs text-slate-600">Selected: {selected.alt || selected.id}</p>
      )}
      {selected?.id && signed[selected.id] && (
        <img
          className="mt-2 max-h-44 rounded object-contain"
          src={signed[selected.id]}
          alt={selected.alt}
        />
      )}
      <label className={`${label} mt-2`}>
        Choose existing image
        <select
          className={`mt-1 w-full ${control}`}
          value={selected?.id ?? ""}
          onChange={(e) => {
            const item = media.find((row) => row.id === e.target.value);
            onSnapshot(
              replaceVisualMedia(
                snapshot,
                path,
                item
                  ? {
                      id: item.id,
                      type: "image",
                      url: "",
                      alt: item.alt_text ?? "",
                      caption: item.caption ?? undefined,
                    }
                  : undefined,
              ),
            );
          }}
        >
          <option value="">No image</option>
          {media
            .filter((row) => row.media_type === "image")
            .map((row) => (
              <option key={row.id} value={row.id}>
                {row.alt_text || row.id}
              </option>
            ))}
        </select>
      </label>
      <label className={`${label} mt-2`}>
        Upload private image
        <input
          type="file"
          accept="image/*"
          className="mt-1 block w-full text-sm"
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onUpload(file, path);
            e.target.value = "";
          }}
        />
      </label>
      {selected?.id && (
        <>
          <label className={`${label} mt-2`}>
            Alt text
            <input
              className={`mt-1 w-full ${control}`}
              value={selected.alt}
              onChange={(e) =>
                onSnapshot(replaceVisualMedia(snapshot, path, { ...selected, alt: e.target.value }))
              }
            />
          </label>
          <label className={`${label} mt-2`}>
            Caption
            <input
              className={`mt-1 w-full ${control}`}
              value={selected.caption ?? ""}
              onChange={(e) =>
                onSnapshot(
                  replaceVisualMedia(snapshot, path, { ...selected, caption: e.target.value }),
                )
              }
            />
          </label>
          <button
            className={`${control} mt-2`}
            onClick={() => onSnapshot(replaceVisualMedia(snapshot, path))}
          >
            Remove from draft
          </button>
        </>
      )}
    </div>
  );
  const read = (path: string): any =>
    path.split(".").reduce((value, key) => value?.[key], snapshot as any);
  if (field.startsWith("caseStudy.customMasar.")) {
    const fallback = field
      .replace(/^caseStudy\.customMasar\./, "")
      .split(".")
      .reduce((value: any, key) => value?.[key], masarCustomContent as any);
    return text(
      field.split(".").slice(2).join(" / "),
      field,
      String(read(field) ?? fallback ?? ""),
    );
  }
  if (field === "caseStudy.decisions") {
    const decisions = snapshot.caseStudy.decisions ?? [];
    const updateDecision = (index: number, next: Decision) =>
      onChange(
        "caseStudy.decisions",
        decisions.map((item, i) => (i === index ? next : item)),
      );
    return (
      <div className="mt-4">
        <h3 className="font-semibold">Decision Explorer</h3>
        {decisions.map((decision, index) => (
          <div key={decision.id} className="mt-4 rounded-lg border p-3">
            <p className="font-medium">Decision {index + 1}</p>
            {(["challenge", "context", "rationale", "result"] as const).map((key) =>
              text(
                key === "result" ? "Verified result (required to publish)" : key,
                `caseStudy.decisions.${index}.${key}`,
                decision[key],
              ),
            )}
            <label className={`${label} mt-4`}>
              Constraints, one per line
              <textarea
                className={`mt-1 w-full ${control}`}
                value={decision.constraints.join("\n")}
                onChange={(e) =>
                  updateDecision(index, {
                    ...decision,
                    constraints: e.target.value.split("\n").filter(Boolean),
                  })
                }
              />
            </label>
            <h4 className="mt-4 font-medium">Alternatives</h4>
            {decision.alternatives.map((option, optionIndex) => (
              <div key={optionIndex} className="mt-2 rounded border p-2">
                <label className={label}>
                  Label
                  <input
                    className={`mt-1 w-full ${control}`}
                    value={option.label}
                    onChange={(e) =>
                      updateDecision(index, {
                        ...decision,
                        alternatives: decision.alternatives.map((v, i) =>
                          i === optionIndex ? { ...v, label: e.target.value } : v,
                        ),
                      })
                    }
                  />
                </label>
                <label className={`${label} mt-2`}>
                  Note
                  <textarea
                    className={`mt-1 w-full ${control}`}
                    value={option.note}
                    onChange={(e) =>
                      updateDecision(index, {
                        ...decision,
                        alternatives: decision.alternatives.map((v, i) =>
                          i === optionIndex ? { ...v, note: e.target.value } : v,
                        ),
                      })
                    }
                  />
                </label>
                <label className={`${label} mt-2`}>
                  <input
                    type="radio"
                    name={`chosen-${decision.id}`}
                    checked={decision.chosenIndex === optionIndex}
                    onChange={() =>
                      updateDecision(index, { ...decision, chosenIndex: optionIndex })
                    }
                  />{" "}
                  Chosen alternative
                </label>
                <button
                  className={`${control} mt-2`}
                  disabled={decision.alternatives.length < 2}
                  onClick={() =>
                    updateDecision(index, {
                      ...decision,
                      alternatives: decision.alternatives.filter((_, i) => i !== optionIndex),
                      chosenIndex: Math.max(
                        0,
                        decision.chosenIndex >= optionIndex
                          ? decision.chosenIndex - 1
                          : decision.chosenIndex,
                      ),
                    })
                  }
                >
                  Remove alternative
                </button>
              </div>
            ))}
            <button
              className={`${control} mt-2`}
              onClick={() =>
                updateDecision(index, {
                  ...decision,
                  alternatives: [...decision.alternatives, { label: "", note: "" }],
                })
              }
            >
              Add alternative
            </button>{" "}
            <button
              className={`${control} mt-2`}
              onClick={() =>
                onChange(
                  "caseStudy.decisions",
                  decisions.filter((_, i) => i !== index),
                )
              }
            >
              Remove decision
            </button>
          </div>
        ))}
        <button
          className={`${button} mt-4`}
          onClick={() => onChange("caseStudy.decisions", [...decisions, blankDecision()])}
        >
          Add decision
        </button>
      </div>
    );
  }
  if (field === "caseStudy.comparison")
    return (
      <div className="mt-4">
        <h3 className="font-semibold">Before / After</h3>
        {imageSlot(
          "Before image",
          "caseStudy.comparison.before",
          snapshot.caseStudy.comparison?.before,
        )}
        {imageSlot(
          "After image",
          "caseStudy.comparison.after",
          snapshot.caseStudy.comparison?.after,
        )}
        {text(
          "Before label",
          "caseStudy.comparison.beforeLabel",
          snapshot.caseStudy.comparison?.beforeLabel ?? "",
        )}
        {text(
          "After label",
          "caseStudy.comparison.afterLabel",
          snapshot.caseStudy.comparison?.afterLabel ?? "",
        )}
      </div>
    );
  if (
    field === "project.focus" ||
    field.startsWith("project.focus.") ||
    field === "project.contribution" ||
    field.startsWith("project.contribution.") ||
    field === "caseStudy.responsibilities" ||
    field.startsWith("caseStudy.responsibilities.") ||
    field === "caseStudy.outcomes" ||
    field.startsWith("caseStudy.outcomes.")
  ) {
    field = field.replace(/\.\d+$/, "");
    const items = (read(field) ?? []) as string[];
    return (
      <div className="mt-4">
        <h3 className="font-semibold">{field}</h3>
        {items.map((item, i) => (
          <div key={i} className="mt-2 flex gap-2">
            <input
              className={`min-w-0 flex-1 ${control}`}
              value={item}
              onChange={(e) =>
                onChange(
                  field,
                  items.map((value, j) => (j === i ? e.target.value : value)),
                )
              }
            />
            <button
              className={control}
              onClick={() =>
                onChange(
                  field,
                  items.filter((_, j) => j !== i),
                )
              }
              aria-label={`Remove item ${i + 1}`}
            >
              ×
            </button>
          </div>
        ))}
        <button className={`${button} mt-2`} onClick={() => onChange(field, [...items, ""])}>
          Add item
        </button>
      </div>
    );
  }
  if (
    field.startsWith("media.") ||
    field === "caseStudy.comparison.before" ||
    field === "caseStudy.comparison.after" ||
    field.startsWith("caseStudy.systemMedia.") ||
    field.endsWith("Media") ||
    field === "caseStudy.architectureDiagram"
  )
    return (
      <>
        {imageSlot(field, field, read(field))}
        {field === "caseStudy.architectureDiagram" &&
          text(
            "Diagram description",
            "caseStudy.architectureDiagramDescription",
            snapshot.caseStudy.architectureDiagramDescription ?? "",
          )}
        {field === "caseStudy.engineeringMedia" &&
          text(
            "Image caption",
            "caseStudy.engineeringMediaCaption",
            snapshot.caseStudy.engineeringMediaCaption ?? "",
          )}
      </>
    );
  if (field === "caseStudy.noticeText")
    return (
      <div>
        {text("Notice", field, String(read(field) ?? ""))}
        <label className={`${label} mt-3`}>
          <input
            type="checkbox"
            checked={snapshot.caseStudy.showNotice ?? false}
            onChange={(e) => onChange("caseStudy.showNotice", e.target.checked)}
          />{" "}
          Show notice
        </label>
      </div>
    );
  return (
    <div className="mt-4">
      <h3 className="font-semibold">{field}</h3>
      {text(
        "Content",
        field,
        Array.isArray(read(field)) ? read(field).join(", ") : String(read(field) ?? ""),
      )}
    </div>
  );
}
