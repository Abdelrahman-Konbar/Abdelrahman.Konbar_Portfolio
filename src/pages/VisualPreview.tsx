import { useCallback, useEffect, useMemo, useState } from "react";
import { CaseStudy } from "./CaseStudy";
import { MasarCustomPreview } from "./MasarCustomPreview";
import { editableMasarCustomContent as masarCustomContent } from "../content/masarCustomPreview";
import { PrivateMediaProvider } from "../content/useSignedMediaUrl";
import {
  isVisualSnapshot,
  projectFromVisualSnapshot,
  visualMediaIds,
  type VisualCaseStudySnapshot,
} from "../content/visualCaseStudy";
import type { MediaAsset } from "../content/types";
import type { Project } from "../data/projects";
import { supabase } from "../lib/supabase";

type PreviewMessage = {
  type: "visual-cms-preview";
  snapshot: VisualCaseStudySnapshot;
  base: Project;
};

/** An actual narrow viewport, with owner authorization before any draft is received. */
export function VisualPreview() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [document, setDocument] = useState<PreviewMessage | null>(null);
  const [signed, setSigned] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!supabase || window.parent === window) {
      setAuthorized(false);
      return;
    }
    let active = true;
    void supabase.auth.getUser().then(async ({ data, error }) => {
      if (error || !data.user) {
        if (active) setAuthorized(false);
        return;
      }
      const owner = await supabase!
        .from("admin_users")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();
      if (active) setAuthorized(!owner.error && Boolean(owner.data));
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!authorized) return;
    const receive = (event: MessageEvent<PreviewMessage>) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== window.parent ||
        event.data?.type !== "visual-cms-preview"
      )
        return;
      const { snapshot, base } = event.data;
      if (!isVisualSnapshot(snapshot) || !base || snapshot.projectId !== base.id) return;
      setDocument({ type: "visual-cms-preview", snapshot, base });
    };
    window.addEventListener("message", receive);
    window.parent.postMessage({ type: "visual-cms-ready" }, window.location.origin);
    return () => window.removeEventListener("message", receive);
  }, [authorized]);
  const resolve = useCallback(async (id: string) => {
    if (!supabase) return "";
    const { data: row, error } = await supabase
      .from("media_assets")
      .select("bucket,storage_path")
      .eq("id", id)
      .single();
    if (error || !row) return "";
    const signedUrl = await supabase.storage
      .from(row.bucket)
      .createSignedUrl(row.storage_path, 300);
    return signedUrl.error ? "" : signedUrl.data.signedUrl;
  }, []);
  useEffect(() => {
    const snapshot = document?.snapshot;
    if (!snapshot) return;
    let active = true;
    const refresh = () =>
      void Promise.all(
        visualMediaIds(snapshot).map(async (id) => [id, await resolve(id)] as const),
      ).then((entries) => {
        if (active) setSigned(Object.fromEntries(entries));
      });
    refresh();
    const timer = window.setInterval(refresh, 240_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [document, resolve]);
  const project = useMemo(() => {
    if (!document) return null;
    const clone = structuredClone(document.snapshot);
    const withUrl = (asset?: MediaAsset) =>
      asset ? { ...asset, url: signed[asset.id] ?? "" } : undefined;
    clone.media.cover = withUrl(clone.media.cover);
    clone.media.gallery = clone.media.gallery.map((asset) => withUrl(asset)!);
    return projectFromVisualSnapshot(document.base, clone);
  }, [document, signed]);
  if (authorized === null)
    return (
      <p role="status" className="p-5">
        Checking owner access to private preview…
      </p>
    );
  if (!authorized)
    return (
      <p role="alert" className="p-5">
        Private preview requires an authorized owner session.
      </p>
    );
  if (!project)
    return (
      <p role="status" className="p-5">
        Waiting for draft preview…
      </p>
    );
  return (
    <PrivateMediaProvider resolve={resolve}>
      {project.id === "project-masar" ? (
        <MasarCustomPreview
          content={document?.snapshot.caseStudy.customMasar ?? masarCustomContent}
          project={project}
        />
      ) : (
        <CaseStudy project={project} />
      )}
    </PrivateMediaProvider>
  );
}
