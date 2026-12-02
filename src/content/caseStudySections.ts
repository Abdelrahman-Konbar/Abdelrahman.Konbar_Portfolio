import type { CaseStudy, Decision } from "../data/projects";
import {
  caseStudySections,
  type CaseStudyBlock,
  type CaseStudySectionId,
  type MediaAsset,
} from "./types.ts";

export const caseStudySlots = [
  {
    sectionId: "overview",
    slot: "publicationStatus",
    label: "Case-study status notice",
    type: "callout",
  },
  { sectionId: "overview", slot: "summary", label: "Executive summary", type: "richText" },
  { sectionId: "problem", slot: "businessProblem", label: "Business problem", type: "richText" },
  { sectionId: "problem", slot: "userProblem", label: "User problem", type: "richText" },
  { sectionId: "role", slot: "responsibilities", label: "Responsibilities", type: "outcomes" },
  { sectionId: "research", slot: "research", label: "Research and methodology", type: "richText" },
  { sectionId: "decisions", slot: "strategy", label: "Strategy", type: "richText" },
  { sectionId: "decisions", slot: "decision", label: "Decision Explorer", type: "decision" },
  {
    sectionId: "architecture",
    slot: "architecture",
    label: "Architecture explanation",
    type: "richText",
  },
  { sectionId: "architecture", slot: "diagram", label: "Workflow diagram", type: "diagram" },
  {
    sectionId: "exploration",
    slot: "exploration",
    label: "Exploration explanation",
    type: "richText",
  },
  {
    sectionId: "exploration",
    slot: "slider",
    label: "Before and after slider",
    type: "comparison",
  },
  {
    sectionId: "product",
    slot: "productDescription",
    label: "Product introduction",
    type: "richText",
  },
  {
    sectionId: "system",
    slot: "designSystem",
    label: "Design system explanation",
    type: "richText",
  },
  { sectionId: "system", slot: "tokens", label: "Tokens image", type: "image" },
  { sectionId: "system", slot: "components", label: "Components image", type: "image" },
  { sectionId: "system", slot: "interactions", label: "Interaction states image", type: "image" },
  {
    sectionId: "engineering",
    slot: "engineering",
    label: "Engineering explanation",
    type: "richText",
  },
  {
    sectionId: "engineering",
    slot: "implementation",
    label: "Implementation image",
    type: "image",
  },
  { sectionId: "outcomes", slot: "outcomes", label: "Verified outcomes", type: "outcomes" },
  { sectionId: "outcomes", slot: "learnings", label: "Learnings", type: "richText" },
] as const;

export function isSectionId(value: unknown): value is CaseStudySectionId {
  return typeof value === "string" && caseStudySections.some((section) => section.id === value);
}

function validDecision(value: unknown): value is Decision {
  if (!value || typeof value !== "object") return false;
  const decision = value as Partial<Decision>;
  return (
    typeof decision.id === "string" &&
    typeof decision.challenge === "string" &&
    typeof decision.context === "string" &&
    Array.isArray(decision.alternatives) &&
    decision.alternatives.length > 0 &&
    decision.alternatives.every(
      (option) => typeof option?.label === "string" && typeof option?.note === "string",
    ) &&
    Array.isArray(decision.constraints) &&
    decision.constraints.every((constraint) => typeof constraint === "string") &&
    typeof decision.chosenIndex === "number" &&
    Number.isInteger(decision.chosenIndex) &&
    decision.chosenIndex >= 0 &&
    decision.chosenIndex < decision.alternatives.length &&
    typeof decision.rationale === "string" &&
    typeof decision.result === "string"
  );
}

/** Map only explicitly section-targeted, published blocks into the approved template. */
export function caseStudyFromBlocks(blocks: readonly CaseStudyBlock[]): CaseStudy {
  const study: CaseStudy = { blocks: [], sectionBlocks: {} };
  const systemMedia: Partial<Record<"tokens" | "components" | "interactions", MediaAsset>> = {};
  for (const block of [...blocks].sort((a, b) => a.order - b.order)) {
    if (!isSectionId(block.sectionId)) {
      study.blocks!.push(block);
      continue;
    }
    const configured = caseStudySlots.find(
      (item) =>
        item.sectionId === block.sectionId && item.slot === block.slot && item.type === block.type,
    );
    if (!configured) {
      (study.sectionBlocks![block.sectionId] ??= []).push(block);
      continue;
    }
    const slot = configured.slot;
    if (block.type === "richText") {
      if (block.body.trim()) {
        const field = slot as keyof Pick<
          CaseStudy,
          | "summary"
          | "businessProblem"
          | "userProblem"
          | "research"
          | "strategy"
          | "architecture"
          | "exploration"
          | "productDescription"
          | "designSystem"
          | "engineering"
          | "learnings"
        >;
        study[field] = block.body;
      }
    } else if (block.type === "outcomes") {
      if (slot === "responsibilities") study.responsibilities = block.items;
      if (slot === "outcomes") study.outcomes = block.items;
    } else if (block.type === "decision") {
      if (validDecision(block.decision)) (study.decisions ??= []).push(block.decision);
    } else if (block.type === "comparison" && slot === "slider") {
      study.comparison = block;
    } else if (block.type === "diagram" && slot === "diagram") {
      study.architectureDiagram = block.media;
      study.architectureDiagramDescription = block.description;
    } else if (block.type === "image") {
      if (slot === "implementation") {
        study.engineeringMedia = block.media;
        study.engineeringMediaCaption = block.caption;
      }
      if (slot === "tokens" || slot === "components" || slot === "interactions")
        systemMedia[slot] = block.media;
    } else if (block.type === "callout" && slot === "publicationStatus") {
      study.statusLabel = block.title;
      study.noticeText = block.body;
      study.showNotice = block.showNotice !== false;
    }
  }
  study.systemMedia = systemMedia;
  return study;
}
