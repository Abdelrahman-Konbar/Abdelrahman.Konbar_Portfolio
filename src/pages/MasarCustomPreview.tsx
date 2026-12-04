import { useEffect, useRef, useState } from "react";
import type { ImgHTMLAttributes } from "react";
import { Link } from "../lib/router";
import { Arrow, MonoLabel } from "../components/ui";
import { nextProject } from "../data/projects";
import { profile } from "../data/profile";
import { Footer } from "../sections/Contact";
import {
  editableMasarCustomContent as defaultContent,
  masarPreviewMedia as defaultMedia,
  masarModuleImages,
  type MasarCustomContent,
} from "../content/masarCustomPreview";
import { useSignedMediaUrl } from "../content/useSignedMediaUrl";
import type { Project } from "../data/projects";
import "./MasarCustomPreview.css";
import "./MasarCustomPreviewBalance.css";

function Label({ children }: { children: React.ReactNode }) {
  return <span className="masar-label">{children}</span>;
}
function SafeImage({
  src,
  fallbackSrc,
  onError,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { fallbackSrc?: string }) {
  const [usingFallback, setUsingFallback] = useState(false);
  useEffect(() => setUsingFallback(false), [src, fallbackSrc]);
  return (
    <img
      {...props}
      src={usingFallback && fallbackSrc ? fallbackSrc : src}
      onError={(event) => {
        onError?.(event);
        if (fallbackSrc && !usingFallback) {
          event.currentTarget.src = fallbackSrc;
          setUsingFallback(true);
        }
      }}
    />
  );
}
function Editable({
  field,
  editor,
  children,
}: {
  field: string;
  editor?: { select: (field: string) => void };
  children: React.ReactNode;
}) {
  return (
    <span
      className={editor ? "masar-editable" : undefined}
      role={editor ? "button" : undefined}
      tabIndex={editor ? 0 : undefined}
      onClick={editor ? () => editor.select(field) : undefined}
      onKeyDown={
        editor
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                editor.select(field);
              }
            }
          : undefined
      }
    >
      {children}
    </span>
  );
}
function Figure({
  src,
  alt,
  caption,
  expand,
}: {
  src: string;
  alt: string;
  caption: string;
  expand: (src: string, alt: string) => void;
}) {
  return (
    <figure className="masar-figure">
      <button type="button" onClick={() => expand(src, alt)} aria-label={`Enlarge ${caption}`}>
        <SafeImage src={src} alt={alt} loading="lazy" width={3840} height={2160} />
        <span>↗ EXPAND</span>
      </button>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function MasarCustomPreview({
  content,
  project,
  editor,
}: {
  content?: MasarCustomContent;
  project?: Project;
  editor?: { select: (field: string) => void };
}) {
  const c = content ?? defaultContent;
  // Keep existing published snapshots unchanged until the owner explicitly
  // saves and publishes these fields through Admin V2.
  const humanFeedback = c.humanFeedback ?? (editor ? defaultContent.humanFeedback : undefined);
  const coverSigned = useSignedMediaUrl(
    project?.media.cover?.url ? undefined : project?.media.cover?.id,
  );
  const gallerySigned = [
    useSignedMediaUrl(
      project?.media.gallery?.[0]?.url ? undefined : project?.media.gallery?.[0]?.id,
    ),
    useSignedMediaUrl(
      project?.media.gallery?.[1]?.url ? undefined : project?.media.gallery?.[1]?.id,
    ),
    useSignedMediaUrl(
      project?.media.gallery?.[2]?.url ? undefined : project?.media.gallery?.[2]?.id,
    ),
    useSignedMediaUrl(
      project?.media.gallery?.[3]?.url ? undefined : project?.media.gallery?.[3]?.id,
    ),
  ];
  const beforeSigned = useSignedMediaUrl(project?.caseStudy.comparison?.before?.id);
  const afterSigned = useSignedMediaUrl(project?.caseStudy.comparison?.after?.id);
  const media = (
    asset: { id: string; url: string } | undefined,
    signed: string,
    fallback: string,
  ) => (asset?.id ? asset.url || signed || fallback : fallback);
  const m = {
    ...defaultMedia,
    hero: c.mediaAssignments?.cover
      ? media(project?.media.cover, coverSigned, defaultMedia.hero)
      : defaultMedia.hero,
    before: c.mediaAssignments?.before
      ? media(project?.caseStudy.comparison?.before, beforeSigned, defaultMedia.before)
      : defaultMedia.before,
    after: c.mediaAssignments?.after
      ? media(project?.caseStudy.comparison?.after, afterSigned, defaultMedia.after)
      : defaultMedia.after,
  };
  const moduleImage = (index: number) =>
    c.mediaAssignments?.gallery?.[index]
      ? media(project?.media.gallery?.[index], gallerySigned[index], masarModuleImages[index])
      : masarModuleImages[index];
  const [stage, setStage] = useState(0);
  const [alternative, setAlternative] = useState(1);
  const [split, setSplit] = useState(50);
  const [moduleIndex, setModuleIndex] = useState(0);
  const [showWorkflowReference, setShowWorkflowReference] = useState(false);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [engineeringStep, setEngineeringStep] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const zoomTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (editor) return;
    const previous = document.title;
    document.title = "MASAR — Case Study | Abdelrahman Konbar";
    return () => {
      document.title = previous;
    };
  }, [editor]);
  useEffect(() => {
    if (zoom) dialog.current?.showModal();
    else dialog.current?.close();
  }, [zoom]);
  const expand = (src: string, alt: string) => {
    zoomTrigger.current = document.activeElement as HTMLElement;
    setZoomScale(1);
    setZoom({ src, alt });
  };
  const module = c.modules[moduleIndex];
  const next = nextProject("masar");
  return (
    <div className="masar-preview">
      <header className="masar-hero">
        <div className="masar-shell">
          <div className="masar-top">
            <span>PROJECT DOSSIER / MASAR</span>
          </div>
          <div className="masar-hero-layout">
            <div>
              <Label>CONSTRUCTION PROJECT CONTROL / END-TO-END OWNERSHIP</Label>
              <h1>
                <Editable field="project.name" editor={editor}>
                  {project?.name ?? c.title}
                </Editable>
              </h1>
              <p className="masar-hero-tagline">
                <Editable field="caseStudy.customMasar.tagline" editor={editor}>
                  {c.tagline}
                </Editable>
              </p>
              <p className="masar-hero-intro">
                <Editable field="caseStudy.customMasar.summary" editor={editor}>
                  {c.summary}
                </Editable>
              </p>
              <a href="#masar-system" className="masar-down">
                TRACE THE SYSTEM ↓
              </a>
            </div>
            <div className="masar-hero-visual">
              <span>01 / AUTHENTIC PRODUCT SCREEN</span>
              <button
                type="button"
                onClick={(event) =>
                  editor
                    ? editor.select("media.cover")
                    : expand(
                        event.currentTarget.querySelector("img")?.currentSrc || m.hero,
                        "MASAR dashboard",
                      )
                }
                aria-label="Enlarge MASAR dashboard"
              >
                {m.hero ? (
                  <SafeImage
                    src={m.hero}
                    fallbackSrc={defaultMedia.hero}
                    alt="Authentic MASAR dashboard"
                    fetchPriority="high"
                    width={1920}
                    height={1091}
                  />
                ) : (
                  <span className="masar-media-pending" role="status">
                    Hero image loading or unavailable
                  </span>
                )}
              </button>
              <span>PROJECT VISIBILITY · OPERATIONS · CONTROL</span>
            </div>
          </div>
          <div className="masar-hero-foot">
            PRODUCT DESIGN / DESIGN ENGINEERING <span>SCROLL TO EXPLORE ↓</span>
          </div>
        </div>
      </header>
      <nav className="masar-nav" aria-label="Case study chapters">
        <div className="masar-shell">
          {["System", "Decision", "Approval", "Product", "Evidence", "Craft"].map((name, i) => (
            <a
              key={name}
              href={`#masar-${["system", "decision", "approval", "product", "evidence", "craft"][i]}`}
            >
              0{i + 1} / {name}
            </a>
          ))}
        </div>
      </nav>
      <section id="masar-system" className="masar-section masar-paper">
        <div className="masar-shell">
          <div className="masar-heading">
            <Label>01 / OPERATIONAL SYSTEM</Label>
            <h2>
              One decision moves through <em>many hands.</em>
            </h2>
            <p>
              <Editable field="caseStudy.customMasar.problem" editor={editor}>
                {c.problem}
              </Editable>
            </p>
          </div>
          <div className="masar-system">
            <div className="masar-steps">
              {c.workflow.map((name, i) => (
                <button
                  type="button"
                  key={name}
                  className={stage === i ? "active" : ""}
                  aria-current={stage === i ? "step" : undefined}
                  onClick={() => setStage(i)}
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {name}
                  <span>↗</span>
                </button>
              ))}
            </div>
            <div className="masar-step-detail" aria-live="polite">
              <Label>CONNECTED RECORD / {String(stage + 1).padStart(2, "0")}</Label>
              <div className="masar-progress" aria-label={`Stage ${stage + 1} of 7`}>
                {c.workflow.map((name, i) => (
                  <span key={name} className={i <= stage ? "reached" : ""} />
                ))}
              </div>
              <h3>
                <Editable field={`caseStudy.customMasar.workflow.${stage}`} editor={editor}>
                  {c.workflow[stage]}
                </Editable>
              </h3>
              <p>
                <Editable
                  field={`caseStudy.customMasar.workflowDetails.${stage}.detail`}
                  editor={editor}
                >
                  {c.workflowDetails[stage].detail}
                </Editable>
              </p>
              <div className="masar-owner">
                <small>RESPONSIBILITY</small>
                <strong>
                  <Editable
                    field={`caseStudy.customMasar.workflowDetails.${stage}.owner`}
                    editor={editor}
                  >
                    {c.workflowDetails[stage].owner}
                  </Editable>
                </strong>
              </div>
              <div className="masar-cost">
                <Label>↔ CONTINUOUS COST CONTROL</Label>
                <p>
                  <Editable field="caseStudy.customMasar.financialVisibility" editor={editor}>
                    {c.financialVisibility}
                  </Editable>
                </p>
              </div>
            </div>
          </div>
          <aside className="masar-system-rationale">
            <Label>INFORMATION ARCHITECTURE / DESIGN RATIONALE</Label>
            <p>
              <Editable field="caseStudy.customMasar.systemDecision" editor={editor}>
                {c.systemDecision}
              </Editable>
            </p>
          </aside>
          <button
            type="button"
            className="masar-reference-toggle"
            aria-expanded={showWorkflowReference}
            onClick={() => setShowWorkflowReference(!showWorkflowReference)}
          >
            {showWorkflowReference
              ? "Hide verified workflow reference −"
              : "View verified workflow reference +"}
          </button>
          {showWorkflowReference && (
            <Figure
              src={m.workflow}
              alt="Verified procurement journey diagram"
              caption="Procurement workflow · verified visual"
              expand={expand}
            />
          )}
        </div>
      </section>
      <section id="masar-decision" className="masar-section masar-navy">
        <div className="masar-shell">
          <div className="masar-heading">
            <Label>02 / PRODUCT DECISION</Label>
            <h2>
              Compare the offers. <em>Keep the judgment human.</em>
            </h2>
            <p>
              <Editable field="caseStudy.customMasar.decision.challenge" editor={editor}>
                {c.decision.challenge}
              </Editable>
            </p>
          </div>
          <div className="masar-decision">
            <div className="masar-options">
              {c.decision.alternatives.map((item, i) => (
                <button
                  type="button"
                  key={item.title}
                  className={alternative === i ? "active" : ""}
                  aria-pressed={alternative === i}
                  onClick={() => setAlternative(i)}
                >
                  <small>OPTION 0{i + 1}</small>
                  <strong>{item.title}</strong>
                  <span>{item.body}</span>
                </button>
              ))}
            </div>
            <div className="masar-decision-detail" aria-live="polite">
              <Label>{alternative === 1 ? "SELECTED RESPONSE" : "CONCEPTUAL TRADE-OFF"}</Label>
              <h3>
                <Editable
                  field={`caseStudy.customMasar.decision.alternatives.${alternative}.title`}
                  editor={editor}
                >
                  {c.decision.alternatives[alternative].title}
                </Editable>
              </h3>
              <p>
                <Editable
                  field={
                    alternative === 1
                      ? "caseStudy.customMasar.decision.rationale"
                      : "caseStudy.customMasar.decision.alternatives.0.body"
                  }
                  editor={editor}
                >
                  {alternative === 1 ? c.decision.rationale : c.decision.alternatives[0].body}
                </Editable>
              </p>
              <div
                className={`masar-criteria-map ${alternative === 0 ? "price-only" : "context-rich"}`}
                aria-label={
                  alternative === 0
                    ? "Price is prioritized while delivery and offer state are less visible"
                    : "Price, delivery and offer state are visible together"
                }
              >
                <div>
                  <small>01 / PRICE</small>
                  <strong>Quoted price</strong>
                  <span>Comparable cost</span>
                </div>
                <div>
                  <small>02 / DELIVERY</small>
                  <strong>Delivery terms</strong>
                  <span>Timing and availability</span>
                </div>
                <div>
                  <small>03 / OFFER STATE</small>
                  <strong>Offer status</strong>
                  <span>Decision context</span>
                </div>
              </div>
              <p className="masar-decision-caption">
                <Editable
                  field={
                    alternative === 0
                      ? "caseStudy.customMasar.supplierPriceOnlyCaption"
                      : "caseStudy.customMasar.supplierContextCaption"
                  }
                  editor={editor}
                >
                  {alternative === 0 ? c.supplierPriceOnlyCaption : c.supplierContextCaption}
                </Editable>
              </p>
              <p className="masar-note">
                <Editable field="caseStudy.customMasar.decision.result" editor={editor}>
                  {c.decision.result}
                </Editable>{" "}
                <Editable field="caseStudy.customMasar.supplierEvidenceNote" editor={editor}>
                  {c.supplierEvidenceNote}
                </Editable>
              </p>
            </div>
          </div>
          <Figure
            src={m.comparison}
            alt="Authentic MASAR supplier comparison with explanatory frame"
            caption="Supplier comparison · authentic screen"
            expand={expand}
          />
        </div>
      </section>
      <section id="masar-approval" className="masar-section masar-paper">
        <div className="masar-shell">
          <div className="masar-heading">
            <Label>03 / EVIDENCE → ITERATION</Label>
            <h2>
              The missing link was <em>between screens.</em>
            </h2>
            <p>
              <Editable field="caseStudy.customMasar.research.finding" editor={editor}>
                {c.research.finding}
              </Editable>{" "}
              <Editable field="caseStudy.customMasar.research.response" editor={editor}>
                {c.research.response}
              </Editable>
            </p>
          </div>
          <div className="masar-finding">
            <div>
              <Label>VERIFIED INTERFACE LIMITATION</Label>
              <strong>GAP</strong>
              <p>
                <Editable field="caseStudy.customMasar.approvalGap" editor={editor}>
                  {c.approvalGap}
                </Editable>
              </p>
            </div>
            <div>
              <Label>DESIGN INTERVENTION</Label>
              <p>
                <Editable field="caseStudy.customMasar.approvalIntervention" editor={editor}>
                  {c.approvalIntervention}
                </Editable>
              </p>
            </div>
          </div>
          <div className="masar-compare">
            {editor && (
              <div className="masar-media-edit">
                <button type="button" onClick={() => editor.select("caseStudy.comparison.before")}>
                  Change Before image
                </button>
                <button type="button" onClick={() => editor.select("caseStudy.comparison.after")}>
                  Change After image
                </button>
              </div>
            )}
            <div className="masar-compare-guide">
              <span>BEFORE · Queue actions without a direct request link</span>
              <span>AFTER · View Request opens the linked record</span>
            </div>
            <div className="masar-compare-images">
              {m.before ? (
                <SafeImage
                  src={m.before}
                  fallbackSrc={defaultMedia.before}
                  alt="Approval navigation before correction"
                  loading="lazy"
                  width={1920}
                  height={1092}
                />
              ) : (
                <span className="masar-media-pending" role="status">
                  Before image loading or unavailable
                </span>
              )}
              <div style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
                {m.after ? (
                  <SafeImage
                    src={m.after}
                    fallbackSrc={defaultMedia.after}
                    alt="Approval navigation after correction"
                    loading="lazy"
                    width={1920}
                    height={1091}
                  />
                ) : (
                  <span className="masar-media-pending" role="status">
                    After image loading or unavailable
                  </span>
                )}
              </div>
              <span style={{ left: `${split}%` }} />
            </div>
            <div className="masar-slider">
              <button type="button" onClick={() => setSplit(100)}>
                BEFORE
              </button>
              <input
                type="range"
                min="0"
                max="100"
                value={split}
                onChange={(e) => setSplit(Number(e.target.value))}
                aria-label="Reveal corrected approval navigation"
              />
              <button type="button" onClick={() => setSplit(0)}>
                AFTER
              </button>
            </div>
          </div>
          <div className="masar-approval-details">
            <figure>
              <div>
                {m.before ? (
                  <SafeImage
                    src={m.before}
                    fallbackSrc={defaultMedia.before}
                    alt="Original approval actions without View Request"
                    loading="lazy"
                  />
                ) : (
                  <span className="masar-media-pending" role="status">
                    Before image loading or unavailable
                  </span>
                )}
              </div>
              <figcaption>
                <Editable field="caseStudy.customMasar.approvalBeforeCaption" editor={editor}>
                  {c.approvalBeforeCaption}
                </Editable>
              </figcaption>
            </figure>
            <figure>
              <div>
                {m.after ? (
                  <SafeImage
                    src={m.after}
                    fallbackSrc={defaultMedia.after}
                    alt="Updated approval row with View Request action"
                    loading="lazy"
                  />
                ) : (
                  <span className="masar-media-pending" role="status">
                    After image loading or unavailable
                  </span>
                )}
              </div>
              <figcaption>
                <Editable field="caseStudy.customMasar.approvalAfterCaption" editor={editor}>
                  {c.approvalAfterCaption}
                </Editable>
              </figcaption>
            </figure>
          </div>
          <div className="masar-approval-path">
            <p>
              <strong>What changed</strong>{" "}
              <Editable field="caseStudy.customMasar.approvalChanged" editor={editor}>
                {c.approvalChanged}
              </Editable>
            </p>
            <p>
              <strong>What stayed protected</strong>{" "}
              <Editable field="caseStudy.customMasar.approvalProtected" editor={editor}>
                {c.approvalProtected}
              </Editable>
            </p>
          </div>
          <p className="masar-note">
            <Editable field="caseStudy.customMasar.approvalEvidenceNote" editor={editor}>
              {c.approvalEvidenceNote}
            </Editable>
          </p>
        </div>
      </section>
      <section id="masar-product" className="masar-section masar-product">
        <div className="masar-shell">
          <div className="masar-heading">
            <Label>04 / ACTUAL PRODUCT</Label>
            <h2>
              One platform. <em>Different responsibilities.</em>
            </h2>
            <p>
              <Editable field="caseStudy.customMasar.productIntro" editor={editor}>
                {c.productIntro}
              </Editable>
            </p>
          </div>
          <div className="masar-module-tabs" role="group" aria-label="Product modules">
            {c.modules.map((item, i) => (
              <button
                type="button"
                aria-pressed={moduleIndex === i}
                className={moduleIndex === i ? "active" : ""}
                key={item.name}
                onClick={() => setModuleIndex(i)}
              >
                0{i + 1} / {item.name}
              </button>
            ))}
          </div>
          <div className="masar-module" role="region" aria-label={module.name}>
            <button
              type="button"
              onClick={(event) =>
                editor
                  ? editor.select(`media.gallery.${moduleIndex}`)
                  : expand(
                      event.currentTarget.querySelector("img")?.currentSrc ||
                        moduleImage(moduleIndex),
                      module.alt,
                    )
              }
              aria-label={
                editor ? `Edit ${module.name} screenshot` : `Enlarge ${module.name} screenshot`
              }
            >
              {moduleImage(moduleIndex) ? (
                <SafeImage
                  src={moduleImage(moduleIndex)}
                  fallbackSrc={masarModuleImages[moduleIndex]}
                  alt={
                    c.mediaAssignments?.gallery?.[moduleIndex]
                      ? project?.media.gallery?.[moduleIndex]?.alt || module.alt
                      : module.alt
                  }
                  loading="lazy"
                  className={moduleIndex === 0 ? "masar-portrait-screen" : ""}
                />
              ) : (
                <span className="masar-media-pending" role="status">
                  Product image loading or unavailable
                </span>
              )}
            </button>
            <div>
              <Label>AUTHENTIC PRODUCT SCREEN</Label>
              <h3>
                <Editable
                  field={`caseStudy.customMasar.modules.${moduleIndex}.name`}
                  editor={editor}
                >
                  {module.name}
                </Editable>
              </h3>
              <p>
                <Editable
                  field={`caseStudy.customMasar.modules.${moduleIndex}.note`}
                  editor={editor}
                >
                  {module.note}
                </Editable>
              </p>
              <small>{editor ? "CLICK IMAGE TO EDIT ↗" : "CLICK IMAGE TO INSPECT ↗"}</small>
            </div>
          </div>
          <p className="masar-note">
            <Editable field="caseStudy.customMasar.productEvidenceNote" editor={editor}>
              {c.productEvidenceNote}
            </Editable>
          </p>
        </div>
      </section>
      <section id="masar-evidence" className="masar-section masar-evidence">
        <div className="masar-shell">
          <div className="masar-heading">
            <Label>05 / VALIDATION & LIMITS</Label>
            <h2>
              Evidence that <em>defines the limits.</em>
            </h2>
            <p>
              <Editable field="caseStudy.customMasar.evidenceIntro" editor={editor}>
                {c.evidenceIntro}
              </Editable>
            </p>
          </div>
          {humanFeedback && (
            <article className="masar-human-feedback" aria-labelledby="masar-human-feedback-title">
              <div className="masar-human-feedback-heading">
                <Label>OWNER-REPORTED PARTICIPANT FEEDBACK</Label>
                <h3 id="masar-human-feedback-title">What participants reportedly noticed</h3>
                <p>
                  <Editable field="caseStudy.customMasar.humanFeedback.attribution" editor={editor}>
                    {humanFeedback.attribution}
                  </Editable>
                </p>
              </div>
              <div className="masar-human-feedback-grid">
                <div>
                  <h4>Participant background</h4>
                  <p>
                    <Editable
                      field="caseStudy.customMasar.humanFeedback.background"
                      editor={editor}
                    >
                      {humanFeedback.background}
                    </Editable>
                  </p>
                </div>
                <div>
                  <h4>Reported observations</h4>
                  <p>
                    <Editable
                      field="caseStudy.customMasar.humanFeedback.observations"
                      editor={editor}
                    >
                      {humanFeedback.observations}
                    </Editable>
                  </p>
                </div>
                <div>
                  <h4>UX interpretation</h4>
                  <p>
                    <Editable
                      field="caseStudy.customMasar.humanFeedback.interpretation"
                      editor={editor}
                    >
                      {humanFeedback.interpretation}
                    </Editable>
                  </p>
                </div>
                <div>
                  <h4>Design implications</h4>
                  <p>
                    <Editable
                      field="caseStudy.customMasar.humanFeedback.designImplications"
                      editor={editor}
                    >
                      {humanFeedback.designImplications}
                    </Editable>
                  </p>
                </div>
              </div>
              <p className="masar-human-feedback-limit">
                <strong>Evidence limits</strong>
                <Editable field="caseStudy.customMasar.humanFeedback.limitations" editor={editor}>
                  {humanFeedback.limitations}
                </Editable>
              </p>
            </article>
          )}
          <div className="masar-metrics">
            {c.metrics.map((item, index) => (
              <article key={item.label}>
                <strong>
                  <Editable field={`caseStudy.customMasar.metrics.${index}.value`} editor={editor}>
                    {item.value}
                  </Editable>
                </strong>
                <h3>
                  <Editable field={`caseStudy.customMasar.metrics.${index}.label`} editor={editor}>
                    {item.label}
                  </Editable>
                </h3>
                <p>
                  <Editable field={`caseStudy.customMasar.metrics.${index}.detail`} editor={editor}>
                    {item.detail}
                  </Editable>
                </p>
              </article>
            ))}
          </div>
          <p className="masar-note">
            <Editable field="caseStudy.customMasar.evidenceLimit" editor={editor}>
              {c.evidenceLimit}
            </Editable>
          </p>
        </div>
      </section>
      <section id="masar-craft" className="masar-section masar-navy">
        <div className="masar-shell">
          <div className="masar-heading">
            <Label>06 / DESIGN × ENGINEERING</Label>
            <h2>
              Build the connection. <em>Protect the decision.</em>
            </h2>
            <p>
              <Editable field="caseStudy.customMasar.engineering" editor={editor}>
                {c.engineering}
              </Editable>
            </p>
          </div>
          <div className="masar-craft-grid">
            {[
              [m.foundations, "MASAR design foundations"],
              [m.components, "MASAR component examples"],
              [m.states, "Implementation-grounded interaction states"],
              [m.engineering, "Approval engineering flow"],
            ].map(([src, alt]) => (
              <Figure key={src} src={src} alt={alt} caption={alt} expand={expand} />
            ))}
          </div>
          <div className="masar-engineering-story">
            <div className="masar-engineering-intro">
              <Label>ONE INTERACTION / FOUR CONSTRAINTS</Label>
              <h3>From a queue item to an authorized decision.</h3>
              <p>
                <Editable field="caseStudy.customMasar.engineeringIntro" editor={editor}>
                  {c.engineeringIntro}
                </Editable>
              </p>
            </div>
            <div
              className="masar-engineering-steps"
              role="group"
              aria-label="Approval engineering walkthrough"
            >
              {c.approvalEngineering.map((item, index) => (
                <button
                  type="button"
                  key={item.title}
                  className={engineeringStep === index ? "active" : ""}
                  aria-pressed={engineeringStep === index}
                  onClick={() => setEngineeringStep(index)}
                >
                  <small>0{index + 1}</small>
                  <span>{item.title}</span>
                </button>
              ))}
            </div>
            <div className="masar-engineering-detail" aria-live="polite">
              <Label>0{engineeringStep + 1} / APPROVAL NAVIGATION</Label>
              <h4>
                <Editable
                  field={`caseStudy.customMasar.approvalEngineering.${engineeringStep}.title`}
                  editor={editor}
                >
                  {c.approvalEngineering[engineeringStep].title}
                </Editable>
              </h4>
              <p>
                <Editable
                  field={`caseStudy.customMasar.approvalEngineering.${engineeringStep}.detail`}
                  editor={editor}
                >
                  {c.approvalEngineering[engineeringStep].detail}
                </Editable>
              </p>
            </div>
          </div>
          <div className="masar-closing">
            <Label>FINAL REFLECTION</Label>
            <p>
              <Editable field="caseStudy.customMasar.reflection" editor={editor}>
                {c.reflection}
              </Editable>
            </p>
            <Link to="/">Return to portfolio ↗</Link>
          </div>
        </div>
      </section>
      <Link
        to={`/work/${next.slug}`}
        className="group relative block overflow-hidden bg-obsidian text-canvas"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 origin-bottom scale-y-0 bg-iris transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-y-100 group-focus-visible:scale-y-100"
        />
        <div className="relative mx-auto max-w-[1440px] px-5 py-20 transition-colors duration-500 group-hover:text-obsidian group-focus-visible:text-obsidian sm:px-8 sm:py-28 lg:px-12">
          <MonoLabel className="opacity-70">Next case study — {next.index}</MonoLabel>
          <div className="mt-6 flex items-end justify-between gap-6">
            <span className="font-display text-[clamp(3.5rem,12vw,11rem)] font-medium leading-[0.8] tracking-[-0.06em]">
              {next.name}
            </span>
            <Arrow className="mb-3 size-10 shrink-0 transition-transform duration-500 group-hover:translate-x-2 group-focus-visible:translate-x-2 sm:size-16" />
          </div>
          <p className="mt-6 max-w-lg opacity-70">{next.tagline}</p>
        </div>
      </Link>
      <div className="border-t border-canvas/10 bg-obsidian text-canvas">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-14 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p className="font-display text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
            Want the full story behind this project?
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={`mailto:${profile.email}`}
              className="inline-flex items-center gap-2 rounded-full bg-iris px-5 py-3 font-medium text-obsidian transition-colors hover:bg-canvas"
            >
              Get in touch <Arrow dir="up-right" className="size-4" />
            </a>
            <Link
              to="/resume"
              className="rounded-full border border-canvas/20 px-5 py-3 font-medium transition-colors hover:bg-canvas hover:text-obsidian"
            >
              View resume
            </Link>
          </div>
        </div>
      </div>
      <Footer />
      <dialog
        ref={dialog}
        className="masar-lightbox"
        onClose={() => {
          setZoom(null);
          zoomTrigger.current?.focus();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
        aria-label="Expanded product visual"
      >
        <div className="masar-lightbox-toolbar">
          <span>ORIGINAL SCREENSHOT · {Math.round(zoomScale * 100)}%</span>
          <div>
            <button
              type="button"
              onClick={() => setZoomScale(Math.max(1, zoomScale - 0.5))}
              disabled={zoomScale === 1}
              aria-label="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoomScale(Math.min(3, zoomScale + 0.5))}
              disabled={zoomScale === 3}
              aria-label="Zoom in"
            >
              +
            </button>
            <button type="button" onClick={() => setZoomScale(1)}>
              FIT
            </button>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close enlarged image"
            >
              CLOSE ×
            </button>
          </div>
        </div>
        {zoom && (
          <div className="masar-lightbox-stage">
            <img
              src={zoom.src}
              alt={zoom.alt}
              style={
                zoomScale === 1
                  ? undefined
                  : { width: `${zoomScale * 100}%`, maxWidth: "none", maxHeight: "none" }
              }
            />
          </div>
        )}
      </dialog>
    </div>
  );
}
