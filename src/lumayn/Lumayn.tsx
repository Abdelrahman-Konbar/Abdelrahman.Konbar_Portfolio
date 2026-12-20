import { useEffect, useState, type ReactNode } from "react";
import { Link } from "../lib/router";
import { Architecture, Flow, Journeys, Plate } from "./Explore";
import { Brand, Product, Bilingual } from "./Exhibition";
import { demo, media, lumayn } from "./project";
import graph from "./02_interactive_flows.json";
import "./lumayn.css";

const labels = [
  "The challenge",
  "Discovery",
  "Product strategy",
  "People & journeys",
  "Architecture",
  "User flows",
  "Identity",
  "Product",
  "Motion",
  "Bilingual design",
  "Engineering",
  "Validation",
  "Reflection",
];
const decisions = [
  [
    "Where do I start?",
    "Find care",
    "Browse by goal or search the catalogue. Either path can lead to a general consultation without knowing a clinical term.",
    8,
  ],
  [
    "Who should I see?",
    "Clinician choice",
    "Connect specialties to languages and profiles. Let the visitor leave that decision open.",
    8,
  ],
  [
    "What will it cost?",
    "Pricing & coverage",
    "Separate a defined fee from an assessment and explain what to check with an insurer.",
    8,
  ],
  [
    "What should I expect?",
    "First visit",
    "Explain the visit and comfort options without promising a pain-free experience.",
    4,
  ],
  [
    "Is my visit confirmed?",
    "Request status",
    "Offer an editable review and distinguish a demonstration receipt from a booked appointment.",
    6,
  ],
  [
    "Can I continue in Arabic?",
    "Language continuity",
    "Keep the equivalent page and valid request preferences as the reading direction changes.",
    10,
  ],
] as const;
function jump(n: number) {
  const section = document.getElementById("ly-" + n);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}
function Chapter({
  n,
  title,
  children,
  tone = "",
}: {
  n: number;
  title: ReactNode;
  children: ReactNode;
  tone?: string;
}) {
  return (
    <section id={"ly-" + n} tabIndex={-1} className={tone} aria-labelledby={"ly-title-" + n}>
      <div className="ly-inner">
        <small className="ly-number">
          {String(n).padStart(2, "0")}  /  {labels[n - 1]}
        </small>
        <h2 id={"ly-title-" + n}>{title}</h2>
        {children}
      </div>
    </section>
  );
}
function Demo() {
  return (
    <a className="ly-action" href={demo} target="_blank" rel="noreferrer">
      Explore live demo ↗
    </a>
  );
}

export default function Lumayn() {
  const [flow, set] = useState({ id: graph.defaultFlow, revision: 0 });
  useEffect(() => {
    const old = document.title;
    document.title = "LUMAYN — A calmer path to dental care | Abdelrahman Konbar";
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("ly-seen");
            observer.unobserve(entry.target);
          }
        }),
      { rootMargin: "0px 0px -5%" },
    );
    document.querySelectorAll(".ly section").forEach((s) => observer.observe(s));
    return () => {
      observer.disconnect();
      document.title = old;
    };
  }, []);
  return (
    <article className="ly">
      <meta name="description" content={lumayn.description} />
      <meta
        property="og:image"
        content={new URL(media + "home-en-hero.webp", document.baseURI).href}
      />
      <header className="ly-hero">
        <div className="ly-inner">
          <div className="ly-row">
            <Link to="/" section="work">
              ← Selected work
            </Link>
            <small>Dubai, UAE  /  2026</small>
          </div>
          <div className="ly-opening">
            <div>
              <small>Independent dental concept · EN / AR</small>
              <h1>LUMAYN</h1>
              <h2>
                Designing confidence into the journey to <em>dental care.</em>
              </h2>
              <p>How do you request a visit when you don’t know what to ask for?</p>
              <Demo />
            </div>
            <figure>
              <Plate file="home-en-hero" eager alt={lumayn.media.cover!.alt} />
              <figcaption>01  /  Homepage · English</figcaption>
            </figure>
          </div>
          <div className="ly-credits">
            <span>
              Abdelrahman Konbar
              <br />
              <strong>Product Designer & Design Engineer</strong>
            </span>
            <span>
              Independent scope
              <br />
              <strong>Strategy, brand, UX, motion & frontend</strong>
            </span>
            <label>
              Chapter index
              <select value="" onChange={(e) => jump(+e.target.value)}>
                <option value="" disabled>
                  Explore 13 chapters
                </option>
                {labels.map((l, i) => (
                  <option key={l} value={i + 1}>
                    {i + 1} · {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>
      <Chapter
        n={1}
        title={
          <>
            The first moment of care happens <em>before the visit.</em>
          </>
        }
      >
        <div className="ly-grid">
          <p>
            A clinic needs meaningful enquiries. A prospective patient may still be weighing cost,
            language, comfort and trust. Asking for a treatment decision too early puts the hardest
            question first.
          </p>
          <p>
            I designed two ways into this fictional Dubai clinic. People ready to visit can go
            straight to a request. Everyone else can explore without having to diagnose themselves.
          </p>
        </div>
      </Chapter>
      <Chapter n={2} title="Six questions behind the interface." tone="ly-mist">
        <div className="ly-grid">
          <div>
            <p>
              I drew on a secondary market review of eight Dubai clinic and hospital examples.
              Providers made expertise, scale or convenience visible. I looked for what a visitor
              might still be unsure about.
            </p>
            <p>
              These questions synthesize desk research. They are working hypotheses, without patient
              interviews or measured competitor performance.
            </p>
          </div>
          <div>
            {decisions.map(([q, name, why, target]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{why}</p>
                <button className="ly-link" onClick={() => jump(target)}>
                  {name} ↓
                </button>
              </details>
            ))}
          </div>
        </div>
      </Chapter>
      <Chapter
        n={3}
        title={
          <>
            Confidence <em>at every step.</em>
          </>
        }
        tone="ly-dark"
      >
        <div className="ly-grid">
          <div>
            <p>
              Accessible Premium Dentistry was the positioning. I wanted the visual confidence of a
              specialist and the warmth of someone who takes time to explain.
            </p>
            <ol className="ly-principles">
              <li>
                <strong>Clarity before commitment</strong>Explain how cost is determined before
                asking for a visit.
              </li>
              <li>
                <strong>Control over the next step</strong>Let someone bypass guidance, skip doctor
                selection and edit a request.
              </li>
              <li>
                <strong>Restraint where it counts</strong>Give the opening room for expression and
                keep the form quiet.
              </li>
            </ol>
          </div>
          <Plate
            file="doctor-profile"
            alt="A clinician profile pairs a portrait with languages and areas of care"
          />
        </div>
      </Chapter>
      <Chapter n={4} title="Different reasons to arrive.">
        <p>
          Four research-informed working profiles and a return journey. These are hypotheses rather
          than interviewed participants. Anxiety can affect any of them.
        </p>
        <Journeys
          open={(id) => {
            set({ id, revision: flow.revision + 1 });
            jump(6);
          }}
        />
      </Chapter>
      <Chapter
        n={5}
        title={
          <>
            Many entrances. <em>One structure.</em>
          </>
        }
        tone="ly-mist"
      >
        <p>
          Discover, evaluate, request and prepare describe intentions. Visitors can enter anywhere.
          Shared IDs link six care families, 18 services, six fictional clinicians and three
          articles across both languages.
        </p>
        <div className="ly-stats">
          <span>
            18<small>Route templates</small>
          </span>
          <span>
            47<small>Pages per language</small>
          </span>
          <span>
            94<small>Localized pages</small>
          </span>
        </div>
        <Architecture />
      </Chapter>
      <Chapter n={6} title="What if I change my mind?" tone="ly-dark">
        <p>
          I kept the request to preferences, sample contact and review. Changing a service can
          invalidate a doctor choice. Reviewing a request should let you fix that choice without
          starting over.
        </p>
        <p>
          This interactive map explains the intended paths, including recovery. It collects nothing
          and cannot book a visit.
        </p>
        <Flow key={flow.revision} initial={flow.id} />
      </Chapter>
      <Chapter
        n={7}
        title={
          <>
            Soft <em>Precision.</em>
          </>
        }
      >
        <p>
          The Open Arc suggests a smile through two opposing curves. I used that tension between
          softness and precision to connect the mark, the photography and the way pages move.
        </p>
        <Brand />
      </Chapter>
      <Chapter n={8} title="A decision in every screen." tone="ly-mist">
        <Product />
        <details>
          <summary>From planning to the final interface</summary>
          <p>
            I used mid-fidelity Figma wireframes to check coverage. For the final design I brought
            bilingual content, route behavior, brand, motion and edge cases into one brief. I
            compared directions in Figma Make, selected the Claude Opus exploration and reviewed the
            generated frontend. Codex assisted with the technical audit and fixes.
          </p>
        </details>
      </Chapter>
      <Chapter
        n={9}
        title={
          <>
            A gesture <em>in motion.</em>
          </>
        }
        tone="ly-dark"
      >
        <video
          controls
          playsInline
          preload="metadata"
          aria-label="Silent LUMAYN homepage walkthrough"
          aria-describedby="ly-reel"
          poster={media + "home-en-hero.webp"}
          src={media + "lumayn-walkthrough-web.mp4"}
        />
        <div className="ly-row">
          <small>00:55  /  Silent walkthrough</small>
          <p id="ly-reel">
            The headline enters in sequence, a mask reveals the portrait and the care families
            respond to hover. The arc carries into route transitions. On forms, feedback takes
            priority over choreography.
          </p>
        </div>
      </Chapter>
      <Chapter n={10} title="One intent, two reading directions.">
        <p>
          Equivalent routes keep visitors in context when they switch languages. I paired native
          reading order with logical spacing and directional cues. Compare the actual English and
          Arabic screens.
        </p>
        <Bilingual />
      </Chapter>
      <Chapter n={11} title="The details that survived handoff." tone="ly-mist">
        <div className="ly-grid">
          <div>
            <p>
              I used React, TypeScript, Vite, Tailwind and Motion with localized hash routes and
              shared components. Two handoff problems put the design at risk.
            </p>
            <h3>Files that looked complete</h3>
            <p>
              An export contained Git LFS pointers. Recovering 26 original binaries and checking
              sizes, SHA-256 hashes and browser decoding restored the artwork and fonts.
            </p>
            <h3>A menu out of reach</h3>
            <p>
              Conflicting sizing rules pushed navigation outside narrow screens. Correcting the logo
              and button constraints kept both languages usable across six tested header widths,
              from 320 to 1440 pixels.
            </p>
          </div>
          <div className="ly-pair">
            {["en", "ar"].map((locale) => (
              <Plate
                key={locale}
                file={"mobile-menu-" + locale}
                alt={locale === "en" ? "English mobile menu" : "Arabic mobile menu"}
              />
            ))}
          </div>
        </div>
      </Chapter>
      <Chapter n={12} title="What the checks establish.">
        <div className="ly-grid">
          <div className="ly-count">
            188<small>Historical Chromium route checks</small>
          </div>
          <div>
            <p>
              47 pages × 2 languages × 2 widths. The restored build was checked for rendering and
              the request journey exercised with sample inputs. These technical checks tell us
              nothing about patient outcomes or conversion.
            </p>
            <details>
              <summary>Open issues in the demo</summary>
              <p>
                Leaving during submission can allow a stale callback. Existing error translations,
                query-only preselection, dialog and radio keyboard behavior, list semantics, narrow
                layouts, contrast, reduced motion and bundle performance still need work.
              </p>
            </details>
            <details>
              <summary>What I would test next</summary>
              <p>
                I would observe whether people can find care, complete a request and explain its
                status. For a real clinic, qualified requests that become attended visits would
                matter. Real scheduling, secure data handling and clinical review would come first.
              </p>
            </details>
          </div>
        </div>
      </Chapter>
      <Chapter
        n={13}
        title={
          <>
            Confidence is knowing <em>what comes next.</em>
          </>
        }
        tone="ly-dark"
      >
        <p>
          The most important choice I made was to let someone ask for help before they could name a
          treatment. That decision shaped the catalogue, the language switch and even the wording of
          the final receipt.
        </p>
        <div className="ly-tools">
          <Demo />
          <Link to="/" section="contact">
            Discuss a collaboration ↗
          </Link>
        </div>
        <p>
          Independent fictional clinic concept. Clinicians and imagery are illustrative. No
          appointment is booked and no real patient details are required.
        </p>
      </Chapter>
    </article>
  );
}
