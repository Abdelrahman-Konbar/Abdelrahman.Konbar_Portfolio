export const masarCustomContent = {
  title: "MASAR",
  tagline: "Bringing order to the moving parts of construction.",
  summary:
    "MASAR is a construction operations platform connecting material requests, approvals, procurement, receiving, and financial visibility across roles.",
  ownership:
    "I designed and developed the system to make complex operational handoffs easier to understand, trace, and act on.",
  problem:
    "Construction operations depend on connected decisions across site teams, management, procurement, and finance. When information loses its context between workflows, coordinating those decisions becomes harder.",
  systemDecision:
    "I organized the experience around the record that carries each decision: a cost-coded request, its approval, supplier offers, the award, and accepted receipt. Roles see what they need at the handoff; Cost Control stays visible across the process.",
  role: "I independently defined, designed, developed, and evaluated MASAR. My responsibilities spanned product scoping, workflow architecture, UX/UI design, frontend and backend engineering, integration, and verification.",
  principles: ["Traceable workflows", "Decision-relevant information", "Role-aware actions"],
  research: {
    intro:
      "I mapped the relationships between material requests, approvals, supplier selection, purchasing, receiving, and financial control.",
    finding:
      "The approval queue exposed decision actions but no direct link to the underlying Material Request.",
    response:
      "I added View Request, paginated retrieval, and a route back to the queue with search context preserved.",
  },
  decision: {
    title: "Supplier comparison",
    challenge:
      "How might procurement compare supplier offers quickly without hiding the information needed for a responsible purchasing decision?",
    alternatives: [
      {
        title: "Price-only ranking",
        body: "A simple, scannable ranking that prioritizes cost but hides important delivery and offer information.",
      },
      {
        title: "Side-by-side comparison",
        body: "A focused comparison that presents prices, lead times, and offer states together, allowing users to evaluate trade-offs.",
      },
    ],
    rationale:
      "I selected side-by-side comparison to keep the main purchasing criteria within one visual field. The interface emphasizes comparable information while leaving the final decision to the authorized user.",
    result:
      "The implemented comparison presents relevant offer information together; no human outcome is attributed to this design decision.",
  },
  supplierPriceOnlyCaption:
    "A price ranking alone leaves delivery and offer state out of the immediate comparison.",
  supplierContextCaption:
    "These criteria sit together so the authorized purchaser can weigh the trade-off; the award is still a human decision.",
  supplierEvidenceNote:
    "Price-only ranking is an illustrative design trade-off, not a documented historical prototype.",
  workflow: [
    "Material Request",
    "Approval",
    "RFQ",
    "Supplier Quotations",
    "Comparison & Award",
    "Purchase Order",
    "Goods Receiving",
  ],
  workflowDetails: [
    {
      owner: "Site engineer",
      detail: "Initiates a material need with project context and cost coding.",
    },
    { owner: "Manager", detail: "Reviews the request against the configured approval path." },
    { owner: "Procurement", detail: "Invites suppliers to quote against the request." },
    {
      owner: "Suppliers / procurement",
      detail: "Offers retain their prices, delivery terms, and status.",
    },
    { owner: "Authorized purchaser", detail: "Compares offers and makes the award decision." },
    {
      owner: "Procurement",
      detail: "The purchase order carries the awarded quantities and rates.",
    },
    { owner: "Receiving team", detail: "Records accepted quantities, including partial receipts." },
  ],
  financialVisibility:
    "Cost Control remains visible across the process: budget, commitments, accepted receipt value, and posted expenses describe different states.",
  exploration: {
    before:
      "Pending decisions lacked direct navigation to their source material requests in the original interface.",
    after:
      "View Request navigation, improved retrieval beyond the initial 20-record limit, preserved approval-queue context, and permission-aware access.",
    verification:
      "The updated workflow passed browser-based checks. No human task success rate has been measured.",
  },
  approvalGap: "The original queue had no direct View Request action for its source record.",
  approvalIntervention:
    "Direct request navigation · improved retrieval · preserved queue context · permission-aware access.",
  approvalBeforeCaption:
    "BEFORE / The pending row offered a decision, but no direct route to its Material Request.",
  approvalAfterCaption: "AFTER / View Request appears alongside the protected approval actions.",
  approvalChanged:
    "The added View Request action reaches the linked Material Request without losing the approval queue's context.",
  approvalProtected:
    "Opening the record respects company and project access; approval remains a separate backend-validated action.",
  approvalEvidenceNote:
    "These source screenshots show different queue states, so the comparison highlights the navigation change rather than matching individual records. The correction passed technical and browser checks. No human task success rate has been measured.",
  productIntro:
    "Project visibility, supplier evaluation, cost control and reporting in a role-aware experience.",
  productEvidenceNote:
    "Authentic MASAR interface screenshots from a functional demonstration environment with synthetic business records. Select a screen to inspect its full original image.",
  evidenceIntro:
    "Technical tests verify specific workflow paths. Human usability outcomes remain an open research question.",
  evidenceLimit:
    "The product research record explicitly states that no human study results were collected. These automated pilot paths do not establish usability, adoption, or commercial impact.",
  engineeringIntro:
    "The navigation fix works only when retrieval, context and permissions work together.",
  metrics: [
    {
      value: "05",
      label: "Scripted paths",
      detail: "Five role-based scenarios passed in a local browser and API technical pilot.",
    },
    {
      value: "01",
      label: "Navigation correction",
      detail:
        "Direct View Request access and paginated approval retrieval were checked against the implementation.",
    },
    {
      value: "—",
      label: "Human outcomes",
      detail:
        "No participant-level task results or SEQ ratings have been collected in the product research record.",
    },
  ],
  engineering:
    "I built MASAR using React, TypeScript, NestJS, Prisma, and PostgreSQL. Protected actions are enforced through backend permissions, while business records maintain relationships across requests, approvals, purchasing, and receiving.",
  approvalEngineering: [
    {
      title: "Find the pending item",
      detail: "Paginated retrieval brings approvals beyond the first page into the queue.",
    },
    {
      title: "Keep its context",
      detail:
        "View Request opens the linked Material Request while retaining the queue's search and navigation context.",
    },
    {
      title: "Respect access scope",
      detail: "The linked record is retrieved within company and project permissions.",
    },
    {
      title: "Protect the decision",
      detail: "Approval and rejection remain separate actions validated by the backend.",
    },
  ],
  modules: [
    {
      name: "Project portfolio",
      image: "projects",
      alt: "Authentic MASAR projects screen in Arabic",
      note: "Understand project status and operational progress.",
    },
    {
      name: "Supplier comparison",
      image: "suppliers",
      alt: "Authentic MASAR quote comparison screen in Arabic",
      note: "Evaluate offers using comparable purchasing criteria.",
    },
    {
      name: "Cost control",
      image: "cost-control",
      alt: "Authentic MASAR cost control screen in Arabic",
      note: "Distinguish budgets, commitments, and expenses.",
    },
    {
      name: "Reporting",
      image: "reports",
      alt: "Authentic MASAR reports screen in Arabic",
      note: "Explore project and portfolio operational information.",
    },
  ],
  reflection:
    "MASAR taught me that clarity in operational software lives between screens: the request behind an approval, the evidence behind an award, and the authority behind each decision.",
} as const;

type Editable<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? Editable<U>[]
    : T extends object
      ? { [K in keyof T]: Editable<T[K]> }
      : T;

export type MasarCustomContent = Editable<typeof masarCustomContent> & {
  mediaAssignments?: { cover?: boolean; gallery?: boolean[]; before?: boolean; after?: boolean };
};
export const editableMasarCustomContent: MasarCustomContent = structuredClone(
  masarCustomContent,
) as unknown as MasarCustomContent;

export const masarPreviewMedia = {
  hero: new URL("../assets/masar-preview/hero.png", import.meta.url).href,
  workflow: new URL("../assets/masar-preview/workflow.png", import.meta.url).href,
  comparison: new URL("../assets/masar-preview/supplier-comparison.png", import.meta.url).href,
  foundations: new URL("../assets/masar-preview/foundations.png", import.meta.url).href,
  components: new URL("../assets/masar-preview/components.png", import.meta.url).href,
  states: new URL("../assets/masar-preview/states.png", import.meta.url).href,
  engineering: new URL("../assets/masar-preview/engineering.png", import.meta.url).href,
  before: new URL("../assets/masar-preview/approvals-before.png", import.meta.url).href,
  after: new URL("../assets/masar-preview/approvals-after.png", import.meta.url).href,
} as const;

export const masarModuleImages = [
  new URL("../assets/masar-preview/projects.png", import.meta.url).href,
  new URL("../assets/masar-preview/suppliers.png", import.meta.url).href,
  new URL("../assets/masar-preview/cost-control.png", import.meta.url).href,
  new URL("../assets/masar-preview/reports.png", import.meta.url).href,
] as const;
