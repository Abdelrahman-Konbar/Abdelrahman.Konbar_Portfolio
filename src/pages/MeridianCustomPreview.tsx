import { useEffect, useRef, useState } from "react";
import { Link } from "../lib/router";
import { usePublicContent } from "../content/publicContent";
import { OperationalField } from "../components/Atmospheres";
import {
  meridianDomainRelations,
  meridianEngineeringLayers,
  meridianAssets,
  meridianJourney,
  meridianRoles,
  meridianSystemComparisons,
  meridianResearch,
  resolveMeridianDecisionNotes,
  type MeridianRole,
} from "../content/meridianCaseStudy";
import "./MeridianCustomPreview.css";

const perspectiveOrder: MeridianRole[] = ["Customer", "Operations", "Carrier", "Warehouse", "Driver"];
const exceptionNarrative = [
  { relation: "EXCEPTION → SHIPMENT", headline: "Read the issue in the record it affects.", body: "The verified support exception is linked to the featured shipment. Its issue context stays alongside the delivery record; this capture does not establish a trip or stop link.", design: "I keep the exception attached to the operational record so a warning can be investigated in context, not treated as a free-floating badge.", evidence: "Featured shipment detail + API-backed support exception history." },
  { relation: "OWNER REFERENCE · AUDIENCE", headline: "Make accountability explicit without inventing an actor.", body: "The schema carries an optional owner and an audience boundary. The reviewed case evidence does not identify a named owner or a role handoff, so this model explains the product rule rather than replaying one.", design: "Separate who may see an issue from who is responsible for resolving it; expose only the verified context in the case narrative.", evidence: "Exception model: ownerUserId, audience, and status history." },
  { relation: "PERSISTED STATUS HISTORY", headline: "Resolution becomes part of operational history.", body: "The verified exception moved OPEN → INVESTIGATING → RESOLVED after the shipment was delivered. The shipment remained DELIVERED; resolving the support issue did not rewrite the delivery state.", design: "Keep issue resolution and shipment completion as separate state machines that can be read together.", evidence: "Verified API-backed status history for the featured support exception and shipment." },
];

function ImageFigure({ src, alt, onOpen, className = "", caption, captionStyle = "qualified" }: {
  src: string;
  alt: string;
  onOpen: (src: string, alt: string, trigger: HTMLButtonElement) => void;
  className?: string;
  caption?: string;
  captionStyle?: "qualified" | "quiet";
}) {
  return (
    <figure className={`meridian-figure ${className}`}>
      <button type="button" onClick={(event) => onOpen(src, alt, event.currentTarget)} aria-label={`Inspect ${alt}`}>
        <img src={src} alt={alt} loading="lazy" />
        <span>Inspect image <b aria-hidden="true">↗</b></span>
      </button>
      <figcaption className={caption ? `meridian-figure-${captionStyle}-caption` : undefined}>{caption ?? alt}</figcaption>
    </figure>
  );
}

function SceneFrame({
  id, number, eyebrow, title, intro, children, className = "",
}: {
  id: string; number: string; eyebrow: string; title: React.ReactNode; intro?: string;
  children?: React.ReactNode; className?: string;
}) {
  return (
    <section id={id} className={`meridian-scene ${className}`}>
      <div className="meridian-scene-body">
        <div className="meridian-scene-label"><span>{number}</span><i />{eyebrow}</div>
        <h2>{title}</h2>
        {intro && <p className="meridian-scene-intro">{intro}</p>}
        {children}
      </div>
    </section>
  );
}

function RouteLine({ active = 0 }: { active?: number }) {
  const progress = `${(active / meridianJourney.length) * 100}%`;
  return <div className="meridian-route-line" style={{ "--progress": progress } as React.CSSProperties} aria-hidden="true">{meridianJourney.map((item, index) => <span key={item[0]} className={index <= active ? "active" : ""} />)}</div>;
}

export function MeridianCustomPreview() {
  const profile = usePublicContent().getSiteSettings();
  const [stage, setStage] = useState(0);
  const [role, setRole] = useState<MeridianRole>("Operations");
  const [exceptionStep, setExceptionStep] = useState(0);
  const [engineeringLayer, setEngineeringLayer] = useState(0);
  const [selectedDomainNode, setSelectedDomainNode] = useState("shipment-trip");
  const [systemComparisonIndex, setSystemComparisonIndex] = useState(0);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const lightboxTrigger = useRef<HTMLButtonElement | null>(null);
  const lightboxCloseButton = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!lightbox) {
      if (lightboxTrigger.current?.isConnected) lightboxTrigger.current.focus();
      return;
    }
    lightboxCloseButton.current?.focus();
    const close = (event: KeyboardEvent) => event.key === "Escape" && setLightbox(null);
    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = document.querySelectorAll<HTMLButtonElement>(".meridian-lightbox button");
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", close);
    window.addEventListener("keydown", keepFocusInside);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("keydown", keepFocusInside);
    };
  }, [lightbox]);
  const openImage = (src: string, alt: string, trigger: HTMLButtonElement) => {
    lightboxTrigger.current = trigger;
    setLightbox({ src, alt });
  };
  const current = meridianJourney[stage];
  const currentRole = current[0] as MeridianRole;
  const roleData = meridianRoles[role];
  const { journey: journeyDecisionNote, roleLens: roleLensDecisionNote } = resolveMeridianDecisionNotes(currentRole, role);
  const selectedDomain = meridianDomainRelations.find((relation) => relation.id === selectedDomainNode) ?? meridianDomainRelations[1];
  const selectedComparison = meridianSystemComparisons[systemComparisonIndex];
  const selectedLayer = meridianEngineeringLayers[engineeringLayer];
  const currentException = exceptionNarrative[exceptionStep];
  const journeyImageAlt =
    currentRole === "Carrier"
      ? "Historical Carrier workflow capture of the featured trip; not current final-state UI evidence"
      : `${currentRole} perspective of featured shipment SHP-MXCVL2OM-2F75`;
  const roleImageAlt =
    role === "Carrier"
      ? "Historical Carrier workflow capture of the featured trip; not current final-state UI evidence"
      : `${role} product interface evidence for featured shipment SHP-MXCVL2OM-2F75`;
  return (
    <main className="meridian-preview" id="top">
      <section className="meridian-hero grain">
        <div className="meridian-ambient" aria-hidden="true"><OperationalField slowOrbit /></div>
        <div className="meridian-hero-top"><Link to="/">← All work</Link><span>CASE STUDY 02&nbsp; / &nbsp;LOGISTICS OPERATIONS</span></div>
        <p className="meridian-hero-kicker">ROUTE PULSE / MULTI-PORTAL PLATFORM</p>
        <h1>MERIDIAN</h1>
        <div className="meridian-hero-subline"><p>One shipment.<br/><em>Five perspectives.</em><br className="meridian-mobile-break"/> One connected operation.</p><p>Designing a connected logistics ecosystem around the decisions, people, and processes behind every delivery.</p></div>
        <dl className="meridian-project-meta">
          <div><dt>Product</dt><dd>Multi-portal platform</dd></div>
          <div><dt>Domain</dt><dd>Logistics operations</dd></div>
          <div><dt>Contribution</dt><dd>Information architecture, systems design, interface design</dd></div>
          <div><dt>Evidence</dt><dd>One shipment / five working contexts</dd></div>
        </dl>
        <div className="meridian-hero-evidence">
          <ImageFigure src={meridianAssets.hero} alt="Operations Control Tower overview with shipment totals, operational exceptions, and live GPS availability disclosure" onOpen={openImage} />
          <div className="meridian-hero-caption"><span>OPERATIONS / CONTROL TOWER</span><span>NETWORK OVERVIEW · SYNTHETIC DEMO DATA</span></div>
        </div>
      </section>
      <div className="meridian-status-strip"><span>THE INVISIBLE JOURNEY</span><p>One operational truth, seen clearly from every role.</p><Link to="/work/meridian" section="scene-01">Explore the case study <b aria-hidden="true">↓</b></Link></div>

      <div className="meridian-story-layout">
        <div className="meridian-story">
          <SceneFrame id="scene-01" number="01" eyebrow="THE OPERATIONAL CHALLENGE" title={<>I approached the operation as a connected system before treating it as a collection of <em>interfaces.</em></>} intro="I frame this as a product and domain problem, not as a claim from user research: customer intent, transport planning, warehouse execution, and delivery evidence have to meet around records that remain understandable to every role.">
            <div className="meridian-domain-explorer">
              <div className="meridian-domain-heading"><span>SELECT A RELATIONSHIP</span><span>SCHEMA-GROUNDED MODEL / NOT A LIVE MAP</span></div>
              <div className="meridian-domain-relations" role="group" aria-label="Explore MERIDIAN operational record relationships">{meridianDomainRelations.map((relation) => <button type="button" key={relation.id} aria-pressed={relation.id === selectedDomainNode} className={relation.id === selectedDomainNode ? "active" : ""} onClick={() => setSelectedDomainNode(relation.id)}><strong>{relation.from}</strong><span className="domain-connector"><small>{relation.relationship}</small><i aria-hidden="true">→</i></span><strong>{relation.to}</strong></button>)}</div>
              <div className="meridian-domain-readout" aria-live="polite"><div><span>RELATIONSHIP / {selectedDomain.id}</span><h3>{selectedDomain.from} <em>→</em> {selectedDomain.to}</h3></div><p>{selectedDomain.detail}</p></div>
              <p className="meridian-domain-footnote">This model follows the source schema: Order → Shipment; Shipment ↔ Trip through TripShipment; Trip → Stops and Assignments; PreparationTask → Shipment; Handover → Trip; DeliveryAttempt → optional POD. Exceptions may reference shipment, trip, or stop records.</p>
            </div>
          </SceneFrame>
          <div className="meridian-research" id="meridian-research">
            <div className="meridian-research-heading"><div><p className="meridian-kicker">DISCOVERY → VALIDATION</p><h3>{meridianResearch.title}</h3></div></div>
            <div className="meridian-research-steps"><article><span>A / DISCOVER</span><p>{meridianResearch.discover}</p></article><article><span>B / VALIDATE</span><p>{meridianResearch.validate}</p><div className="meridian-research-metrics"><b>07 <small>participants</small></b><b>06 + 01 <small>logistics + customer</small></b><b>9.0/10 <small>Average participant-reported ease-of-use rating (out of 10)</small></b><b>~05:28 <small>first-round mean</small></b></div></article><article><span>C / FIND &amp; IMPROVE</span><p>{meridianResearch.findImprove}</p></article></div>
            <div className="meridian-research-retest"><div><span className="meridian-kicker">D / RETEST</span><h4>Operations workflows became faster on retest.</h4><p>{meridianResearch.retestSummary}</p><strong>26.4%</strong><small>lower mean recorded duration</small></div><div className="meridian-research-table"><table><caption>Owner-reported Operations retest durations</caption><thead><tr><th>Participant</th><th>Before</th><th>After</th></tr></thead><tbody>{meridianResearch.retest.map(([id, before, after]) => <tr key={id}><th scope="row">{id}</th><td>{before}</td><td>{after}</td></tr>)}</tbody></table></div></div>
            <p className="meridian-research-limit"><span>{meridianResearch.methodology}</span> {meridianResearch.limitation}</p>
            <details className="meridian-research-participants"><summary>View participant-level results <span aria-hidden="true">＋</span></summary><table><thead><tr><th>Participant</th><th>Portal</th><th>Duration</th><th>Rating</th></tr></thead><tbody>{meridianResearch.participants.map(([id, portal, duration, rating]) => <tr key={id}><th scope="row">{id}</th><td>{portal}</td><td>{duration}</td><td>{rating}</td></tr>)}</tbody></table></details>
          </div>
          <SceneFrame id="scene-02" number="02" eyebrow="THE SHIPMENT JOURNEY" title={<>Follow the<br/><em>invisible thread.</em></>} intro="One verified synthetic shipment moves through five working contexts. Explore the same operational reality from each responsibility." className="scene-journey">
            <div className="meridian-journey-navigation">
              <RouteLine active={stage}/>
              <div className="meridian-journey-controls" role="group" aria-label="Shipment journey stages">{meridianJourney.map((item,index)=><button key={item[0]} type="button" aria-pressed={index===stage} className={index===stage?"active":""} onClick={()=>setStage(index)}><small>0{index+1}</small>{item[0]}<span>{item[1]}</span></button>)}</div>
            </div>
            <div className="meridian-journey-stage" aria-live="polite"><div className="journey-copy"><p className="meridian-kicker">{current[0]} / {current[1]}</p><h3>{current[2]}</h3><p>Design decision: <strong>{indexDecision(stage)}</strong></p><span className="journey-record">SHP-MXCVL2OM-2F75&nbsp; · &nbsp;TRP-MXCVLKV6-8F71</span>
              <details className="meridian-decision-details"><summary>Behind the decision <span aria-hidden="true">＋</span></summary><div className="meridian-decision-reading"><p><small>THE PROBLEM</small>{journeyDecisionNote.problem}</p><p><small>THE TENSION</small>{journeyDecisionNote.tension}</p><p><small>WHAT I IMPLEMENTED</small>{journeyDecisionNote.implementation}</p><p><small>SUPPORTING EVIDENCE</small>{journeyDecisionNote.evidence}</p><p><small>WHY IT MATTERS</small>{journeyDecisionNote.significance}</p></div></details>
            </div><ImageFigure key={current[0]} src={current[3]} alt={journeyImageAlt} caption={currentRole === "Carrier" ? "Carrier portal · Delivery-to-closure workflow" : meridianRoles[currentRole].captureNote} captionStyle={currentRole === "Carrier" ? "quiet" : "qualified"} onOpen={openImage} className={`journey-image journey-image-${current[0].toLowerCase()}`}/></div>
          </SceneFrame>
          <SceneFrame id="scene-03" number="03" eyebrow="ONE EVENT / FIVE PERSPECTIVES" title={<>The interface changes.<br/>The responsibility changes.<br/><em>The truth doesn't.</em></>} intro="Each portal prioritizes a different decision while staying connected to the same shipment and persisted evidence." className="scene-perspectives">
            <div className="meridian-role-tabs" role="group" aria-label="Portal perspectives">{perspectiveOrder.map((item,index)=><button type="button" aria-pressed={item===role} key={item} className={item===role?"active":""} onClick={()=>setRole(item)}><small>0{index+1}</small>{item}</button>)}</div>
            <p className="sr-only" role="status" aria-live="polite">{role} perspective selected: {roleData.question}. {roleData.priority}</p>
            <div className="meridian-lens-panel"><ImageFigure key={role} src={roleData.image} alt={roleImageAlt} caption={role === "Carrier" ? "Carrier portal · Delivery-to-closure workflow" : roleData.captureNote} captionStyle={role === "Carrier" ? "quiet" : "qualified"} onOpen={openImage} className={`lens-image lens-image-${role.toLowerCase()}`}/><div className="lens-copy"><p className="meridian-kicker">{role} / ROLE LENS</p><h3>{roleData.question}</h3><p><strong>Prioritized</strong>{roleData.priority}</p><p><strong>Design decision</strong>{roleData.decision}</p><div className="meridian-role-evidence"><p><small>SHARED RECORD</small>{roleData.sharedRecord}</p><p><small>ROLE RESPONSIBILITY</small>{roleData.responsibility}</p><p><small>WHY THE VIEW DIFFERS</small>{roleData.rationale}</p></div><details className="meridian-decision-details meridian-role-decision"><summary>Behind the decision <span aria-hidden="true">＋</span></summary><div className="meridian-decision-reading"><p><small>THE PROBLEM</small>{roleLensDecisionNote.problem}</p><p><small>THE TENSION</small>{roleLensDecisionNote.tension}</p><p><small>WHAT I IMPLEMENTED</small>{roleLensDecisionNote.implementation}</p><p><small>SUPPORTING EVIDENCE</small>{roleLensDecisionNote.evidence}</p><p><small>WHY IT MATTERS</small>{roleLensDecisionNote.significance}</p></div></details><span className="lens-record">SHP-MXCVL2OM-2F75&nbsp; / &nbsp;PERSPECTIVE {String(perspectiveOrder.indexOf(role)+1).padStart(2,"0")}</span></div></div>
          </SceneFrame>
          <SceneFrame id="scene-04" number="04" eyebrow="EXCEPTION HANDLING" title={<>An exception needs<br/>more than a warning badge.</>} intro="A disruption only becomes manageable when its context, owner, and resolution remain connected to the shipment." className="scene-exception">
            <div className="meridian-exception-flow" role="group" aria-label="Explore exception context, ownership, and resolution">{["Context","Ownership","Resolution"].map((item,index)=><button type="button" aria-pressed={exceptionStep===index} className={exceptionStep===index?"active":""} key={item} onClick={()=>setExceptionStep(index)}><small>0{index+1}</small>{item}</button>)}</div>
            <div className={`meridian-exception-model step-${exceptionStep}`} aria-label="Exception relationships"><div className={exceptionStep===0?"active":""}><small>DELIVERY RECORD</small><strong>Shipment</strong><span>SHP-MXCVL2OM-2F75</span></div><i className={exceptionStep===0?"active":""} aria-hidden="true">linked record</i><div className={exceptionStep===1?"active":""}><small>SUPPORT ISSUE</small><strong>Exception</strong><span>Context + audience</span></div><i className={exceptionStep===1?"active":""} aria-hidden="true">owner reference</i><div className={exceptionStep===2?"active":""}><small>SEPARATE LIFECYCLE</small><strong>OPEN → INVESTIGATING → RESOLVED</strong><span>Shipment remains DELIVERED</span></div></div>
            <div className="meridian-exception-story" aria-live="polite"><span>{currentException.relation}</span><h3>{currentException.headline}</h3><p>{currentException.body}</p><p><strong>Design reasoning</strong>{currentException.design}</p><small>Evidence: {currentException.evidence}</small></div>
          </SceneFrame>
          <SceneFrame id="scene-05" number="05" eyebrow="DESIGNED FOR FIVE DIFFERENT MINDS" title={<>One visual language.<br/>Five working contexts.</>} intro="A shared product identity supports distinct information priorities, from customer clarity to operational density and field focus." className="scene-craft">
            <div className="meridian-craft-grid">{[
              { label: "01 / Customer", role: "Customer" as MeridianRole, src: meridianAssets.customerDashboard },
              { label: "02 / Warehouse", role: "Warehouse" as MeridianRole, src: meridianAssets.warehouseDashboard },
              { label: "03 / Carrier", role: "Carrier" as MeridianRole, src: meridianAssets.carrierDashboard },
              { label: "04 / Driver", role: "Driver" as MeridianRole, src: meridianAssets.driverHome },
              { label: "05 / Operations desktop", role: "Operations" as MeridianRole, src: meridianAssets.operationsDashboard },
            ].map((item,index)=><ImageFigure key={item.label} src={item.src} alt={`${item.label} interface`} onOpen={openImage} className={`craft-figure craft-figure-${index+1} ${selectedComparison.roles.some((comparisonRole) => comparisonRole === item.role) ? "pattern-focus" : ""}`}/>)}</div>
            <div className="meridian-system-comparison">
              <div className="meridian-system-tabs" role="group" aria-label="Compare role-specific design decisions">{meridianSystemComparisons.map((item,index)=><button type="button" key={item.id} aria-pressed={systemComparisonIndex===index} className={systemComparisonIndex===index?"active":""} onClick={()=>setSystemComparisonIndex(index)}>{item.label}</button>)}</div>
              <div className="meridian-system-reading" aria-live="polite"><span>COMPARISON / {selectedComparison.roles.join(" × ")}</span><h3>{selectedComparison.title}</h3><p>{selectedComparison.body}</p></div>
            </div>
          </SceneFrame>
          <SceneFrame id="scene-06" number="06" eyebrow="BEYOND THE PROTOTYPE" title={<>The experience had to<br/>survive <em>implementation.</em></>} intro="The interface is only one layer. Authorization, domain relationships, and persisted evidence determine whether the product can be trusted." className="scene-engineering">
            <p className="meridian-engineering-principle">A technically working interface is not necessarily a trustworthy product experience.</p>
            <div className="meridian-layers" role="group" aria-label="Product and engineering layers">{meridianEngineeringLayers.map((item,index)=><button type="button" aria-pressed={engineeringLayer===index} key={item.id} className={engineeringLayer===index?"active":""} onClick={()=>setEngineeringLayer(index)}><span>0{index+1}</span><strong>{item.label}</strong><small>{item.relation}</small></button>)}</div>
            <div className="meridian-engineering-map" aria-label="Source relationships highlighted for the selected engineering layer">{meridianDomainRelations.map((relation)=><div key={relation.id} className={selectedLayer.focusRelations.some((focusRelation) => focusRelation === relation.id) ? "active" : ""}><span>{relation.from}</span><i aria-hidden="true">{relation.relationship}</i><span>{relation.to}</span></div>)}</div>
            <div className="meridian-layer-readout" aria-live="polite"><div><span>SELECTED LAYER / 0{engineeringLayer+1}</span><h3>{selectedLayer.label}</h3><p>{selectedLayer.relation}</p></div><div className="layer-evidence-grid"><p><strong>PRODUCT PIECES</strong>{selectedLayer.components.join(" · ")}</p><p><strong>DESIGN / ENGINEERING DECISION</strong>{selectedLayer.decision}</p><p><strong>VERIFIED EVIDENCE</strong>{selectedLayer.evidence}</p></div></div>
          </SceneFrame>
          <SceneFrame id="scene-07" number="07" eyebrow="EVIDENCE & REFLECTION" title={<>Architecture<br/>before interface.</>} intro="The work is grounded in a connected synthetic scenario and technical validation at the recorded project checkpoint." className="scene-evidence">
            <div className="meridian-evidence-grid"><div><strong>05</strong><span>authenticated role views mapped to one featured shipment and trip</span></div><div><strong>01</strong><span>connected synthetic shipment scenario: SHP-MXCVL2OM-2F75 / TRP-MXCVLKV6-8F71</span></div><div><strong>69</strong><span>API tests across 19 files passed at the recorded 7 December 2026 checkpoint</span></div></div>
            <div className="meridian-evidence-qualifications"><article><span>IMPLEMENTED CAPABILITIES</span><p>Linked orders, shipments, trips, stops, assignments, warehouse preparation and handover, delivery attempts, POD, exceptions, documents, and role-specific views.</p></article><article><span>VERIFIED TECHNICAL BEHAVIOR</span><p>Authenticated API-backed records connect the featured journey. Five role screenshots support the perspective comparison; captures span more than one frontend revision and are not a single-release browser E2E run.</p></article><article><span>BUSINESS OUTCOMES</span><p>No adoption, customer satisfaction, revenue, delivery-time improvement, or usability result was measured. Demo metrics in the Control Tower are synthetic operational aggregates.</p></article></div>
            <p className="meridian-note">I would next validate the handover, exception, and field workflows with real operations teams and establish baselines before making performance claims.</p>
          </SceneFrame>
          <SceneFrame id="scene-08" number="08" eyebrow="THE LAST MILE" title={<>The shipment is complete.<br/><em>The system behind it is the real story.</em></>} intro="The visible delivery is one moment in a much larger operation. MERIDIAN makes the connections between those moments usable." className="scene-close">
            <div className="meridian-reflection"><p><strong>Architecture before interface.</strong> I started with the records and relationships because every portal depends on how operational truth is represented.</p><p><strong>Different users require different complexity.</strong> A shared shipment can support five different work contexts without giving every role the same screen.</p><p><strong>Accuracy is a design responsibility.</strong> I treat authorization, persisted state, and honest availability cues as part of the experience—not details left after the interface.</p></div>
          </SceneFrame>
        </div>
      </div>
      <Link className="meridian-next-study" to="/work/pharmacyos" aria-label="Continue to the next case study: PharmacyOS">
        <div className="meridian-next-study-inner">
          <span className="meridian-next-study-label">NEXT CASE STUDY — 03</span>
          <div className="meridian-next-study-title"><span>PharmacyOS</span><b aria-hidden="true">→</b></div>
          <p>The everyday work of a pharmacy, made calm.</p>
        </div>
      </Link>
      <div className="meridian-contact-cta">
        <div className="meridian-contact-cta-inner">
          <p>Want the full story behind this project?</p>
          <div>
            <a href={`mailto:${profile.email}`}>Get in touch <span aria-hidden="true">↗</span></a>
            <Link to="/resume">View resume</Link>
          </div>
        </div>
      </div>
      {lightbox && <div className="meridian-lightbox" role="dialog" aria-modal="true" aria-label={lightbox.alt} onClick={()=>setLightbox(null)}><button ref={lightboxCloseButton} type="button" onClick={()=>setLightbox(null)} aria-label="Close image">Close ×</button><img src={lightbox.src} alt={lightbox.alt} onClick={(event)=>event.stopPropagation()}/></div>}
    </main>
  );
}

function indexDecision(stage: number) {
  return [
    "Simplify the customer experience without hiding meaningful progress.",
    "Make operational priorities and the next decision visible.",
    "Share responsibility without exposing unnecessary access.",
    "Make preparation and transfer of responsibility verifiable.",
    "Reduce decisions to the next physical action.",
  ][stage];
}
