export type PublicationStatus = "draft" | "published" | "archived";

export type PublishingInfo = {
  status: PublicationStatus;
  publishedAt?: string;
  order: number;
};

export type MediaType = "image" | "video" | "document";

/** A CMS-neutral media reference. `url` can later become a signed storage URL. */
export type MediaAsset = {
  id: string;
  type: MediaType;
  url: string;
  alt: string;
  width?: number;
  height?: number;
  caption?: string;
  focalPoint?: { x: number; y: number };
};

export type RichTextBlock = { id: string; type: "richText"; order: number; body: string };
export type HeadingBlock = {
  id: string;
  type: "heading";
  order: number;
  text: string;
  level?: 2 | 3;
};
export type ImageBlock = {
  id: string;
  type: "image";
  order: number;
  media: MediaAsset;
  caption?: string;
  alt?: string;
};
export type GalleryBlock = {
  id: string;
  type: "gallery";
  order: number;
  images: MediaAsset[];
  alts?: Record<string, string>;
  captions?: Record<string, string>;
};
export type QuoteBlock = {
  id: string;
  type: "quote";
  order: number;
  quote: string;
  attribution?: string;
};
export type CalloutBlock = {
  id: string;
  type: "callout";
  order: number;
  title: string;
  body: string;
  showNotice?: boolean;
};
export type ComparisonBlock = {
  id: string;
  type: "comparison";
  order: number;
  before?: MediaAsset;
  after?: MediaAsset;
  beforeLabel?: string;
  afterLabel?: string;
  beforeAlt?: string;
  afterAlt?: string;
};
export type DecisionBlock = {
  id: string;
  type: "decision";
  order: number;
  decisionId: string;
  decision?: import("../data/projects").Decision;
};
export type DiagramBlock = {
  id: string;
  type: "diagram";
  order: number;
  media?: MediaAsset;
  description?: string;
  alt?: string;
};
export type OutcomesBlock = { id: string; type: "outcomes"; order: number; items: string[] };

/** Ordered, CMS-ready blocks. Presentation remains intentionally independent of any CMS vendor. */
export type CaseStudyBlock = (
  | HeadingBlock
  | RichTextBlock
  | ImageBlock
  | GalleryBlock
  | QuoteBlock
  | CalloutBlock
  | ComparisonBlock
  | DecisionBlock
  | DiagramBlock
  | OutcomesBlock
) & { sectionId?: CaseStudySectionId; slot?: string };

export const caseStudySections = [
  { id: "overview", label: "Overview" },
  { id: "problem", label: "The problem" },
  { id: "role", label: "My role" },
  { id: "research", label: "Research & discovery" },
  { id: "decisions", label: "Strategy & UX decisions" },
  { id: "architecture", label: "Information architecture & workflows" },
  { id: "exploration", label: "Design exploration & iterations" },
  { id: "product", label: "The product" },
  { id: "system", label: "Design system & interaction details" },
  { id: "engineering", label: "Design engineering & implementation" },
  { id: "outcomes", label: "Outcomes & learnings" },
] as const;
export type CaseStudySectionId = (typeof caseStudySections)[number]["id"];

export type SocialLink = {
  label: string;
  url: string;
  isPlaceholder?: boolean;
};

export type SeoMetadata = {
  title: string;
  description: string;
};
