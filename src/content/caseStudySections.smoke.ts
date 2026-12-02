import assert from "node:assert/strict";
import { caseStudyFromBlocks, caseStudySlots } from "./caseStudySections.ts";
import { blockForSave, swapBlockOrder } from "./caseStudyPersistence.ts";
import { blockMediaIds, hydratePublishedBlocks, mapPublishedProject } from "./supabaseMapping.ts";
import { caseStudySections, type CaseStudyBlock } from "./types.ts";

const image = { id: "image-1", type: "image" as const, url: "", alt: "Approved screen" };
const decision = {
  id: "decision-1",
  challenge: "Test challenge",
  context: "Test context",
  alternatives: [{ label: "A", note: "Trade-off" }],
  constraints: ["Constraint"],
  chosenIndex: 0,
  rationale: "Test rationale",
  result: "Verified result",
};
const blocks: CaseStudyBlock[] = [
  {
    id: "overview",
    type: "richText",
    order: 0,
    sectionId: "overview",
    slot: "summary",
    body: "Summary",
  },
  {
    id: "business",
    type: "richText",
    order: 1,
    sectionId: "problem",
    slot: "businessProblem",
    body: "Business",
  },
  {
    id: "user",
    type: "richText",
    order: 2,
    sectionId: "problem",
    slot: "userProblem",
    body: "User",
  },
  {
    id: "role",
    type: "outcomes",
    order: 3,
    sectionId: "role",
    slot: "responsibilities",
    items: ["Role"],
  },
  {
    id: "research",
    type: "richText",
    order: 4,
    sectionId: "research",
    slot: "research",
    body: "Method and evidence",
  },
  {
    id: "strategy",
    type: "richText",
    order: 5,
    sectionId: "decisions",
    slot: "strategy",
    body: "Strategy",
  },
  {
    id: "decision",
    type: "decision",
    order: 6,
    sectionId: "decisions",
    slot: "decision",
    decisionId: "decision-1",
    decision,
  },
  {
    id: "architecture",
    type: "richText",
    order: 7,
    sectionId: "architecture",
    slot: "architecture",
    body: "Architecture",
  },
  {
    id: "diagram",
    type: "diagram",
    order: 8,
    sectionId: "architecture",
    slot: "diagram",
    media: image,
    description: "Diagram caption",
  },
  {
    id: "exploration",
    type: "richText",
    order: 9,
    sectionId: "exploration",
    slot: "exploration",
    body: "Exploration",
  },
  {
    id: "slider",
    type: "comparison",
    order: 10,
    sectionId: "exploration",
    slot: "slider",
    before: image,
    after: image,
  },
  {
    id: "product-description",
    type: "richText",
    order: 11,
    sectionId: "product",
    slot: "productDescription",
    body: "Product introduction",
  },
  { id: "product", type: "image", order: 12, sectionId: "product", media: image },
  {
    id: "system",
    type: "richText",
    order: 13,
    sectionId: "system",
    slot: "designSystem",
    body: "System",
  },
  { id: "tokens", type: "image", order: 14, sectionId: "system", slot: "tokens", media: image },
  {
    id: "engineering",
    type: "richText",
    order: 15,
    sectionId: "engineering",
    slot: "engineering",
    body: "Engineering",
  },
  {
    id: "implementation",
    type: "image",
    order: 16,
    sectionId: "engineering",
    slot: "implementation",
    media: image,
    caption: "Implementation caption",
  },
  {
    id: "outcomes",
    type: "outcomes",
    order: 17,
    sectionId: "outcomes",
    slot: "outcomes",
    items: ["Verified outcome"],
  },
  {
    id: "learnings",
    type: "richText",
    order: 18,
    sectionId: "outcomes",
    slot: "learnings",
    body: "Learning",
  },
  { id: "legacy-heading", type: "heading", order: 19, text: "Existing draft" },
  { id: "legacy-body", type: "richText", order: 20, body: "Existing draft body" },
  {
    id: "notice",
    type: "callout",
    order: 21,
    sectionId: "overview",
    slot: "publicationStatus",
    title: "Verified status",
    body: "",
    showNotice: false,
  },
];
const study = caseStudyFromBlocks(blocks);
assert.equal(caseStudySections.length, 11);
assert.equal(new Set(caseStudySlots.map((slot) => slot.sectionId)).size, 11);
assert.equal(study.summary, "Summary");
assert.equal(study.statusLabel, "Verified status");
assert.equal(study.showNotice, false);
assert.equal(study.businessProblem, "Business");
assert.equal(study.userProblem, "User");
assert.deepEqual(study.responsibilities, ["Role"]);
assert.equal(study.research, "Method and evidence");
assert.equal(study.strategy, "Strategy");
assert.deepEqual(study.decisions, [decision]);
assert.equal(study.architecture, "Architecture");
assert.equal(study.architectureDiagram?.id, image.id);
assert.equal(study.architectureDiagramDescription, "Diagram caption");
assert.equal(study.exploration, "Exploration");
assert.equal(study.comparison?.before?.id, image.id);
assert.equal(study.productDescription, "Product introduction");
assert.deepEqual(
  study.sectionBlocks?.product?.map((block) => block.id),
  ["product"],
);
assert.equal(study.designSystem, "System");
assert.equal(study.systemMedia?.tokens?.id, image.id);
assert.equal(study.engineering, "Engineering");
assert.equal(study.engineeringMediaCaption, "Implementation caption");
assert.deepEqual(study.outcomes, ["Verified outcome"]);
assert.equal(study.learnings, "Learning");
assert.deepEqual(
  study.blocks?.map((block) => block.id),
  ["legacy-heading", "legacy-body"],
);

const rows = [
  {
    id: "image-block",
    block_type: "image",
    display_order: 0,
    payload: { sectionId: "architecture", mediaId: "image-1", alt: "Diagram override" },
  },
  {
    id: "compare-block",
    block_type: "comparison",
    display_order: 1,
    payload: {
      sectionId: "exploration",
      slot: "slider",
      beforeMediaId: "image-1",
      afterMediaId: "image-2",
      afterAlt: "After override",
    },
  },
];
assert.deepEqual(blockMediaIds(rows), ["image-1", "image-2"]);
const hydrated = hydratePublishedBlocks(rows, [
  {
    id: "image-1",
    bucket: "portfolio-published",
    storage_path: "published/image-1/a.webp",
    is_public: true,
    media_type: "image",
    alt_text: "Original alt",
  },
  {
    id: "image-2",
    bucket: "portfolio-published",
    storage_path: "published/image-2/b.webp",
    is_public: true,
    media_type: "image",
    alt_text: "Original after",
  },
]);
assert.equal(hydrated[0].type, "image");
if (hydrated[0].type === "image") assert.equal(hydrated[0].media.alt, "Diagram override");
assert.equal(hydrated[1].type, "comparison");
if (hydrated[1].type === "comparison") assert.equal(hydrated[1].after?.alt, "After override");
const mappedProject = mapPublishedProject(
  { id: "project-fixture", slug: "fixture", status: "published" },
  { gallery: [] },
  hydrated,
);
assert.equal(mappedProject?.caseStudy.comparison?.after?.alt, "After override");

const draft = blockForSave(
  {
    id: "draft-1",
    project_id: "fixture",
    display_order: 20,
    block_type: "richText",
    payload: { sectionId: "research", slot: "research", body: "Fixture" },
    status: "draft" as const,
  },
  "2026-12-02T00:00:00Z",
);
assert.equal(draft.published_at, null);
assert.equal(
  blockForSave({ ...draft, status: "published", published_at: null }, "2026-12-02T01:00:00Z")
    .published_at,
  "2026-12-02T01:00:00Z",
);
assert.equal(
  blockForSave({ ...draft, status: "archived" }, "2026-12-02T01:00:00Z").published_at,
  null,
);
assert.deepEqual(draft.payload, {
  sectionId: "research",
  slot: "research",
  body: "Fixture",
  id: "draft-1",
  type: "richText",
  order: 20,
});
assert.equal(
  caseStudyFromBlocks([]).summary,
  undefined,
  "Drafts never enter the published mapping",
);

const orders = new Map([
  ["upper", 0],
  ["lower", 1],
]);
const update = async (id: string, order: number) => {
  if ([...orders].some(([other, existing]) => other !== id && existing === order))
    throw new Error("unique order violation");
  orders.set(id, order);
};
await swapBlockOrder(
  { id: "upper", display_order: 0 },
  { id: "lower", display_order: 1 },
  2,
  update,
);
assert.deepEqual(
  [...orders],
  [
    ["upper", 1],
    ["lower", 0],
  ],
);
let failed = false;
const failingOrders = new Map([
  ["upper", 0],
  ["lower", 1],
]);
await assert.rejects(() =>
  swapBlockOrder(
    { id: "upper", display_order: 0 },
    { id: "lower", display_order: 1 },
    2,
    async (id, order) => {
      if (id === "lower" && order === 0 && !failed) {
        failed = true;
        throw new Error("network failure");
      }
      if ([...failingOrders].some(([other, existing]) => other !== id && existing === order))
        throw new Error("unique order violation");
      failingOrders.set(id, order);
    },
  ),
);
assert.deepEqual(
  [...failingOrders],
  [
    ["upper", 0],
    ["lower", 1],
  ],
  "Failed swap restores original order",
);
let finalStepFailed = false;
const finalStepOrders = new Map([
  ["upper", 0],
  ["lower", 1],
]);
await assert.rejects(() =>
  swapBlockOrder(
    { id: "upper", display_order: 0 },
    { id: "lower", display_order: 1 },
    2,
    async (id, order) => {
      if (id === "upper" && order === 1 && !finalStepFailed) {
        finalStepFailed = true;
        throw new Error("final step failed");
      }
      if ([...finalStepOrders].some(([other, existing]) => other !== id && existing === order))
        throw new Error("unique order violation");
      finalStepOrders.set(id, order);
    },
  ),
);
assert.deepEqual(
  [...finalStepOrders],
  [
    ["upper", 0],
    ["lower", 1],
  ],
  "Final-step failure also restores original order",
);
console.log("Case-study mapping and isolated persistence checks passed.");
