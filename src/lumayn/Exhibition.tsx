import { media } from "./project";
import { useState } from "react";
import { Choices, Plate } from "./Explore";

const palette = [
  ["Deep Iris", "#352C46"],
  ["Porcelain", "#FAF7F2"],
  ["Iris Mist", "#E4DFEE"],
  ["Warm Apricot", "#E8AE92"],
  ["Graphite", "#29272E"],
];
export function Brand() {
  const [variant, set] = useState(0);
  const [board, show] = useState(0);
  const [arc, focus] = useState(false);
  const logos = ["en-light", "ar-light", "en-dark", "ar-dark"];
  return (
    <>
      <Choices
        label="Logo application"
        options={["English · light", "Arabic · light", "English · dark", "Arabic · dark"]}
        value={variant}
        onChange={set}
      />
      <button className="ly-logo" aria-pressed={arc} onClick={() => focus(!arc)}>
        <img
          width="2172"
          height="724"
          src={media + "logo-" + logos[variant] + ".png"}
          alt={"LUMAYN " + logos[variant]}
          loading="lazy"
        />
        <span>
          {arc ? "Full signature" : "Focus on Open Arc"} {arc ? "−" : "+"}
        </span>
      </button>
      <div className="ly-palette">
        {palette.map(([label, color]) => (
          <div
            key={label}
            style={{
              background: color,
              color: ["#352C46", "#29272E"].includes(color) ? "white" : "#29272E",
            }}
          >
            {label}
            <br />
            {color}
          </div>
        ))}
      </div>
      <div className="ly-grid">
        <div>
          <small>Manrope / IBM Plex Sans Arabic</small>
          <h3>Care you can feel.</h3>
          <h3 lang="ar" dir="rtl">
            رعاية تشعر بها.
          </h3>
          <p>
            Warm daylight and patient portraits put the person in focus. Across the stationery and
            reception concepts, the same curves and restrained palette carry that feeling beyond the
            screen.
          </p>
          <Choices
            label="Art direction"
            options={["Moodboard", "Brand board"]}
            value={board}
            onChange={show}
          />
        </div>
        <Plate
          file={board ? "brand-board" : "creative-moodboard"}
          ext={board ? "webp" : "png"}
          alt={
            board
              ? "Brand guidelines and physical applications"
              : "Photography, stationery and reception concepts"
          }
        />
      </div>
    </>
  );
}

const exhibits = [
  [
    "Home",
    "home-families",
    "Six families make the catalogue approachable before a visitor has to choose a service.",
  ],
  [
    "Find care",
    "find-care",
    "A goal is enough to start browsing. The explorer offers relevant categories without assessing symptoms.",
  ],
  [
    "Treatments",
    "catalogue",
    "Search lets someone who knows the service bypass guided discovery. Clearing a filter brings the full list back.",
  ],
  [
    "Service detail",
    "treatment-detail",
    "The whitening page gives visitors questions to bring to a consultation before asking for a decision.",
  ],
  [
    "Doctors",
    "doctor-directory",
    "Specialty and language narrow the choice. No preference stays available in the request.",
  ],
  [
    "Profile",
    "doctor-profile",
    "The profile connects a fictional clinician’s focus and languages to the care someone is considering.",
  ],
  [
    "Pricing",
    "pricing",
    "A defined visit and an assessment have different price bases. Explaining that distinction avoids implying a guaranteed quote.",
  ],
  [
    "Insurance",
    "insurance",
    "A checklist gives visitors concrete questions to verify with their insurer before a visit.",
  ],
  [
    "First visit",
    "first-visit",
    "Anticipating anxiety means explaining the sequence of a visit without promising a particular clinical experience.",
  ],
  [
    "Aftercare",
    "aftercare",
    "General articles are a reference. Individual instructions still come from the treating clinician.",
  ],
  [
    "Request",
    "appointment-en-1",
    "A general consultation, optional doctor and flexible preferences let people proceed without committing to a treatment.",
  ],
  [
    "Contact",
    "appointment-en-2",
    "Predefined sample contacts and channels let someone explore the form without sharing personal details.",
  ],
  [
    "Review",
    "appointment-en-3",
    "Individual edit actions keep the rest of the request intact. The demo acknowledgement makes the boundary explicit.",
  ],
  [
    "Outcome",
    "appointment-success",
    "A demo reference acknowledges the request. Only a real clinic could confirm availability.",
  ],
];
export function Product() {
  const [i, set] = useState(1);
  const [label, file, why] = exhibits[i];
  return (
    <div className="ly-product">
      <div>
        <label>
          Explore the interface
          <select value={i} onChange={(e) => set(+e.target.value)}>
            {exhibits.map(([name], j) => (
              <option key={name} value={j}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div key={label} aria-live="polite">
          <small>
            Screen {i + 1} / {exhibits.length}
          </small>
          <h3>{label}</h3>
          <p>{why}</p>
        </div>
        <div className="ly-tools">
          <button onClick={() => set((i + exhibits.length - 1) % exhibits.length)}>
            ← Previous
          </button>
          <button onClick={() => set((i + 1) % exhibits.length)}>Next →</button>
        </div>
      </div>
      <Plate file={file} alt={label + " · " + why} />
    </div>
  );
}
export function Bilingual() {
  const [screen, set] = useState(0);
  const [ar, language] = useState(0);
  const [phone, size] = useState(0);
  const names = ["Homepage", "Preferences", "Review", "Menu"];
  const locale = ar ? "ar" : "en";
  const mobile = !!phone || screen === 3;
  const file =
    screen === 0
      ? "home-" + locale + (mobile ? "-mobile" : "-desktop")
      : screen === 3
        ? "mobile-menu-" + locale
        : "appointment-" + locale + (mobile ? "-mobile" : "") + "-" + (screen === 1 ? 1 : 3);
  return (
    <div className="ly-product">
      <div>
        <Choices label="Compare screen" options={names} value={screen} onChange={set} />
        <Choices label="Language" options={["English", "العربية"]} value={ar} onChange={language} />
        {screen !== 3 && (
          <Choices label="Viewport" options={["Desktop", "Mobile"]} value={phone} onChange={size} />
        )}
        <p aria-live="polite">
          {names[screen]} · {mobile ? "Mobile" : "Desktop"} ·{" "}
          {ar ? "Arabic, right to left" : "English, left to right"}
        </p>
        <p>
          {
            [
              "The portrait changes sides with the reading order. The two entry points retain their priority.",
              "Step order follows the reading direction. The same preferences remain available in both languages.",
              "Compare how labels and edit actions align around the same sample selections.",
              "The compact menu preserves language switching and the request action.",
            ][screen]
          }
        </p>
      </div>
      <div className={mobile ? "ly-phone" : ""} dir={ar ? "rtl" : "ltr"}>
        <Plate
          file={file}
          alt={
            (ar ? "Arabic" : "English") +
            " " +
            names[screen] +
            (mobile ? " on mobile" : " on desktop")
          }
        />
      </div>
    </div>
  );
}
