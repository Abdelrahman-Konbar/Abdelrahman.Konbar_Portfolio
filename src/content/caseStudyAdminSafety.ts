export type StoredBlock = { id: string; project_id: string; display_order: number };

/** A successful, complete owner read can legitimately contain zero blocks. */
export function caseStudyLoadError(
  projectId: string,
  blocks: StoredBlock[] | null,
  count: number | null,
): string | null {
  if (!blocks || count === null || count !== blocks.length)
    return "The existing blocks could not be read completely. Editing is paused; retry loading.";
  const ids = new Set<string>();
  const orders = new Set<number>();
  for (const block of blocks) {
    if (
      !block.id ||
      block.project_id !== projectId ||
      !Number.isInteger(block.display_order) ||
      block.display_order < 0 ||
      ids.has(block.id) ||
      orders.has(block.display_order)
    )
      return "The returned block IDs or order are inconsistent. Editing is paused; retry loading.";
    ids.add(block.id);
    orders.add(block.display_order);
  }
  return null;
}

export function nextBlockOrder(blocks: Pick<StoredBlock, "display_order">[]): number {
  return Math.max(-1, ...blocks.map((block) => Number(block.display_order))) + 1;
}

export function sameBlockOrder(
  saved: Pick<StoredBlock, "id" | "display_order">[],
  latest: Pick<StoredBlock, "id" | "display_order">[] | null,
  count: number | null,
): boolean {
  if (!latest || count !== saved.length || latest.length !== saved.length) return false;
  const latestById = new Map(latest.map((block) => [block.id, block.display_order]));
  return saved.every((block) => latestById.get(block.id) === block.display_order);
}

export function isDisplayOrderConflict(error: { code?: string; message?: string }): boolean {
  return (
    error.code === "23505" &&
    (error.message ?? "").includes("case_study_blocks_project_id_display_order_key")
  );
}
