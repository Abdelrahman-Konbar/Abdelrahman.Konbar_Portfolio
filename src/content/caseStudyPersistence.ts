export type OrderedBlock = { id: string; display_order: number };

export function blockForSave<
  T extends OrderedBlock & {
    block_type: string;
    payload: Record<string, unknown>;
    status: "draft" | "published" | "archived";
    published_at?: string | null;
  },
>(block: T, now: string): T & { payload: Record<string, unknown>; published_at: string | null } {
  return {
    ...block,
    payload: { ...block.payload, id: block.id, type: block.block_type, order: block.display_order },
    published_at: block.status === "published" ? block.published_at || now : null,
  };
}

/**
 * Swap two persisted rows without colliding with UNIQUE(project_id, display_order).
 * A failed step restores the original order before reporting the failure.
 */
export async function swapBlockOrder(
  upper: OrderedBlock,
  lower: OrderedBlock,
  temporaryOrder: number,
  update: (id: string, order: number) => Promise<void>,
): Promise<void> {
  if (temporaryOrder <= Math.max(upper.display_order, lower.display_order))
    throw new Error("Temporary order must be unused and above existing orders.");
  let phase = 0;
  try {
    await update(upper.id, temporaryOrder);
    phase = 1;
    await update(lower.id, upper.display_order);
    phase = 2;
    await update(upper.id, lower.display_order);
  } catch (error) {
    try {
      if (phase === 2) await update(lower.id, lower.display_order);
      if (phase >= 1) await update(upper.id, upper.display_order);
    } catch {
      throw new Error(
        "Reordering failed and automatic restoration failed. Reload and review order before editing again.",
      );
    }
    throw error;
  }
}
