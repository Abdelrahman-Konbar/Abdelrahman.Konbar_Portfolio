import type { CaseStudy, Decision, Project } from "../data/projects";
import type { MediaAsset } from "./types";

export type VisualCaseStudyContent = Pick<
  CaseStudy,
  | "statusLabel"
  | "noticeText"
  | "showNotice"
  | "summary"
  | "businessProblem"
  | "userProblem"
  | "responsibilities"
  | "research"
  | "strategy"
  | "decisions"
  | "architecture"
  | "exploration"
  | "productDescription"
  | "designSystem"
  | "engineering"
  | "outcomes"
  | "learnings"
  | "comparison"
  | "architectureDiagram"
  | "architectureDiagramDescription"
  | "systemMedia"
  | "engineeringMedia"
  | "engineeringMediaCaption"
>;

export type VisualProjectFields = Pick<
  Project,
  | "name"
  | "nameAlt"
  | "index"
  | "category"
  | "kind"
  | "tagline"
  | "description"
  | "focus"
  | "contribution"
  | "atmosphere"
>;

export type VisualCaseStudySnapshot = {
  schemaVersion: 1;
  projectId: string;
  project: VisualProjectFields;
  media: { cover?: MediaAsset; gallery: MediaAsset[] };
  caseStudy: VisualCaseStudyContent;
};

const mediaCopy = (media?: MediaAsset): MediaAsset | undefined =>
  media?.id
    ? {
        id: media.id,
        type: media.type || "image",
        url: "", // Signed URLs are never persisted in a version.
        alt: media.alt || "",
        ...(media.caption ? { caption: media.caption } : {}),
      }
    : undefined;

export function snapshotFromProject(project: Project): VisualCaseStudySnapshot {
  const study = project.caseStudy;
  return {
    schemaVersion: 1,
    projectId: project.id,
    project: {
      name: project.name,
      nameAlt: project.nameAlt,
      index: project.index,
      category: project.category,
      kind: project.kind,
      tagline: project.tagline,
      description: project.description,
      focus: [...project.focus],
      contribution: [...project.contribution],
      atmosphere: project.atmosphere,
    },
    media: {
      cover: mediaCopy(project.media.cover),
      gallery: (project.media.gallery ?? []).map(mediaCopy).filter((x): x is MediaAsset => !!x),
    },
    caseStudy: {
      statusLabel: study.statusLabel,
      noticeText: study.noticeText,
      showNotice: study.showNotice,
      summary: study.summary,
      businessProblem: study.businessProblem,
      userProblem: study.userProblem,
      responsibilities: [...(study.responsibilities ?? [])],
      research: study.research,
      strategy: study.strategy,
      decisions: (study.decisions ?? []).map((decision) => ({
        ...decision,
        alternatives: decision.alternatives.map((alternative) => ({ ...alternative })),
        constraints: [...decision.constraints],
      })),
      architecture: study.architecture,
      exploration: study.exploration,
      productDescription: study.productDescription,
      designSystem: study.designSystem,
      engineering: study.engineering,
      outcomes: [...(study.outcomes ?? [])],
      learnings: study.learnings,
      comparison: study.comparison
        ? {
            ...study.comparison,
            before: mediaCopy(study.comparison.before),
            after: mediaCopy(study.comparison.after),
          }
        : undefined,
      architectureDiagram: mediaCopy(study.architectureDiagram),
      architectureDiagramDescription: study.architectureDiagramDescription,
      systemMedia: {
        tokens: mediaCopy(study.systemMedia?.tokens),
        components: mediaCopy(study.systemMedia?.components),
        interactions: mediaCopy(study.systemMedia?.interactions),
      },
      engineeringMedia: mediaCopy(study.engineeringMedia),
      engineeringMediaCaption: study.engineeringMediaCaption,
    },
  };
}

export function blankVisualSnapshot(project: Project): VisualCaseStudySnapshot {
  const snapshot = snapshotFromProject(project);
  return {
    ...snapshot,
    media: { gallery: [] },
    caseStudy: {
      showNotice: false,
      summary: "",
      businessProblem: "",
      userProblem: "",
      responsibilities: [],
      research: "",
      strategy: "",
      decisions: [],
      architecture: "",
      exploration: "",
      productDescription: "",
      designSystem: "",
      engineering: "",
      outcomes: [],
      learnings: "",
      systemMedia: {},
    },
  };
}

export function projectFromVisualSnapshot(
  base: Project,
  snapshot: VisualCaseStudySnapshot,
): Project {
  return {
    ...base,
    ...snapshot.project,
    media: snapshot.media,
    // Explicitly omit legacy generic blocks. The visual template has named fields.
    caseStudy: { ...snapshot.caseStudy, visualTemplate: true },
  };
}

export function visualMediaIds(snapshot: VisualCaseStudySnapshot): string[] {
  const study = snapshot.caseStudy;
  return [
    snapshot.media.cover?.id,
    ...snapshot.media.gallery.map((item) => item.id),
    study.comparison?.before?.id,
    study.comparison?.after?.id,
    study.architectureDiagram?.id,
    study.systemMedia?.tokens?.id,
    study.systemMedia?.components?.id,
    study.systemMedia?.interactions?.id,
    study.engineeringMedia?.id,
  ].filter((id): id is string => Boolean(id));
}

export function validVisualDecision(decision: Decision): boolean {
  return Boolean(
    decision.id &&
    decision.challenge.trim() &&
    decision.context.trim() &&
    decision.alternatives.length > 0 &&
    decision.alternatives.every((option) => option.label.trim() && option.note.trim()) &&
    decision.chosenIndex >= 0 &&
    decision.chosenIndex < decision.alternatives.length &&
    decision.rationale.trim() &&
    decision.result.trim(),
  );
}

export function validateVisualSnapshot(snapshot: VisualCaseStudySnapshot): string[] {
  const errors: string[] = [];
  if (!snapshot.projectId || !snapshot.project.name.trim())
    errors.push("Project title is required.");
  if (!snapshot.project.tagline.trim()) errors.push("Project subtitle is required.");
  if (!snapshot.caseStudy.summary?.trim()) errors.push("Overview summary is required.");
  for (const decision of snapshot.caseStudy.decisions ?? [])
    if (!validVisualDecision(decision)) errors.push("Complete every Decision Explorer field.");
  const comparison = snapshot.caseStudy.comparison;
  if (comparison && (!comparison.before?.id || !comparison.after?.id))
    errors.push("Before/After needs both images.");
  for (const id of visualMediaIds(snapshot))
    if (!id.trim()) errors.push("A selected image has an invalid ID.");
  const media = [
    snapshot.media.cover,
    ...snapshot.media.gallery,
    comparison?.before,
    comparison?.after,
    snapshot.caseStudy.architectureDiagram,
    snapshot.caseStudy.systemMedia?.tokens,
    snapshot.caseStudy.systemMedia?.components,
    snapshot.caseStudy.systemMedia?.interactions,
    snapshot.caseStudy.engineeringMedia,
  ];
  if (media.some((asset) => asset?.id && !asset.alt?.trim()))
    errors.push("Every selected image needs alt text.");
  return errors;
}

export function isVisualSnapshot(value: unknown): value is VisualCaseStudySnapshot {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<VisualCaseStudySnapshot>;
  const study = item.caseStudy;
  const decisions = study?.decisions;
  return (
    item.schemaVersion === 1 &&
    typeof item.projectId === "string" &&
    !!item.project &&
    typeof item.project.name === "string" &&
    typeof item.project.tagline === "string" &&
    Array.isArray(item.project.focus) &&
    item.project.focus.every((text) => typeof text === "string") &&
    Array.isArray(item.project.contribution) &&
    item.project.contribution.every((text) => typeof text === "string") &&
    !!item.media &&
    Array.isArray(item.media.gallery) &&
    item.media.gallery.every(
      (media) => media && typeof media.id === "string" && typeof media.alt === "string",
    ) &&
    !!item.caseStudy &&
    typeof item.caseStudy === "object" &&
    (decisions === undefined ||
      (Array.isArray(decisions) &&
        decisions.every(
          (decision) =>
            decision &&
            typeof decision.id === "string" &&
            typeof decision.challenge === "string" &&
            typeof decision.context === "string" &&
            typeof decision.rationale === "string" &&
            typeof decision.result === "string" &&
            Array.isArray(decision.constraints) &&
            decision.constraints.every((constraint) => typeof constraint === "string") &&
            Array.isArray(decision.alternatives) &&
            decision.alternatives.length > 0 &&
            decision.alternatives.every(
              (option) => typeof option.label === "string" && typeof option.note === "string",
            ) &&
            Number.isInteger(decision.chosenIndex) &&
            decision.chosenIndex >= 0 &&
            decision.chosenIndex < decision.alternatives.length,
        )))
  );
}
