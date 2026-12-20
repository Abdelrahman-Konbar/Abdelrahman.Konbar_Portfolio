import type {
  CaseStudyBlock,
  CaseStudySectionId,
  ComparisonBlock,
  MediaAsset,
  PublishingInfo,
} from "../content/types";
import type { MasarCustomContent } from "../content/masarCustomPreview";

export type Atmosphere = "architectural" | "operational" | "clinical";

export type DecisionOption = { label: string; note: string };
export type Decision = {
  id: string;
  challenge: string;
  context: string;
  alternatives: DecisionOption[];
  constraints: string[];
  chosenIndex: number;
  rationale: string;
  result: string;
  isSample?: boolean;
};

/**
 * Case-study content. Every field is optional — the template renders an
 * elegant, clearly labelled placeholder for anything not yet written.
 * Shape is CMS-ready: map these fields 1:1 to collection fields later.
 */
export type CaseStudy = {
  /** Project-specific MASAR presentation, stored inside the existing versioned snapshot. */
  customMasar?: MasarCustomContent;
  /** Internal renderer hint for the versioned visual template; never a content field. */
  visualTemplate?: boolean;
  statusLabel?: string;
  noticeText?: string;
  showNotice?: boolean;
  summary?: string;
  businessProblem?: string;
  userProblem?: string;
  responsibilities?: string[];
  research?: string; // only include when research was actually conducted
  strategy?: string;
  decisions?: Decision[];
  architecture?: string;
  exploration?: string;
  productDescription?: string;
  designSystem?: string;
  engineering?: string;
  outcomes?: string[]; // verified outcomes only
  learnings?: string;
  comparison?: ComparisonBlock;
  architectureDiagram?: MediaAsset;
  architectureDiagramDescription?: string;
  systemMedia?: Partial<Record<"tokens" | "components" | "interactions", MediaAsset>>;
  engineeringMedia?: MediaAsset;
  engineeringMediaCaption?: string;
  sectionBlocks?: Partial<Record<CaseStudySectionId, CaseStudyBlock[]>>;
  /** Future CMS-managed blocks. Empty until verified project material is available. */
  blocks?: CaseStudyBlock[];
};

export type Project = PublishingInfo & {
  id: string;
  slug: string;
  name: string;
  nameAlt?: string;
  index: string;
  category: string;
  kind: string;
  tagline: string;
  description: string;
  focus: string[];
  contribution: string[];
  atmosphere: Atmosphere;
  featured: boolean;
  media: { cover?: MediaAsset; gallery?: MediaAsset[] };
  caseStudy: CaseStudy;
};

export const projects: Project[] = [
  {
    id: "project-masar",
    slug: "masar",
    status: "draft",
    order: 1,
    name: "MASAR",
    nameAlt: "مسار",
    index: "01",
    category: "Enterprise construction management",
    kind: "Enterprise platform",
    tagline: "Bringing order to the moving parts of construction.",
    description:
      "An enterprise platform for construction project operations — where procurement, approvals, and role-based work meet in one bilingual product.",
    focus: [
      "Complex enterprise workflows",
      "Project operations",
      "Role-based experiences",
      "Procurement & approvals",
      "Bilingual interfaces (AR / EN)",
    ],
    contribution: ["UX architecture", "Interface design", "Design engineering"],
    atmosphere: "architectural",
    featured: true,
    media: {},
    caseStudy: {},
  },
  {
    id: "project-meridian",
    slug: "meridian",
    status: "draft",
    order: 2,
    name: "MERIDIAN",
    index: "02",
    category: "Logistics operations",
    kind: "Multi-portal platform",
    tagline: "One operation, seen clearly from every role.",
    description:
      "A logistics operations platform spanning multiple portals — connecting the roles, shipment workflows, and operational visibility that keep goods moving.",
    focus: [
      "Interconnected operational roles",
      "Shipment workflows",
      "Operational visibility",
      "Information architecture",
      "Complex systems thinking",
    ],
    contribution: ["Information architecture", "Systems design", "Interface design"],
    atmosphere: "operational",
    featured: true,
    media: {
      cover: {
        id: "meridian-control-tower-cover",
        type: "image",
        url: "/meridian/01-operations/control-tower.png",
        alt: "MERIDIAN operations Control Tower",
      },
    },
    caseStudy: {},
  },
  {
    id: "project-pharmacyos",
    slug: "pharmacyos",
    status: "draft",
    order: 3,
    name: "PharmacyOS",
    index: "03",
    category: "Pharmacy management",
    kind: "Product demonstration",
    tagline: "The everyday work of a pharmacy, made calm.",
    description:
      "A pharmacy management product demonstration covering inventory and sales workflows, built with a focus on usability and a coherent interface system.",
    focus: [
      "Inventory",
      "Sales workflows",
      "Product usability",
      "Interface systems",
      "Functional implementation",
    ],
    contribution: ["Product design", "Interface system", "Front-end implementation"],
    atmosphere: "clinical",
    featured: false,
    media: {},
    caseStudy: {},
  },
];

// Illustrates the Decision Explorer format. Not project history.
export const sampleDecision: Decision = {
  id: "sample-unified-approval-queue",
  isSample: true,
  challenge: "How should pending approvals surface for someone who approves across many projects?",
  context:
    "Sample scenario used to demonstrate the format. Real decisions from each project will replace this content.",
  alternatives: [
    {
      label: "Notifications only",
      note: "Lightweight, but approvals get buried among unrelated alerts.",
    },
    { label: "Per-project inbox", note: "Clear ownership, but forces constant context-switching." },
    {
      label: "Unified approval queue",
      note: "One prioritised list across projects with inline context.",
    },
  ],
  constraints: [
    "Approvers work across several projects at once",
    "Each request needs enough context to decide without leaving",
    "Permissions differ per role and project",
  ],
  chosenIndex: 2,
  rationale:
    "A unified queue matches how approvers actually think — by urgency, not by project — while inline context reduces navigation.",
  result:
    "The resulting experience would be shown here with real imagery and only verified observations.",
};

export const getProject = (slug: string) => projects.find((p) => p.slug === slug);
export const nextProject = (slug: string) => {
  const visible = projects.filter((p) => p.slug !== "pharmacyos");
  const i = visible.findIndex((p) => p.slug === slug);
  return visible[(i + 1) % visible.length];
};

/** Stable ordered block access for a future CMS renderer. */
export const getCaseStudyBlocks = (project: Project) =>
  [...(project.caseStudy.blocks ?? [])].sort((a, b) => a.order - b.order);
