import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { createServer } from "vite";

// Deliberately refuses every non-loopback target. Never run against Production.
const status = JSON.parse(execSync("corepack pnpm dlx supabase status -o json", { encoding: "utf8" }));
assert.match(status.API_URL, /^http:\/\/(127\.0\.0\.1|localhost):54321$/);
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, options);
const owner = createClient(status.API_URL, status.ANON_KEY, options);
const outsider = createClient(status.API_URL, status.ANON_KEY, options);
const anon = createClient(status.API_URL, status.ANON_KEY, options);
const suffix = randomUUID();
const password = `Local-only-${randomUUID()}!`;
const expectData = (result, label) => {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.data;
};
globalThis.window = {
  location: { hash: "#/work/masar" },
  addEventListener() {},
  removeEventListener() {},
};

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { projects } = await vite.ssrLoadModule("/src/data/projects.ts");
  const { snapshotFromProject, projectFromVisualSnapshot, isVisualSnapshot } = await vite.ssrLoadModule("/src/content/visualCaseStudy.ts");
  const { editableMasarCustomContent } = await vite.ssrLoadModule("/src/content/masarCustomPreview.ts");
  const { MasarCustomPreview } = await vite.ssrLoadModule("/src/pages/MasarCustomPreview.tsx");
  const { RouterProvider } = await vite.ssrLoadModule("/src/lib/router.tsx");
  const { createSupabaseContentRepository } = await vite.ssrLoadModule("/src/content/supabaseRepository.ts");
  const source = projects.find((project) => project.id === "project-masar");
  assert.ok(source);
  const existing = expectData(await admin.from("projects").select("id").eq("id", source.id).maybeSingle(), "fixture guard");
  assert.equal(existing, null, "the isolated local database must not already contain MASAR");

  const ownerUser = expectData(await admin.auth.admin.createUser({ email: `owner-${suffix}@local.invalid`, password, email_confirm: true }), "local owner").user;
  const outsiderUser = expectData(await admin.auth.admin.createUser({ email: `outsider-${suffix}@local.invalid`, password, email_confirm: true }), "local outsider").user;
  expectData(await admin.from("admin_users").insert({ user_id: ownerUser.id }), "owner membership");
  expectData(await owner.auth.signInWithPassword({ email: ownerUser.email, password }), "owner sign-in");
  expectData(await outsider.auth.signInWithPassword({ email: outsiderUser.email, password }), "outsider sign-in");
  assert.equal(expectData(await owner.rpc("is_portfolio_owner"), "owner authorization"), true);
  assert.equal(expectData(await outsider.rpc("is_portfolio_owner"), "outsider authorization"), false);

  expectData(await admin.from("projects").insert({
    id: source.id, slug: source.slug, name: source.name, project_index: source.index,
    category: source.category, kind: source.kind, tagline: source.tagline,
    description: source.description, focus: source.focus, contribution: source.contribution,
    atmosphere: source.atmosphere, display_order: 0, status: "published",
    published_at: new Date().toISOString(),
  }), "local project fixture");
  const localProject = { ...source, status: "published", caseStudy: { summary: "Original public baseline" }, media: { gallery: [] } };
  const baseline = snapshotFromProject(localProject);
  assert.ok(isVisualSnapshot(baseline));
  const baselineDraft = expectData(await owner.from("case_study_versions").insert({
    project_id: source.id, revision: 0, status: "draft", snapshot: baseline, created_by: ownerUser.id,
  }).select("id,updated_at").single(), "baseline draft");
  const firstId = expectData(await owner.rpc("publish_case_study_version", {
    source_version_id: baselineDraft.id, expected_updated_at: baselineDraft.updated_at,
  }), "baseline publication");
  let pointer = expectData(await anon.from("case_study_publications").select("version_id").eq("project_id", source.id).single(), "initial pointer");
  assert.equal(pointer.version_id, firstId);

  const imageId = `local-cover-${suffix}`;
  const imagePath = `local-smoke/${suffix}.png`;
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lX8AAAAASUVORK5CYII=", "base64");
  const ownerDirectUpload = await owner.storage.from("portfolio-published").upload(imagePath, pixel, { contentType: "image/png" });
  assert.ok(ownerDirectUpload.error, "browser owners cannot bypass server-controlled media promotion");
  expectData(await admin.storage.from("portfolio-published").upload(imagePath, pixel, { contentType: "image/png" }), "isolated promoted-media fixture");
  expectData(await admin.from("media_assets").insert({ id: imageId, bucket: "portfolio-published", storage_path: imagePath, media_type: "image", alt_text: "Local test pixel", is_public: true }), "isolated promoted-media metadata");
  const custom = structuredClone(editableMasarCustomContent);
  custom.mediaAssignments = { cover: true };
  const customDraft = {
    ...baseline,
    media: { cover: { id: imageId, type: "image", alt: "Local test pixel", url: "" }, gallery: [] },
    caseStudy: { ...baseline.caseStudy, summary: custom.summary, customMasar: custom },
  };
  assert.ok(isVisualSnapshot(customDraft));

  const privateMediaId = `local-private-${suffix}`;
  expectData(await owner.from("media_assets").insert({ id: privateMediaId, bucket: "portfolio-private", storage_path: `local-smoke/${suffix}-private.png`, media_type: "image", alt_text: "Private fixture", is_public: false }), "private media metadata");
  const invalidDraft = structuredClone(customDraft);
  invalidDraft.media.cover.id = privateMediaId;
  const savedInvalid = expectData(await owner.from("case_study_versions").update({ snapshot: invalidDraft }).eq("id", baselineDraft.id).select("id,updated_at").single(), "save invalid draft");
  const failedPublish = await owner.rpc("publish_case_study_version", { source_version_id: savedInvalid.id, expected_updated_at: savedInvalid.updated_at });
  assert.ok(failedPublish.error, "unpublished media must block publication");
  pointer = expectData(await anon.from("case_study_publications").select("version_id").eq("project_id", source.id).single(), "pointer after failed publish");
  assert.equal(pointer.version_id, firstId, "failed publication must preserve the public baseline");

  const saved = expectData(await owner.from("case_study_versions").update({ snapshot: customDraft }).eq("id", baselineDraft.id).select("id,updated_at").single(), "save custom draft");
  const ownerSession = expectData(await owner.auth.getSession(), "owner session").session;
  const restoredOwner = createClient(status.API_URL, status.ANON_KEY, options);
  expectData(await restoredOwner.auth.setSession({ access_token: ownerSession.access_token, refresh_token: ownerSession.refresh_token }), "restored owner session");
  const reloaded = expectData(await restoredOwner.from("case_study_versions").select("snapshot").eq("id", saved.id).single(), "reopen draft");
  assert.equal(reloaded.snapshot.caseStudy.customMasar.systemDecision, custom.systemDecision);
  assert.ok(isVisualSnapshot(reloaded.snapshot));
  const privatePreview = renderToString(createElement(RouterProvider, null, createElement(MasarCustomPreview, {
    content: reloaded.snapshot.caseStudy.customMasar,
    project: projectFromVisualSnapshot(localProject, reloaded.snapshot),
  })));
  assert.ok(privatePreview.includes(custom.systemDecision), "preview must render the saved draft");
  const beforePublish = await createSupabaseContentRepository(anon).getProjectBySlug("masar");
  assert.equal(beforePublish.state, "ready");
  assert.equal(beforePublish.data.caseStudy.customMasar, undefined, "draft must not change the public page");
  assert.deepEqual(expectData(await anon.from("case_study_versions").select("id").eq("id", saved.id), "anonymous draft read"), []);
  assert.deepEqual(expectData(await outsider.from("case_study_versions").select("id").eq("id", saved.id), "non-owner draft read"), []);
  assert.ok((await outsider.from("case_study_versions").update({ snapshot: baseline }).eq("id", saved.id).select()).error === null, "PostgREST may return no rows for an RLS-blocked update");
  assert.deepEqual(expectData(await outsider.from("case_study_versions").select("id").eq("id", saved.id), "non-owner after update"), []);
  assert.ok((await outsider.rpc("publish_case_study_version", { source_version_id: saved.id, expected_updated_at: saved.updated_at })).error);
  assert.ok((await anon.rpc("publish_case_study_version", { source_version_id: saved.id, expected_updated_at: saved.updated_at })).error);

  const secondId = expectData(await restoredOwner.rpc("publish_case_study_version", { source_version_id: saved.id, expected_updated_at: saved.updated_at }), "custom publication");
  pointer = expectData(await anon.from("case_study_publications").select("version_id").eq("project_id", source.id).single(), "custom pointer");
  assert.equal(pointer.version_id, secondId);
  const published = expectData(await anon.from("case_study_versions").select("snapshot").eq("id", secondId).single(), "published snapshot");
  assert.equal(published.snapshot.media.cover.id, imageId);
  assert.equal(published.snapshot.caseStudy.customMasar.mediaAssignments.cover, true);
  const publicProject = await createSupabaseContentRepository(anon).getProjectBySlug("masar");
  assert.equal(publicProject.state, "ready");
  assert.equal(publicProject.data.caseStudy.customMasar.systemDecision, custom.systemDecision);
  assert.equal(publicProject.data.media.cover.id, imageId);
  const historical = expectData(await anon.from("case_study_versions").select("id").eq("id", firstId), "historical anonymous read");
  assert.deepEqual(historical, [], "historical versions stay private");

  const restoredId = expectData(await restoredOwner.rpc("publish_case_study_version", { source_version_id: firstId }), "restore previous version");
  pointer = expectData(await anon.from("case_study_publications").select("version_id").eq("project_id", source.id).single(), "restored pointer");
  assert.equal(pointer.version_id, restoredId);
  const afterRestore = await createSupabaseContentRepository(anon).getProjectBySlug("masar");
  assert.equal(afterRestore.state, "ready");
  assert.equal(afterRestore.data.caseStudy.customMasar, undefined);
  const restoredPublished = expectData(await anon.from("case_study_versions").select("snapshot").eq("id", restoredId).single(), "restored version");
  assert.equal(restoredPublished.snapshot.caseStudy.summary, "Original public baseline");
  expectData(await restoredOwner.rpc("restore_legacy_case_study", { requested_project_id: source.id }), "restore pre-V2 page");
  assert.deepEqual(expectData(await anon.from("case_study_publications").select("version_id").eq("project_id", source.id), "legacy pointer"), []);
  console.log("Local Supabase PASS: owner auth/RLS, draft save/reload/private preview, media validation, atomic publish, public mapping, immutable restore, and legacy rollback.");
} finally {
  await vite.close();
}
