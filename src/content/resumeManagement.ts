import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_RESUME_SIZE = 50 * 1024 * 1024;
export async function validateResume(file: File) {
  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf"))
    throw new Error("Select a PDF file.");
  if (!file.size || file.size > MAX_RESUME_SIZE)
    throw new Error("PDF must be non-empty and no larger than 50 MiB.");
  const header = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
  if (header !== "%PDF-") throw new Error("This file does not have a valid PDF header.");
}
export async function publishResume(
  client: SupabaseClient,
  file: File,
  progress: (s: string) => void,
) {
  await validateResume(file);
  const id = crypto.randomUUID();
  const path = `drafts/${id}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
  progress("Uploading PDF");
  const up = await client.storage
    .from("portfolio-private")
    .upload(path, file, { contentType: "application/pdf" });
  if (up.error) throw up.error;
  const metadata = await client
    .from("media_assets")
    .insert({
      id,
      bucket: "portfolio-private",
      storage_path: path,
      media_type: "document",
      alt_text: "Resume PDF",
      is_public: false,
    });
  if (metadata.error)
    throw new Error(`Upload completed but registration failed: ${metadata.error.message}`);
  progress("Publishing media");
  const promotion = await client.functions.invoke("promote-media", { body: { mediaId: id } });
  if (
    promotion.error ||
    !promotion.data?.storagePath ||
    promotion.data?.bucket !== "portfolio-published"
  )
    throw new Error("Media promotion failed. The previous resume remains active.");
  const signed = await client.storage
    .from("portfolio-published")
    .createSignedUrl(promotion.data.storagePath, 60);
  if (signed.error || !signed.data?.signedUrl)
    throw new Error("Could not verify the uploaded PDF. The previous resume remains active.");
  const response = await fetch(signed.data.signedUrl, { headers: { Range: "bytes=0-4" } });
  if (
    !response.ok ||
    new TextDecoder().decode((await response.arrayBuffer()).slice(0, 5)) !== "%PDF-"
  )
    throw new Error("The uploaded PDF could not be verified. The previous resume remains active.");
  progress("Updating profile");
  await updateResumeReference(client, id);
  return id;
}
export async function updateResumeReference(client: SupabaseClient, id: string | null) {
  const existing = await client
    .from("site_settings")
    .select("profile,resume,status,updated_at")
    .eq("id", "primary")
    .single();
  if (existing.error || !existing.data || existing.data.status !== "published")
    throw new Error("Published profile could not be loaded. No resume was changed.");
  const profile = { ...existing.data.profile, resumeMediaId: id, resumePdfUrl: null };
  const resume = { ...existing.data.resume, mediaId: id };
  const result = await client
    .from("site_settings")
    .update({ profile, resume })
    .eq("id", "primary")
    .eq("updated_at", existing.data.updated_at)
    .select("id");
  if (result.error || result.data?.length !== 1)
    throw new Error(
      "Profile changed or update failed. Reload and retry. The previous resume remains active.",
    );
}
