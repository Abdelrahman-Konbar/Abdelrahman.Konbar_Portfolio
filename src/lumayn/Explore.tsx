import { useEffect, useState, useRef, type ReactNode } from "react";
import { media } from "./project";
import graph from "./02_interactive_flows.json";
import people from "./04_journeys.json";
import map from "./05_architecture.json";

export function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: number;
  onChange: (i: number) => void;
}) {
  return (
    <div className="ly-options" role="group" aria-label={label}>
      {options.map((o, i) => (
        <button key={o} aria-pressed={i === value} onClick={() => onChange(i)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function Plate({
  file,
  alt,
  ext = "webp",
  eager = false,
}: {
  file: string;
  alt: string;
  ext?: string;
  eager?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  const src = media + file + "." + ext;
  const ratio = file.includes("mobile")
    ? "390/844"
    : file === "home-en-hero"
      ? "1902/1089"
      : file === "brand-board"
        ? "1348/2048"
        : file === "creative-moodboard"
          ? "1536/1024"
          : "1440/1000";
  return (
    <>
      <button
        className="ly-plate"
        aria-label={"Inspect " + alt}
        onClick={() => {
          setZoom(false);
          dialog.current?.showModal();
        }}
      >
        <img
          key={src}
          style={{ aspectRatio: ratio }}
          loading={eager ? "eager" : "lazy"}
          src={src}
          alt={alt}
        />
        <span aria-hidden="true">↗</span>
      </button>
      <dialog
        ref={dialog}
        aria-label={alt}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="ly-tools">
          <button onClick={() => setZoom(!zoom)}>{zoom ? "Fit" : "Zoom in"}</button>
          <button onClick={() => dialog.current?.close()}>Close ×</button>
        </div>
        <div className="ly-inspect" tabIndex={0}>
          <img className={zoom ? "zoom" : ""} src={src} loading="lazy" alt={alt} />
        </div>
      </dialog>
    </>
  );
}

export function Journeys({ open }: { open: (id: string) => void }) {
  const [i, set] = useState(0);
  const person = people.personas[i];
  const journey = people.journeys.find((j) => j.id === (person?.primaryJourney ?? "UJ-05"))!;
  return (
    <>
      <Choices
        label="Visitor context"
        options={["Professional", "Family", "Cosmetic care", "Urgent care", "Returning visitor"]}
        value={i}
        onChange={set}
      />
      <div className="ly-grid ly-route" key={i}>
        <div>
          <small>{person?.label ?? "Returning visitor"}</small>
          <h3>{journey.title}</h3>
          <p>{person?.job ?? "Find first-visit guidance or follow up after care."}</p>
          <p>{person?.priorities.join(" · ")}</p>
          <small>Related flows</small>
          {(person?.flows ?? ["F06_Visit_Preparation"]).map((id) => (
            <button className="ly-link" key={id} onClick={() => open(id)}>
              {graph.flows.find((f) => f.id === id)?.title} ↓
            </button>
          ))}
        </div>
        <ol>
          {journey.stages.map((s) => (
            <li key={s.stage}>
              <small>{s.stage}</small>
              <strong>{s.friction}</strong>
              {s.response}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

function Live({ path, children }: { path: string; children: ReactNode }) {
  return (
    <a className="ly-link" href={graph.demoBase + path} target="_blank" rel="noopener noreferrer">
      {children} ↗
    </a>
  );
}
const human = (s: string) => s.replace(/-/g, " ");
export function Architecture() {
  return (
    <div className="ly-map">
      {map.groups.map((g, i) => (
        <details key={g.id} open={i === 0}>
          <summary>
            {g.label} <small>{g.routes.reduce((a, r) => a + r.instancesPerLocale, 0)} pages</small>
          </summary>
          {g.routes.map((r) =>
            r.instancesPerLocale === 1 ? (
              <Live path={r.path} key={r.id}>
                {r.label}
              </Live>
            ) : (
              <details key={r.id}>
                <summary>
                  {r.label} · {r.instancesPerLocale}
                </summary>
                {r.path.includes(":family")
                  ? map.families.map((f) =>
                      r.path.includes(":service") ? (
                        <details key={f.id}>
                          <summary>{f.label}</summary>
                          {f.services.map((s) => (
                            <Live path={s.path} key={s.id}>
                              {human(s.id)}
                            </Live>
                          ))}
                        </details>
                      ) : (
                        <Live key={f.id} path={f.path}>
                          {f.label}
                        </Live>
                      ),
                    )
                  : (r.path.includes(":doctor") ? map.doctorIds : map.articleIds).map((id) => (
                      <Live key={id} path={r.path.replace(/:[^/]+$/, id)}>
                        {human(id)}
                      </Live>
                    ))}
              </details>
            ),
          )}
        </details>
      ))}
      <a className="ly-link" href={media + "00_Sitemap.svg"} target="_blank" rel="noreferrer">
        Original planning sitemap ↗
      </a>
    </div>
  );
}

const evidence: Record<string, string> = {
  "/": "home-en-desktop",
  "/find-care": "find-care",
  "/treatments": "catalogue",
  "/treatments/cosmetic/whitening": "treatment-detail",
  "/doctors": "doctor-directory",
  "/doctors/noura-almansoori": "doctor-profile",
  "/pricing": "pricing",
  "/insurance": "insurance",
  "/guide/first-visit": "first-visit",
  "/guide/aftercare": "aftercare",
  "/appointment": "appointment-en-1",
};
const appointment: Record<string, string> = {
  entry: "appointment-en-1",
  preferences: "appointment-en-1",
  missing: "appointment-validation",
  contact: "appointment-en-2",
  review: "appointment-en-3",
  success: "appointment-success",
  prepare: "first-visit",
  failure: "appointment-failure",
  leave: "appointment-leave",
};

export function Flow({ initial }: { initial: string }) {
  const [id, choose] = useState(initial);
  const [branch, switchBranch] = useState(0);
  const [step, go] = useState(0);
  const f = graph.flows.find((x) => x.id === id)!;
  const scenario = f.scenarios[branch];
  const nodes = scenario.path.map((key) => f.nodes.find((n) => n.id === key)!);
  const active = nodes[step];
  const rail = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = rail.current;
    const item = list?.children[step];
    if (!list || !item || list.scrollHeight <= list.clientHeight) return;
    const offset = item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (offset < 0 || offset + item.clientHeight > list.clientHeight)
      list.scrollTop += offset + (item.clientHeight - list.clientHeight) / 2;
  }, [scenario, step]);
  const image = id === graph.defaultFlow ? appointment[active.id] : evidence[active.route ?? ""];
  // An edit or retry can revisit a node. Don't offer the already-traversed loop again.
  const branchesAt = (i: number) =>
    f.edges.filter(
      (edge) =>
        edge.source === nodes[i].id &&
        edge.target !== nodes[i + 1]?.id &&
        !scenario.path.some(
          (key, j) => j < i && key === edge.source && scenario.path[j + 1] === edge.target,
        ),
    );
  const alternatives = branchesAt(step);
  function select(index: number, pos = 0) {
    switchBranch(index);
    go(pos);
  }
  return (
    <div className="ly-flow">
      <div className="ly-pickers">
        <label>
          Product flow
          <select
            value={id}
            onChange={(e) => {
              choose(e.target.value);
              select(0);
            }}
          >
            {graph.flows.map((x) => (
              <option value={x.id} key={x.id}>
                {x.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Scenario
          <select value={branch} onChange={(e) => select(Number(e.target.value))}>
            {f.scenarios.map((s, i) => (
              <option value={i} key={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        {f.goal} {f.designRationale}
      </p>
      <div className="ly-stage">
        <ol ref={rail} aria-label="Journey steps">
          {nodes.map((n, i) => (
            <li key={i} data-reached={i <= step}>
              <button aria-current={step === i ? "step" : undefined} onClick={() => go(i)}>
                <span>{i + 1}</span>
                {n.label.replace(/^\d · /, "")}
                {branchesAt(i).length > 0 && <small className="ly-branch">Branches</small>}
              </button>
            </li>
          ))}
        </ol>
        <div className="ly-focus">
          <div className="ly-tools">
            <button disabled={!step} onClick={() => go(step - 1)}>
              ← Back
            </button>
            <button onClick={() => go(0)}>Reset</button>
            <button disabled={step === nodes.length - 1} onClick={() => go(step + 1)}>
              Next →
            </button>
          </div>
          <div aria-live="polite">
            <small>
              Step {step + 1} / {nodes.length} · {active.kind}
            </small>
            <h3>{active.label}</h3>
            <p>{active.detail}</p>
          </div>
          {alternatives.length > 0 && <small>Explore another path</small>}
          {alternatives.map((edge) => {
            const other = f.scenarios.findIndex((s) => edge.scenarios.includes(s.id));
            const pos = f.scenarios[other].path.findIndex(
              (n, j, a) => n === edge.source && a[j + 1] === edge.target,
            );
            return (
              <button className="ly-link" key={edge.id} onClick={() => select(other, pos + 1)}>
                ↳ {f.nodes.find((n) => n.id === edge.target)?.label} · {f.scenarios[other].label}
              </button>
            );
          })}
          {image ? (
            <Plate file={image} alt={"Demo screen · " + human(image)} />
          ) : active.route ? (
            <Live path={active.route}>Explore this route</Live>
          ) : null}
        </div>
      </div>
      <p>{scenario.explanation}</p>
      <a className="ly-link" href={media + id + ".svg"} target="_blank" rel="noreferrer">
        Original planning diagram ↗
      </a>
    </div>
  );
}
