type StoredBlock = { block_type: string; display_order: number; status: string };

/** MASAR's two pre-existing drafts must be visible before the editor can write. */
export function caseStudyLoadError(projectId: string, blocks: StoredBlock[]): string | null {
  if (projectId !== "project-masar") return null;
  const drafts = blocks.filter((block) => block.status === "draft");
  if (
    !drafts.some((block) => block.block_type === "heading") ||
    !drafts.some((block) => block.block_type === "richText")
  )
    return "MASAR's two existing draft blocks were not returned. Editing is paused to protect their order. Reload and check the owner session before saving.";
  return null;
}

export function nextBlockOrder(blocks: Pick<StoredBlock, "display_order">[]): number {
  return Math.max(-1, ...blocks.map((block) => Number(block.display_order))) + 1;
}
