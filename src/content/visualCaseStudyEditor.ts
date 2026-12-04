import type { Decision } from "../data/projects";
import type { MediaAsset } from "./types";
import { masarCustomContent } from "./masarCustomPreview";
import type { VisualCaseStudySnapshot } from "./visualCaseStudy";

export type EditHistory = {
  past: VisualCaseStudySnapshot[];
  present: VisualCaseStudySnapshot;
  future: VisualCaseStudySnapshot[];
};
export const startHistory = (snapshot: VisualCaseStudySnapshot): EditHistory => ({
  past: [],
  present: snapshot,
  future: [],
});

export function commitEdit(history: EditHistory, next: VisualCaseStudySnapshot): EditHistory {
  if (JSON.stringify(history.present) === JSON.stringify(next)) return history;
  return { past: [...history.past.slice(-49), history.present], present: next, future: [] };
}

export function undoEdit(history: EditHistory): EditHistory {
  if (!history.past.length) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past.at(-1)!,
    future: [history.present, ...history.future],
  };
}

export function redoEdit(history: EditHistory): EditHistory {
  if (!history.future.length) return history;
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
  };
}

/** Only known snapshot roots are editable. Input never writes to the live project row. */
export function editField(
  snapshot: VisualCaseStudySnapshot,
  field: string,
  value: unknown,
): VisualCaseStudySnapshot {
  const parts = field.split(".");
  if (!["project", "media", "caseStudy"].includes(parts[0]) || parts.length < 2)
    throw new Error("Unknown visual field");
  const copy = structuredClone(snapshot) as Record<string, any>;
  let target: Record<string, any> = copy;
  for (const [index, part] of parts.slice(0, -1).entries()) {
    if (!(part in target) || target[part] == null)
      target[part] =
        field.startsWith("caseStudy.comparison.") && part === "comparison"
          ? { id: crypto.randomUUID(), type: "comparison", order: 0 }
          : /^\d+$/.test(parts[index + 1] ?? "")
            ? []
            : {};
    target = target[part];
  }
  target[parts.at(-1)!] = value;
  return copy as VisualCaseStudySnapshot;
}

/** Stage the approved human-feedback correction in an unsaved MASAR snapshot. */
export function stageMasarHumanFeedback(
  snapshot: VisualCaseStudySnapshot,
): VisualCaseStudySnapshot {
  if (snapshot.projectId !== "project-masar" || !snapshot.caseStudy.customMasar)
    throw new Error("Human feedback can only be staged for the existing MASAR custom story.");
  let next = editField(
    snapshot,
    "caseStudy.customMasar.humanFeedback",
    structuredClone(masarCustomContent.humanFeedback),
  );
  next = editField(next, "caseStudy.customMasar.evidenceIntro", masarCustomContent.evidenceIntro);
  next = editField(next, "caseStudy.customMasar.evidenceLimit", masarCustomContent.evidenceLimit);
  return editField(
    next,
    "caseStudy.customMasar.metrics.2",
    structuredClone(masarCustomContent.metrics[2]),
  );
}

/** An explicitly selected image replaces a MASAR static visual; clearing it restores that visual. */
export function withMasarMediaAssignments(
  before: VisualCaseStudySnapshot,
  next: VisualCaseStudySnapshot,
): VisualCaseStudySnapshot {
  if (before.projectId !== "project-masar" || !next.caseStudy.customMasar) return next;
  const flags = { ...next.caseStudy.customMasar.mediaAssignments };
  if (before.media.cover?.id !== next.media.cover?.id) flags.cover = Boolean(next.media.cover?.id);
  const gallery = Array.from({ length: 4 }, (_, index) => Boolean(flags.gallery?.[index]));
  for (let index = 0; index < 4; index++)
    if (before.media.gallery[index]?.id !== next.media.gallery[index]?.id)
      gallery[index] = Boolean(next.media.gallery[index]?.id);
  if (gallery.some(Boolean) || flags.gallery) flags.gallery = gallery;
  if (before.caseStudy.comparison?.before?.id !== next.caseStudy.comparison?.before?.id)
    flags.before = Boolean(next.caseStudy.comparison?.before?.id);
  if (before.caseStudy.comparison?.after?.id !== next.caseStudy.comparison?.after?.id)
    flags.after = Boolean(next.caseStudy.comparison?.after?.id);
  return editField(next, "caseStudy.customMasar.mediaAssignments", flags);
}

export function changeInlineText(
  snapshot: VisualCaseStudySnapshot,
  field: string,
  text: string,
): VisualCaseStudySnapshot {
  if (field === "project.contribution")
    return editField(
      snapshot,
      field,
      text
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    );
  return editField(snapshot, field, text);
}

export function replaceVisualMedia(
  snapshot: VisualCaseStudySnapshot,
  field: string,
  media?: MediaAsset,
): VisualCaseStudySnapshot {
  if (field.startsWith("media.gallery.")) {
    const index = Number(field.split(".")[2]);
    if (!Number.isInteger(index) || index < 0 || index > 3)
      throw new Error("Invalid gallery position");
    const gallery = [...snapshot.media.gallery];
    while (gallery.length <= index) gallery.push({ id: "", type: "image", url: "", alt: "" });
    gallery[index] = media ?? { id: "", type: "image", url: "", alt: "" };
    return editField(snapshot, "media.gallery", gallery);
  }
  if (field === "caseStudy.comparison.before" || field === "caseStudy.comparison.after") {
    const comparison = snapshot.caseStudy.comparison ?? {
      id: crypto.randomUUID(),
      type: "comparison" as const,
      order: 0,
    };
    return editField(snapshot, "caseStudy.comparison", {
      ...comparison,
      [field.split(".")[2]]: media,
    });
  }
  return editField(snapshot, field, media);
}

export const blankDecision = (): Decision => ({
  id: crypto.randomUUID(),
  challenge: "",
  context: "",
  alternatives: [{ label: "", note: "" }],
  constraints: [],
  chosenIndex: 0,
  rationale: "",
  result: "",
});
