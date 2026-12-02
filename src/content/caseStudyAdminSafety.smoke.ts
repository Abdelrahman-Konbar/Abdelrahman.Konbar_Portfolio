import assert from "node:assert/strict";
import {
  caseStudyLoadError,
  isDisplayOrderConflict,
  nextBlockOrder,
  sameBlockOrder,
} from "./caseStudyAdminSafety.ts";

const blocks = [
  { id: "one", project_id: "project-masar", display_order: 0 },
  { id: "two", project_id: "project-masar", display_order: 1 },
];

assert.equal(caseStudyLoadError("project-masar", [], 0), null);
assert.equal(nextBlockOrder([]), 0);
assert.equal(caseStudyLoadError("project-masar", blocks, 2), null);
assert.equal(nextBlockOrder(blocks), 2);
assert.match(caseStudyLoadError("project-masar", null, null) ?? "", /could not be read completely/);
assert.match(
  caseStudyLoadError("project-masar", blocks.slice(0, 1), 2) ?? "",
  /could not be read completely/,
);
assert.match(
  caseStudyLoadError("project-masar", [{ ...blocks[0], project_id: "wrong" }], 1) ?? "",
  /inconsistent/,
);
assert.match(
  caseStudyLoadError("project-masar", [blocks[0], { ...blocks[1], display_order: 0 }], 2) ?? "",
  /inconsistent/,
);
assert.equal(sameBlockOrder(blocks, blocks, 2), true);
assert.equal(sameBlockOrder(blocks, [{ ...blocks[0], display_order: 2 }, blocks[1]], 2), false);
assert.equal(sameBlockOrder(blocks, blocks.slice(0, 1), 1), false);
assert.equal(
  isDisplayOrderConflict({
    code: "23505",
    message:
      'duplicate key violates unique constraint "case_study_blocks_project_id_display_order_key"',
  }),
  true,
);
assert.equal(isDisplayOrderConflict({ code: "23505", message: "other unique constraint" }), false);
assert.equal(
  nextBlockOrder([...blocks, { id: "three", project_id: "project-masar", display_order: 5 }]),
  6,
);

console.log("Case-study Admin load safety passed");
