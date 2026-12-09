export type MeridianRole = "Operations" | "Warehouse" | "Driver" | "Customer" | "Carrier";
export type MeridianAssetRecord = {
  id: string;
  path: string;
  portal: MeridianRole;
  featuredShipment: boolean;
  scene: string;
  publicationStatus: "review";
  alt: string;
};

const root = `${import.meta.env?.BASE_URL ?? "/"}meridian`;
const image = (path: string) => `${root}/${path}`;

export const meridianAssets = {
  hero: image("01-operations/control-tower.png"),
  operationsControlTower: image("01-operations/control-tower.png"),
  operationsDashboard: image("01-operations/operations-analytics.png"),
  warehouseDashboard: image("02-warehouse/warehouse-dashboard.png"),
  customerDashboard: image("04-customer/customer-dashboard.png"),
  carrierDashboard: image("05-carrier/carrier-dashboard.png"),
  driverHome: image("03-driver/driver-home-mobile.png"),
  register: image("01-operations/operations-shipment-register.png"),
  operations: image("01-operations/operations-featured-shipment-detail.png"),
  warehouse: image("02-warehouse/warehouse-featured-handover.png"),
  preparation: image("02-warehouse/warehouse-featured-preparation.png"),
  carrier: image("05-carrier/carrier-featured-trip.png"),
  customer: image("04-customer/customer-featured-tracking.png"),
  documents: image("04-customer/customer-documents.png"),
  driver: image("03-driver/driver-featured-completed-trip-390x844.png"),
  stop: image("03-driver/driver-featured-delivery-stop-390x844.png"),
  pod: image("03-driver/driver-featured-pod-attempt-390x844.png"),
} as const;

const registryEntry = (
  id: string,
  path: string,
  portal: MeridianRole,
  scene: string,
  featuredShipment: boolean,
): MeridianAssetRecord => ({
  id,
  path: image(path),
  portal,
  featuredShipment,
  scene,
  publicationStatus: "review",
  alt: `${portal} product evidence: ${id.replace(/-/g, " ")}`,
});

/** Complete manifest registry. Publication remains review-only until privacy checks. */
const registrySeed: [string, string, MeridianRole, string, boolean][] = [
  [
    "operations-control-tower",
    "01-operations/control-tower.png",
    "Operations",
    "Hero",
    false,
  ],
  [
    "operations-analytics",
    "01-operations/operations-analytics.png",
    "Operations",
    "Evidence",
    false,
  ],
  [
    "operations-dispatch-board",
    "01-operations/operations-dispatch-board.png",
    "Operations",
    "Journey",
    false,
  ],
  [
    "operations-shipment-register",
    "01-operations/operations-shipment-register.png",
    "Operations",
    "Hero",
    false,
  ],
  ["warehouse-dashboard", "02-warehouse/warehouse-dashboard.png", "Warehouse", "Anatomy", false],
  [
    "warehouse-preparation-queue",
    "02-warehouse/warehouse-preparation-queue.png",
    "Warehouse",
    "Handover",
    false,
  ],
  ["warehouse-staging", "02-warehouse/warehouse-staging.png", "Warehouse", "Handover", false],
  ["customer-dashboard", "04-customer/customer-dashboard.png", "Customer", "Anatomy", false],
  ["customer-documents", "04-customer/customer-documents.png", "Customer", "Journey", true],
  [
    "customer-featured-tracking",
    "04-customer/customer-featured-tracking.png",
    "Customer",
    "Journey",
    true,
  ],
  ["customer-orders", "04-customer/customer-orders.png", "Customer", "Journey", false],
  ["carrier-dashboard", "05-carrier/carrier-dashboard.png", "Carrier", "Anatomy", false],
  ["carrier-featured-trip", "05-carrier/carrier-featured-trip.png", "Carrier", "Journey", true],
  ["carrier-offers", "05-carrier/carrier-offers.png", "Carrier", "Anatomy", false],
  ["carrier-trips", "05-carrier/carrier-trips.png", "Carrier", "Anatomy", false],
  [
    "warehouse-featured-handover",
    "02-warehouse/warehouse-featured-handover.png",
    "Warehouse",
    "Journey",
    true,
  ],
  [
    "warehouse-featured-preparation",
    "02-warehouse/warehouse-featured-preparation.png",
    "Warehouse",
    "Journey",
    true,
  ],
  ["driver-home-mobile", "03-driver/driver-home-mobile.png", "Driver", "Anatomy", false],
  ["driver-trips-mobile", "03-driver/driver-trips-mobile.png", "Driver", "Anatomy", false],
  ["driver-history-mobile", "03-driver/driver-history-mobile.png", "Driver", "Anatomy", false],
  [
    "operations-featured-shipment-detail",
    "01-operations/operations-featured-shipment-detail.png",
    "Operations",
    "Hero",
    true,
  ],
  [
    "driver-featured-completed-trip",
    "03-driver/driver-featured-completed-trip-390x844.png",
    "Driver",
    "Journey",
    true,
  ],
  [
    "driver-featured-delivery-stop",
    "03-driver/driver-featured-delivery-stop-390x844.png",
    "Driver",
    "Journey",
    true,
  ],
  [
    "driver-featured-pod-attempt",
    "03-driver/driver-featured-pod-attempt-390x844.png",
    "Driver",
    "Journey",
    true,
  ],
];
export const meridianAssetRegistry: MeridianAssetRecord[] = registrySeed.map(
  ([id, path, portal, scene, featured]) => registryEntry(id, path, portal, scene, featured),
);

export const meridianRoles: Record<
  MeridianRole,
  {
    question: string;
    priority: string;
    decision: string;
    sharedRecord: string;
    responsibility: string;
    rationale: string;
    image: string;
    captureNote?: string;
  }
> = {
  Operations: {
    question: "What actually happened?",
    priority: "History, exceptions, trips, and events",
    decision: "Make the next operational decision visible.",
    sharedRecord: "Shipment, linked trips, stops, exceptions, and persisted status history.",
    responsibility: "Move from network awareness into record-level investigation and action.",
    rationale: "Operations needs a denser view than a customer or field role. I keep that density organized around the next decision: identify a signal, open the relevant record, then inspect its linked context. A dashboard starts the investigation; it does not replace the shipment record.",
    image: meridianAssets.operations,
  },
  Warehouse: {
    question: "Was responsibility transferred correctly?",
    priority: "Preparation verification and handover acknowledgements",
    decision: "Make preparation and transfer verifiable.",
    sharedRecord: "Shipment preparation, package execution, linked trip, and handover acknowledgements.",
    responsibility: "Verify readiness, loading, and the transfer boundary before transport proceeds.",
    rationale: "A status label cannot prove that the right goods were prepared or accepted. The product records preparation milestones and a separate two-sided handover against the shipment/trip context, so downstream work can rely on a recorded event rather than an optimistic label.",
    image: meridianAssets.warehouse,
  },
  Driver: {
    question: "Was the delivery completed and documented?",
    priority: "The next physical action, stop state, and POD",
    decision: "Reduce field decisions to the action at hand.",
    sharedRecord: "An assigned trip, its stops, the shipment at each stop, delivery attempts, and POD.",
    responsibility: "Execute authorized stops, record outcomes, and review historical delivery evidence.",
    rationale: "The driver works in the field, so route execution is task-led and mobile-first rather than a compressed Control Tower. The API scopes trip reads to the authenticated driver's assignments. GPS availability is stated separately; a completed stop does not imply a live location trace.",
    image: meridianAssets.driver,
  },
  Customer: {
    question: "Has my shipment arrived?",
    priority: "Milestones and accessible documents",
    decision: "Show progress without exposing operational noise.",
    sharedRecord: "The customer's shipment, milestone history, and authorized shipment documents.",
    responsibility: "Understand progress and retrieve relevant delivery documents.",
    rationale: "Customers need a legible account of progress, not internal queue volume, assignment detail, or exception triage. Milestones and documents answer the customer question while the interface explicitly reports that live GPS is unavailable for this shipment.",
    image: meridianAssets.customer,
    captureNote: "Capture qualification: milestone-based progress only. The route illustration is not a GPS trace; live GPS is unavailable for this shipment. This carried-forward screenshot has not been recaptured on the final frontend revision.",
  },
  Carrier: {
    question: "Was the transport assignment fulfilled?",
    priority: "Assigned trip and completion context",
    decision: "Share responsibility without unnecessary access.",
    sharedRecord: "The carrier's accepted offer, assigned trip, resources, shipment links, and completion state.",
    responsibility: "Manage the transport work assigned to the carrier and its completion context.",
    rationale: "A carrier is an organizational partner, not another Operations user. The interface shows the transport work it owns; authorization must enforce that boundary at the API as well as in navigation and presentation.",
    image: meridianAssets.carrier,
    captureNote: "Capture qualification: this carried-forward screen shows a Delivered milestone while trip execution is not yet closed. Carrier closure checks terminal execution, POD, and resolved exceptions; the latest authenticated API read reports this trip as COMPLETED. This image is historical, not current final-state UI evidence.",
  },
};

/** Decision narratives explain professional rationale; they are not claimed as recorded historical research. */
export const meridianDecisionNotes: Record<MeridianRole, {
  problem: string;
  tension: string;
  implementation: string;
  evidence: string;
  significance: string;
}> = {
  Customer: {
    problem: "A customer needs to know whether a shipment is progressing and where to find its documents.",
    tension: "More operational detail can create noise, while an overly simple status can hide what is actually verified.",
    implementation: "I use shipment milestones and document access, and keep unavailable live GPS explicit instead of implying a moving vehicle or precise ETA.",
    evidence: "The authenticated tracking and documents captures show the featured shipment as delivered, with live GPS unavailable.",
    significance: "The customer can understand the delivery state without inheriting the Control Tower's operational workload.",
  },
  Operations: {
    problem: "An operator must see network conditions and then investigate a specific shipment, trip, or exception.",
    tension: "High information density is necessary, but a metric wall does not tell the operator what record or action comes next.",
    implementation: "I connect the Control Tower overview to shipment details, trip context, exceptions, and persisted operational history.",
    evidence: "The Control Tower is a general synthetic overview; the featured shipment detail is a separate authenticated capture with linked persisted records.",
    significance: "Network awareness and record-level truth stay distinct, while the operator can move between them.",
  },
  Carrier: {
    problem: "A transport partner needs to act on accepted work and see the trip and resources relevant to it.",
    tension: "The partner needs enough context to fulfill its responsibility without unrestricted access to internal operations.",
    implementation: "I model carrier work through offers, trips, and assignments; role-scoped API queries enforce the partner boundary.",
    evidence: "The Carrier view connects accepted work, assigned trips, and closure steps. Keeping delivery and trip closure distinct clarifies what is complete and what responsibility remains.",
    significance: "Responsibility is shared through explicit records and authorization rather than a broad copy of Operations.",
  },
  Warehouse: {
    problem: "Transport depends on the correct items being prepared, checked, loaded, and accepted at handover.",
    tension: "A single 'ready' status would hide the difference between preparation progress and transfer of custody.",
    implementation: "I represent preparation and package execution separately from the trip's handover record, including both acknowledgements.",
    evidence: "The authenticated preparation and handover captures show the featured shipment's persisted execution and acknowledgements.",
    significance: "The next role receives a verifiable operational boundary, not an assumed transition.",
  },
  Driver: {
    problem: "A driver needs to act on an authorized trip, complete its stops, record outcomes, and access POD history.",
    tension: "The broader system is dense, but the field interface must preserve task context on a small screen and work honestly with location limits.",
    implementation: "I prioritize assigned trip and stop actions, outcomes, and historical POD; the interface retains natural mobile proportions and distinguishes GPS unavailability.",
    evidence: "The featured trip, delivery-stop, and read-only POD captures were verified at 390×844 for the assigned driver; no GPS trace is claimed.",
    significance: "Field work remains focused while its outcomes reconnect to the same shipment and trip records.",
  },
};

/** Keep the journey stage and the independently selected Role Lens bound to separate narratives. */
export function resolveMeridianDecisionNotes(journeyRole: MeridianRole, lensRole: MeridianRole) {
  return {
    journey: meridianDecisionNotes[journeyRole],
    roleLens: meridianDecisionNotes[lensRole],
  };
}

export const meridianDomainRelations = [
  { id: "order", from: "Order", to: "Shipment", relationship: "0..N shipments · optional orderId", detail: "An Order keeps customer intent and requested lines. The schema allows one order to produce multiple shipments, while a Shipment's orderId is optional, so the link is not required for every shipment." },
  { id: "shipment-trip", from: "Shipment", to: "Trip", relationship: "many ↔ many · TripShipment", detail: "A Shipment and a Trip are different records. The TripShipment join connects one or more shipments to a transport plan; shipment status and trip status keep separate histories." },
  { id: "trip-stop", from: "Trip", to: "Stop", relationship: "1 → many · sequence", detail: "Stops belong to a trip and carry their own sequence and execution state. A StopShipment join connects a stop to the shipment context it serves." },
  { id: "warehouse", from: "Shipment", to: "PreparationTask", relationship: "optional · shipmentId", detail: "PreparationTask is attached to a shipment and records preparation/package execution. Handover is a separate trip-level record, preserving the distinction between readiness and transfer." },
  { id: "handover", from: "Trip", to: "Handover", relationship: "optional · tripId", detail: "Handover belongs to the trip and records acknowledgements from both sides. It is not inferred from a shipment status label." },
  { id: "delivery", from: "DeliveryAttempt", to: "ProofOfDelivery", relationship: "0..1 · deliveryAttemptId", detail: "A DeliveryAttempt references its shipment and optional stop/driver. ProofOfDelivery is a one-to-one record on the attempt; documents hold separately authorized files." },
  { id: "exception", from: "Exception", to: "Shipment / Trip / Stop", relationship: "optional record links", detail: "An Exception may reference a shipment, trip, stop, customer, or carrier and has its own owner and status history. The verified support exception is linked to the featured shipment; this map does not imply an unverified trip/stop link." },
] as const;

export const meridianSystemComparisons = [
  { id: "density", label: "Information density", roles: ["Operations", "Customer"], title: "Different density, same shipment.", body: "Operations needs an overview and paths into record investigation. Customer tracking needs milestones and documents. The system preserves the same shipment meaning while changing what deserves attention." },
  { id: "action", label: "Action hierarchy", roles: ["Driver", "Operations"], title: "Next physical action vs. next operational decision.", body: "The Driver experience gives an assigned stop and its outcome room to lead. Operations can carry more context because the work is investigation and coordination across records." },
  { id: "verification", label: "Verification", roles: ["Warehouse", "Driver"], title: "Preparation and delivery need different proof.", body: "Warehouse records preparation, package execution, and a two-sided handover. Driver records stop execution, delivery outcome, and any linked POD. They join the same shipment journey without becoming the same event." },
  { id: "scope", label: "Responsibility", roles: ["Carrier", "Operations"], title: "Partner scope is an authorization boundary.", body: "Carrier views focus on accepted transport work and its assignments. Operations has broader company-scoped visibility. Hiding a control in the interface alone would not enforce that distinction." },
  { id: "meaning", label: "Consistent meaning", roles: ["Customer", "Operations", "Carrier", "Warehouse", "Driver"], title: "One status vocabulary, role-specific work.", body: "Shipment, trip, stop, attempt, and POD remain distinct records. Each portal can present its own task hierarchy without collapsing their meanings into one generic progress bar." },
] as const;

export const meridianEngineeringLayers = [
  { id: "interface", label: "Interface", components: ["Operations", "Customer", "Carrier", "Warehouse", "Driver"], relation: "role-specific shell → shared domain records", focusRelations: ["shipment-trip", "delivery"], decision: "Keep each portal's task hierarchy distinct, and map API records into the interface state instead of letting a screenshot or prototype state stand in for persisted truth.", evidence: "Five portal implementations; authenticated route captures. The Operations overview is general demo data, while the featured shipment detail is the record-level source.", },
  { id: "authorization", label: "Authorization", components: ["Company scope", "Membership", "Role", "Assignment"], relation: "authenticated user → active context → permitted records", focusRelations: ["shipment-trip", "trip-stop", "handover"], decision: "Scope API reads by tenant and the actor's role/organization/assignment. Driver trip reads are constrained to the linked Driver and its assignments; interface visibility is not the security boundary.", evidence: "Source query filters use companyId and driver assignment; report 15 confirms assigned-trip access and a non-assigned trip lookup returning 404.", },
  { id: "domain", label: "Operational domain", components: ["Order", "Shipment", "Trip", "Stop", "Assignment", "PreparationTask", "Attempt", "Exception"], relation: "explicit foreign keys + join records", focusRelations: meridianDomainRelations.map((item) => item.id), decision: "Keep Shipment, Trip, Stop, Assignment, preparation/handover, delivery attempt, exception, and POD distinct, then link them through the schema's actual relations.", evidence: "Prisma relations: Order→Shipment; Shipment↔Trip through TripShipment; Trip→Stop/Assignment; PreparationTask→Shipment; Handover→Trip; ProofOfDelivery→DeliveryAttempt.", },
  { id: "evidence", label: "Persisted evidence", components: ["Status events", "Execution events", "Documents", "POD"], relation: "actor action → persisted record → authorized read", focusRelations: ["handover", "delivery", "exception"], decision: "Render history and delivery evidence from stored events/documents. When GPS or an evidence surface is unavailable, show that limit instead of synthesizing a route or signature.", evidence: "The featured chain has persisted shipment/trip histories, handover, completed stops, a delivered attempt and synthetic POD metadata; Customer tracking reports liveGpsAvailable=false.", },
] as const;

export const meridianJourney = [
  [
    "Customer",
    "The request",
    "A shipment begins as a customer need, not an internal operations record.",
    meridianAssets.customer,
  ],
  [
    "Operations",
    "The plan",
    "Operational complexity needs a decision system, not a collection of dashboards.",
    meridianAssets.operations,
  ],
  [
    "Carrier",
    "The commitment",
    "An external partner needs the work it owns without unrestricted visibility.",
    meridianAssets.carrier,
  ],
  [
    "Warehouse",
    "The handover",
    "A shipment is not ready simply because its status says it is.",
    meridianAssets.preparation,
  ],
  [
    "Driver",
    "The last mile",
    "The most complex system needs its most focused interface in the field.",
    meridianAssets.driver,
  ],
] as const;

/** Owner-reported research account; participant records were not independently audited. */
export const meridianResearch = {
  title: "From Operational Discovery to Human Validation",
  methodology: 'Research findings and timings are based on owner-reported session records. Participants answered “How easy was the system to use?” on a self-reported, non-standardized rating scale; it was not SUS or a customer satisfaction metric. Original participant-level records are privately retained and were not independently reviewed for this case study.',
  discover: "Before designing MERIDIAN, I spoke with people working in logistics and studied how operational work moved between customers, Operations, Warehouse, Carriers, and Drivers. Competitor analysis then helped me set role-specific information priorities around shipment state, exception responsibility, preparation, handover, and delivery evidence.",
  validate: "Seven people evaluated the first working demo independently: six logistics professionals and one customer testing the Customer portal. All seven were reported to have completed their assigned scenario activities without researcher assistance. The average participant-reported ease-of-use rating (out of 10) was 9.0/10, with an average first-round scenario duration of approximately 05:28.",
  findImprove: "The clearest issue appeared in Operations: people could complete the scenario, but sometimes hesitated before choosing the next action across multiple operational states. I treated this as an information-density and decision-clarity problem, not as a documented task failure. I simplified the Operations interface, clarified states and next actions, and strengthened context continuity between connected portals.",
  retestSummary: "Across the same three Operations participants, mean recorded duration moved from approximately 07:38 to 05:37: a 26.4% reduction in this owner-reported first/second-round comparison.",
  limitation: "The shorter retest durations are a measured difference, not proof that the interface change alone caused the improvement. Repeated exposure and familiarity may have contributed; three retested participants do not establish statistical significance or generalizability.",
  participants: [["P01", "Operations", "08:23", "8/10"], ["P02", "Operations", "06:50", "7.5/10"], ["P03", "Warehouse", "04:20", "9.5/10"], ["P04", "Carrier", "05:40", "10/10"], ["P05", "Driver", "03:10", "10/10"], ["P06", "Operations", "07:40", "8/10"], ["P07", "Customer", "02:15", "10/10"]],
  retest: [["P01", "08:23", "06:05"], ["P02", "06:50", "04:35"], ["P06", "07:40", "06:10"]],
} as const;
