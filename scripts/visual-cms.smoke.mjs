import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Isolated fixture only: no Supabase requests, writes, or owner credentials.
globalThis.window = {
  location: { hash: "#/admin-v2" },
  addEventListener() {},
  removeEventListener() {},
};
const vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { projects } = await vite.ssrLoadModule("/src/data/projects.ts");
  const { CaseStudy } = await vite.ssrLoadModule("/src/pages/CaseStudy.tsx");
  const { RouterProvider } = await vite.ssrLoadModule("/src/lib/router.tsx");
  const {
    blankVisualSnapshot,
    isVisualSnapshot,
    projectFromVisualSnapshot,
    snapshotFromProject,
    validateVisualSnapshot,
  } = await vite.ssrLoadModule("/src/content/visualCaseStudy.ts");
  const {
    editField,
    replaceVisualMedia,
    startHistory,
    commitEdit,
    undoEdit,
    redoEdit,
    blankDecision,
    withMasarMediaAssignments,
  } = await vite.ssrLoadModule("/src/content/visualCaseStudyEditor.ts");
  const { matchPublicRoute } = await vite.ssrLoadModule("/src/lib/routeMatcher.ts");
  const { editableMasarCustomContent } = await vite.ssrLoadModule(
    "/src/content/masarCustomPreview.ts",
  );
  const { MasarCustomPreview } = await vite.ssrLoadModule("/src/pages/MasarCustomPreview.tsx");
  assert.deepEqual(matchPublicRoute("/admin-v2"), { kind: "adminV2" });
  const source = projects[0];
  const customDraft = editField(
    snapshotFromProject(source),
    "caseStudy.customMasar",
    structuredClone(editableMasarCustomContent),
  );
  assert.equal(customDraft.caseStudy.customMasar.workflow.length, 7);
  assert.equal(customDraft.caseStudy.customMasar.modules.length, 4);
  assert.equal(customDraft.caseStudy.customMasar.metrics[2].label, "Human outcomes");
  assert.equal(
    source.caseStudy.customMasar,
    undefined,
    "staging custom content must not change the public baseline",
  );
  assert.equal(
    projectFromVisualSnapshot(source, customDraft).caseStudy.customMasar.reflection,
    editableMasarCustomContent.reflection,
  );
  const customPage = renderToString(
    createElement(
      RouterProvider,
      null,
      createElement(MasarCustomPreview, {
        content: customDraft.caseStudy.customMasar,
        project: projectFromVisualSnapshot(source, customDraft),
      }),
    ),
  );
  const customEdit = renderToString(
    createElement(
      RouterProvider,
      null,
      createElement(MasarCustomPreview, {
        content: customDraft.caseStudy.customMasar,
        project: projectFromVisualSnapshot(source, customDraft),
        editor: { select() {} },
      }),
    ),
  );
  assert.ok(customEdit.includes('role="button"') && customEdit.includes("Supplier comparison"));
  assert.ok(
    !customPage.includes('class="masar-editable"'),
    "public custom page must not expose editing controls",
  );
  for (const label of [
    "OPERATIONAL SYSTEM",
    "PRODUCT DECISION",
    "EVIDENCE",
    "ACTUAL PRODUCT",
    "VALIDATION",
    "DESIGN",
  ])
    assert.ok(customPage.includes(label), `Missing MASAR chapter ${label}`);
  assert.ok(customPage.includes("No participant-level task results"));
  assert.ok(!customPage.includes("82.35%") && !customPage.includes("15 participants"));
  const customWithPrivateImage = editField(customDraft, "caseStudy.customMasar.mediaAssignments", {
    before: true,
  });
  const privateImagePage = renderToString(
    createElement(
      RouterProvider,
      null,
      createElement(MasarCustomPreview, {
        content: customWithPrivateImage.caseStudy.customMasar,
        project: projectFromVisualSnapshot(source, customWithPrivateImage),
      }),
    ),
  );
  assert.ok(
    privateImagePage.includes('src="/masar-preview/approvals-before.png"'),
    "unresolved private media must fall back to its approved bundled image",
  );
  assert.ok(
    validateVisualSnapshot(customWithPrivateImage).includes("MASAR Before image is missing."),
  );
  const incompleteCustomDraft = editField(customDraft, "caseStudy.customMasar.problem", "");
  assert.ok(isVisualSnapshot(incompleteCustomDraft), "an incomplete draft must remain reloadable");
  assert.ok(
    validateVisualSnapshot(incompleteCustomDraft).includes(
      "Complete the visible MASAR story before publishing.",
    ),
  );
  const selectedMasarImage = withMasarMediaAssignments(
    customDraft,
    replaceVisualMedia(customDraft, "media.gallery.0", {
      id: "fixture-image",
      type: "image",
      url: "",
      alt: "Fixture",
    }),
  );
  assert.equal(selectedMasarImage.caseStudy.customMasar.mediaAssignments.gallery[0], true);
  const clearedMasarImage = withMasarMediaAssignments(
    selectedMasarImage,
    replaceVisualMedia(selectedMasarImage, "media.gallery.0"),
  );
  assert.equal(
    clearedMasarImage.caseStudy.customMasar.mediaAssignments.gallery[0],
    false,
    "removing a selected image restores the original visual",
  );
  const fourthMasarImage = withMasarMediaAssignments(
    customDraft,
    replaceVisualMedia(customDraft, "media.gallery.3", {
      id: "fixture-four",
      type: "image",
      url: "",
      alt: "Fourth",
    }),
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(fourthMasarImage.caseStudy.customMasar.mediaAssignments.gallery)),
    [false, false, false, true],
  );
  const blank = blankVisualSnapshot(source);
  assert.equal(blank.caseStudy.summary, "");
  assert.equal(blank.caseStudy.decisions.length, 0);
  assert.equal(blank.projectId, source.id);
  let history = startHistory(blank);
  const edited = editField(blank, "caseStudy.summary", "Fixture summary");
  history = commitEdit(history, edited);
  assert.equal(history.present.caseStudy.summary, "Fixture summary");
  assert.equal(undoEdit(history).present.caseStudy.summary, "");
  assert.equal(redoEdit(undoEdit(history)).present.caseStudy.summary, "Fixture summary");
  assert.equal(
    source.caseStudy.summary,
    undefined,
    "draft editing must not mutate the public project",
  );
  const media = { id: "fixture-media", type: "image", url: "", alt: "Fixture image" };
  const withGallery = replaceVisualMedia(edited, "media.gallery.3", media);
  assert.equal(withGallery.media.gallery.length, 4);
  assert.equal(withGallery.media.gallery[3].id, media.id);
  assert.equal(replaceVisualMedia(withGallery, "media.gallery.3").media.gallery[3].id, "");
  const withComparison = replaceVisualMedia(withGallery, "caseStudy.comparison.before", media);
  assert.equal(withComparison.caseStudy.comparison.before.id, media.id);
  const labeledComparison = editField(blank, "caseStudy.comparison.beforeLabel", "Earlier");
  assert.equal(labeledComparison.caseStudy.comparison.type, "comparison");
  assert.ok(validateVisualSnapshot(withComparison).includes("Before/After needs both images."));
  const decision = blankDecision();
  assert.equal(decision.alternatives.length, 1);
  const snapshot = snapshotFromProject(source);
  assert.equal(
    snapshot.caseStudy.sectionBlocks,
    undefined,
    "generic MASAR blocks must not auto-import",
  );
  const render = (project, editor) =>
    renderToString(
      createElement(
        RouterProvider,
        null,
        createElement(CaseStudy, { project, ...(editor ? { visualEditor: editor } : {}) }),
      ),
    );
  const project = projectFromVisualSnapshot(source, edited);
  const editor = { selected: null, select() {}, changeText() {} };
  const editHtml = render(project, editor);
  const previewHtml = render(project);
  const sectionPattern =
    /<section id="(?:overview|problem|role|research|decisions|architecture|exploration|product|system|engineering|outcomes)"/g;
  assert.equal((editHtml.match(sectionPattern) ?? []).length, 11);
  assert.equal((previewHtml.match(sectionPattern) ?? []).length, 11);
  assert.ok(editHtml.includes('data-cms-field="caseStudy.summary"'));
  assert.ok(
    !previewHtml.includes("data-cms-field="),
    "clean preview must have no editing controls",
  );
  assert.ok(editHtml.includes("Decision explorer"), "editor keeps the real interactive component");
  assert.ok(previewHtml.includes("Decision content has not been added."));
  assert.ok(
    !previewHtml.includes("Sample content"),
    "visual template must not show legacy sample content",
  );
  assert.ok(editHtml.includes("Before"), "comparison remains in the visual template");
  assert.equal(
    (editHtml.match(/Edit media.gallery./g) ?? []).length,
    4,
    "Bento retains four image slots",
  );
  assert.ok(previewHtml.includes("Fixture summary"));
  const { createSupabaseContentRepository } = await vite.ssrLoadModule(
    "/src/content/supabaseRepository.ts",
  );
  const published = {
    ...withGallery,
    caseStudy: { ...withGallery.caseStudy, summary: "Published fixture summary" },
  };
  const row = {
    id: source.id,
    slug: source.slug,
    status: "published",
    published_at: "2026-01-01",
    display_order: 0,
    name: source.name,
    project_index: source.index,
    category: source.category,
    kind: source.kind,
    tagline: source.tagline,
    description: source.description,
    focus: source.focus,
    contribution: source.contribution,
    atmosphere: source.atmosphere,
  };
  const fakeClient = (hasVersion, versionSnapshot = published) => ({
    from(table) {
      const filters = {};
      const query = {
        select() {
          return this;
        },
        eq(key, value) {
          filters[key] = value;
          return this;
        },
        order() {
          return Promise.resolve({ data: [], error: null });
        },
        maybeSingle() {
          const data =
            table === "projects"
              ? row
              : table === "case_study_publications"
                ? hasVersion
                  ? { version_id: "published-v1" }
                  : null
                : table === "case_study_versions" && filters.id === "published-v1"
                  ? { snapshot: versionSnapshot }
                  : null;
          return Promise.resolve({ data, error: null });
        },
      };
      return query;
    },
    functions: {
      invoke: async (_name, { body }) => ({ data: { url: `signed:${body.mediaId}` }, error: null }),
    },
  });
  const legacyResult = await createSupabaseContentRepository(fakeClient(false)).getProjectBySlug(
    source.slug,
  );
  assert.equal(legacyResult.state, "ready");
  assert.equal(
    legacyResult.data.caseStudy.summary,
    undefined,
    "unpublished V2 drafts must not affect the public page",
  );
  const versionResult = await createSupabaseContentRepository(fakeClient(true)).getProjectBySlug(
    source.slug,
  );
  assert.equal(versionResult.state, "ready");
  assert.equal(versionResult.data.caseStudy.summary, "Published fixture summary");
  assert.equal(
    versionResult.data.media.gallery.length,
    4,
    "empty Bento slots must retain their positions",
  );
  assert.equal(versionResult.data.media.gallery[3].url, "signed:fixture-media");
  const customPublished = {
    ...published,
    caseStudy: { ...published.caseStudy, customMasar: customDraft.caseStudy.customMasar },
  };
  const customResult = await createSupabaseContentRepository(
    fakeClient(true, customPublished),
  ).getProjectBySlug(source.slug);
  assert.equal(customResult.state, "ready");
  assert.equal(
    customResult.data.caseStudy.customMasar.systemDecision,
    editableMasarCustomContent.systemDecision,
  );
  assert.equal(
    snapshotFromProject(customResult.data).media.gallery.length,
    4,
    "reopening MASAR must preserve all gallery positions",
  );
  assert.equal(snapshotFromProject(customResult.data).media.gallery[3].id, "fixture-media");
  assert.equal(
    source.caseStudy.customMasar,
    undefined,
    "the local public source must remain unchanged after remote publication mapping",
  );
  if (process.argv.includes("--capture")) {
    const directory = mkdtempSync(join(tmpdir(), "visual-cms-"));
    const styles = readdirSync("dist/assets")
      .filter((name) => name.endsWith(".css"))
      .map((name) => readFileSync(`dist/assets/${name}`, "utf8"))
      .join("\n");
    for (const [name, markup] of [
      ["preview", previewHtml],
      ["edit", editHtml],
    ]) {
      writeFileSync(
        join(directory, `${name}.html`),
        `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles}\n[style*="opacity:0"]{opacity:1!important}[style*="transform"]{transform:none!important}</style></head><body><div class="visual-cms-canvas">${markup}</div></body></html>`,
      );
    }
    console.log(`Visual fixture HTML: ${directory}`);
  }
  console.log(
    "Visual CMS fixture: shared 11-section renderer, editing, preview, history, image slots, and draft isolation passed.",
  );
} finally {
  await vite.close();
}
