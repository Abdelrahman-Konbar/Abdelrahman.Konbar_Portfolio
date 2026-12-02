import assert from "node:assert/strict";
import { caseStudyLoadError, nextBlockOrder } from "./caseStudyAdminSafety.ts";

const legacyDrafts = [
  { block_type: "heading", display_order: 0, status: "draft" },
  { block_type: "richText", display_order: 1, status: "draft" },
];

assert.equal(caseStudyLoadError("project-masar", legacyDrafts), null);
assert.match(caseStudyLoadError("project-masar", []) ?? "", /two existing draft blocks/);
assert.match(
  caseStudyLoadError("project-masar", legacyDrafts.slice(0, 1)) ?? "",
  /two existing draft blocks/,
);
assert.equal(caseStudyLoadError("another-project", []), null);
assert.equal(nextBlockOrder(legacyDrafts), 2);
assert.equal(
  nextBlockOrder([...legacyDrafts, { block_type: "image", display_order: 5, status: "draft" }]),
  6,
);

console.log("Case-study Admin load safety passed");
