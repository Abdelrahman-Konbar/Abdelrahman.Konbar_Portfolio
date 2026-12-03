import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

// Isolated rendering fixture. No Supabase connection or persistent writes.
globalThis.window = {
  location: { hash: "#/work/fixture" },
  addEventListener() {},
  removeEventListener() {},
};
const vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
try {
  const { CaseStudy } = await vite.ssrLoadModule("/src/pages/CaseStudy.tsx");
  const { RouterProvider } = await vite.ssrLoadModule("/src/lib/router.tsx");
  const { caseStudyFromBlocks } = await vite.ssrLoadModule("/src/content/caseStudySections.ts");
  const { updateDecisionDraft, passwordChangeError } =
    await vite.ssrLoadModule("/src/pages/Admin.tsx");
  assert.equal(passwordChangeError("Password updated"), "Password updated");
  assert.match(passwordChangeError("AAL2 required: reauthentication needed"), /reauthentication/i);
  const firstAlternative = { label: "First", note: "First trade-off" };
  const secondAlternative = { label: "Second", note: "Second trade-off" };
  const initialDecision = updateDecisionDraft({}, "draft-decision", {
    alternatives: [firstAlternative],
  });
  assert.equal(initialDecision.chosenIndex, 0);
  assert.equal(initialDecision.id, "draft-decision");
  const withAlternative = updateDecisionDraft(initialDecision, "draft-decision", {
    alternatives: [...initialDecision.alternatives, secondAlternative],
  });
  assert.deepEqual(withAlternative.alternatives, [firstAlternative, secondAlternative]);
  const chosenDecision = updateDecisionDraft(withAlternative, "draft-decision", {
    chosenIndex: 1,
  });
  assert.equal(chosenDecision.chosenIndex, 1);
  assert.deepEqual(chosenDecision.alternatives, [firstAlternative, secondAlternative]);
  const blocks = [
    {
      id: "summary",
      type: "richText",
      order: 0,
      sectionId: "overview",
      slot: "summary",
      body: "Fixture executive summary",
    },
    {
      id: "business",
      type: "richText",
      order: 1,
      sectionId: "problem",
      slot: "businessProblem",
      body: "Fixture business problem",
    },
    {
      id: "research",
      type: "richText",
      order: 2,
      sectionId: "research",
      slot: "research",
      body: "Fixture research methodology",
    },
    {
      id: "product",
      type: "richText",
      order: 3,
      sectionId: "product",
      slot: "productDescription",
      body: "Fixture product introduction",
    },
    {
      id: "decision",
      type: "decision",
      order: 4,
      sectionId: "decisions",
      slot: "decision",
      decision: {
        id: "real-fixture",
        challenge: "Fixture decision challenge",
        context: "Fixture context",
        alternatives: [{ label: "Option A", note: "Trade-off" }],
        constraints: ["Constraint"],
        chosenIndex: 0,
        rationale: "Rationale",
        result: "Result",
      },
    },
    {
      id: "comparison",
      type: "comparison",
      order: 5,
      sectionId: "exploration",
      slot: "slider",
      beforeLabel: "Fixture before",
      afterLabel: "Fixture after",
    },
    { id: "legacy", type: "heading", order: 6, text: "Legacy section detail" },
  ];
  const project = {
    id: "project-fixture",
    slug: "fixture",
    status: "published",
    order: 1,
    name: "Fixture",
    index: "01",
    category: "Fixture category",
    kind: "Fixture kind",
    tagline: "Fixture tagline",
    description: "Fixture description",
    focus: ["Focus"],
    contribution: ["Contribution"],
    atmosphere: "architectural",
    featured: true,
    media: { gallery: [] },
    caseStudy: caseStudyFromBlocks(blocks),
  };
  const html = renderToString(
    createElement(RouterProvider, null, createElement(CaseStudy, { project })),
  );
  assert.equal(
    (
      html.match(
        /<section id="(?:overview|problem|role|research|decisions|architecture|exploration|product|system|engineering|outcomes)"/g,
      ) ?? []
    ).length,
    11,
  );
  for (const marker of [
    "Fixture executive summary",
    "Fixture business problem",
    "Fixture research methodology",
    "Fixture product introduction",
    "Fixture decision challenge",
    "Fixture before",
    "Fixture after",
    "Legacy section detail",
  ])
    assert.ok(html.includes(marker), `${marker} must render in the existing case study`);
  assert.equal(
    (html.match(/Fixture executive summary/g) ?? []).length,
    1,
    "Fixed section content must not be duplicated after the template",
  );
  assert.ok(
    !html.includes("Sample content · demonstrates the format"),
    "A real decision must replace the sample",
  );
  console.log(
    "Case-study server rendering passed for all 11 sections and interactive content bindings.",
  );
} finally {
  await vite.close();
}
