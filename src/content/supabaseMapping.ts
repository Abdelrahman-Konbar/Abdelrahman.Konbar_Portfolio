import type { CaseStudyBlock, MediaAsset } from "./types";
import type { Project } from "../data/projects";
import { caseStudyFromBlocks } from "./caseStudySections.ts";

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === "object" && value !== null;
const stringValue = (value: unknown, fallback = "") =>
  typeof value === "string" ? value : fallback;
const stringList = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

export function blockMediaIds(rows: readonly UnknownRecord[]): string[] {
  return [
    ...new Set(
      rows.flatMap((row) => {
        const payload = isRecord(row.payload) ? row.payload : {};
        return [
          payload.mediaId,
          payload.beforeMediaId,
          payload.afterMediaId,
          ...(Array.isArray(payload.mediaIds) ? payload.mediaIds : []),
        ].filter((id): id is string => typeof id === "string" && Boolean(id));
      }),
    ),
  ];
}

export function hydratePublishedBlocks(
  rows: readonly UnknownRecord[],
  mediaRows: readonly unknown[],
): CaseStudyBlock[] {
  const mediaById = new Map<string, MediaAsset>();
  for (const row of mediaRows) {
    const media = mapMediaAsset(row);
    if (media) mediaById.set(media.id, { ...media, url: "" });
  }
  return rows
    .map((record) => {
      const payload = isRecord(record.payload) ? record.payload : {};
      const media =
        typeof payload.mediaId === "string" ? mediaById.get(payload.mediaId) : undefined;
      const gallery = Array.isArray(payload.mediaIds)
        ? payload.mediaIds
            .map((id) => {
              const asset = mediaById.get(String(id));
              const alts = isRecord(payload.alts) ? payload.alts : {};
              return asset && typeof alts[asset.id] === "string"
                ? { ...asset, alt: alts[asset.id] as string }
                : asset;
            })
            .filter((asset): asset is MediaAsset => Boolean(asset))
        : [];
      const block: UnknownRecord = {
        ...payload,
        id: record.id,
        type: record.block_type,
        order: record.display_order,
      };
      if (media && (block.type === "image" || block.type === "diagram"))
        block.media =
          typeof payload.alt === "string" && payload.alt.trim()
            ? { ...media, alt: payload.alt }
            : media;
      if (block.type === "gallery") block.images = gallery;
      if (block.type === "comparison") {
        const before =
          typeof payload.beforeMediaId === "string"
            ? mediaById.get(payload.beforeMediaId)
            : undefined;
        const after =
          typeof payload.afterMediaId === "string"
            ? mediaById.get(payload.afterMediaId)
            : undefined;
        if (before)
          block.before =
            typeof payload.beforeAlt === "string" && payload.beforeAlt.trim()
              ? { ...before, alt: payload.beforeAlt }
              : before;
        if (after)
          block.after =
            typeof payload.afterAlt === "string" && payload.afterAlt.trim()
              ? { ...after, alt: payload.afterAlt }
              : after;
      }
      return block;
    })
    .filter(isCaseStudyBlock);
}

export function isCaseStudyBlock(value: unknown): value is CaseStudyBlock {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.order !== "number" ||
    typeof value.type !== "string"
  )
    return false;
  return [
    "heading",
    "richText",
    "image",
    "gallery",
    "quote",
    "callout",
    "comparison",
    "decision",
    "diagram",
    "outcomes",
  ].includes(value.type);
}

export function mapMediaAsset(row: unknown): MediaAsset | undefined {
  if (!isRecord(row)) return undefined;
  const id = stringValue(row.id);
  const storagePath = stringValue(row.storage_path);
  const bucket = stringValue(row.bucket);
  if (!id || !storagePath || !bucket || row.is_public !== true) return undefined;

  return {
    id,
    type: stringValue(row.media_type, "image") as MediaAsset["type"],
    // The adapter replaces this storage reference with a public URL before returning it.
    url: storagePath,
    alt: stringValue(row.alt_text),
    ...(typeof row.width === "number" ? { width: row.width } : {}),
    ...(typeof row.height === "number" ? { height: row.height } : {}),
    ...(typeof row.caption === "string" ? { caption: row.caption } : {}),
  };
}

export function mapPublishedProject(
  row: UnknownRecord,
  media: { cover?: MediaAsset; gallery: MediaAsset[] },
  blocks: CaseStudyBlock[],
): Project | undefined {
  const id = stringValue(row.id);
  const slug = stringValue(row.slug);
  if (!id || !slug || row.status !== "published") return undefined;

  return {
    id,
    slug,
    status: "published",
    publishedAt: stringValue(row.published_at) || undefined,
    order: typeof row.display_order === "number" ? row.display_order : 0,
    name: stringValue(row.name),
    nameAlt: stringValue(row.name_alt) || undefined,
    index: stringValue(row.project_index),
    category: stringValue(row.category),
    kind: stringValue(row.kind),
    tagline: stringValue(row.tagline),
    description: stringValue(row.description),
    focus: stringList(row.focus),
    contribution: stringList(row.contribution),
    atmosphere: (stringValue(row.atmosphere) || "architectural") as Project["atmosphere"],
    featured: row.featured === true,
    media,
    caseStudy: caseStudyFromBlocks(blocks),
  };
}
