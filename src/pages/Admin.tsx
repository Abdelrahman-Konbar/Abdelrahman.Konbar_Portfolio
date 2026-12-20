import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { importApprovedContent } from "../content/initialImport";
import { caseStudySlots } from "../content/caseStudySections";
import {
  caseStudyLoadError,
  isDisplayOrderConflict,
  nextBlockOrder,
  sameBlockOrder,
} from "../content/caseStudyAdminSafety";
import { blockForSave, swapBlockOrder } from "../content/caseStudyPersistence";
import { caseStudySections, type CaseStudySectionId } from "../content/types";
import { projects as approvedProjects } from "../data/projects";
import { supabase } from "../lib/supabase";
import { ResumeManager } from "../components/ResumeManager";

type Row = Record<string, any>;
type Tab =
  | "overview"
  | "content"
  | "projects"
  | "cases"
  | "media"
  | "expertise"
  | "experience"
  | "profile"
  | "settings";
const tabs: [Tab, string][] = [
  ["overview", "Overview"],
  ["content", "Website Content"],
  ["projects", "Projects"],
  ["cases", "Case Studies"],
  ["media", "Media Library"],
  ["expertise", "Expertise"],
  ["experience", "Experience"],
  ["profile", "Resume & Profile"],
  ["settings", "Site Settings"],
];
const Btn = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    {...p}
    type={p.type ?? "button"}
    className={`rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50 ${p.className ?? ""}`}
  />
);
const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...p} className="mt-1 w-full rounded border border-slate-300 p-2" />
);
const Area = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea
    {...p}
    className={`mt-1 min-h-28 w-full rounded border border-slate-300 p-2 ${p.className ?? ""}`}
  />
);
async function edgeErrorMessage(error: { message: string; context?: unknown }) {
  const response = error.context instanceof Response ? error.context : null;
  if (!response) return error.message;
  try {
    const body = await response.clone().json();
    return typeof body?.detail === "string"
      ? `${body.error}: ${body.detail}`
      : String(body?.error ?? error.message);
  } catch {
    return error.message;
  }
}

export function Admin() {
  const [session, setSession] = useState<Session | null>(null),
    [owner, setOwner] = useState<boolean | null>(null),
    [tab, setTab] = useState<Tab>("overview"),
    [casesDirty, setCasesDirty] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return supabase.auth.onAuthStateChange((_e, s) => setSession(s)).data.subscription.unsubscribe;
  }, []);
  useEffect(() => {
    if (!supabase || !session) {
      setOwner(null);
      return;
    }
    void supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data }) => setOwner(Boolean(data)));
  }, [session]);
  if (!supabase)
    return (
      <Gate
        title="Supabase is not configured"
        body="Add the publishable URL and key to .env.local."
      />
    );
  if (!session) return <Login setSession={setSession} />;
  if (owner === null)
    return (
      <Gate title="Checking authorization" body="Verifying this account against admin_users." />
    );
  if (!owner)
    return (
      <Gate
        title="Not authorized"
        body="This authenticated account is not an approved owner."
        logout
      />
    );
  const logout = () => {
    void supabase!.auth.signOut();
  };
  return (
    <div className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b bg-white px-5 py-4">
        <div className="mx-auto flex max-w-7xl justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
              Portfolio CMS
            </p>
            <b>Abdelrahman Konbar</b>
          </div>
          <div className="flex gap-3">
            <a href="#/" className="text-sm underline">
              View portfolio
            </a>
            <Btn onClick={logout}>Log out</Btn>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 p-5 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 overflow-auto lg:flex-col">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                if (
                  tab === "cases" &&
                  id !== "cases" &&
                  casesDirty &&
                  !window.confirm("Discard unsaved case-study changes?")
                )
                  return;
                if (id !== "cases") setCasesDirty(false);
                setTab(id);
              }}
              className={`rounded-lg px-3 py-2 text-left text-sm ${tab === id ? "bg-slate-900 text-white" : "bg-white"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <main>
          <Notice value={notice} clear={() => setNotice("")} />
          {tab === "overview" && <Overview notify={setNotice} />}
          {tab === "content" && (
            <SiteForm kind="homepage" title="Website Content" notify={setNotice} />
          )}
          {tab === "profile" && (
            <>
              <SiteForm kind="profile" title="Resume & Profile" notify={setNotice} />
              <ChangePassword notify={setNotice} />
            </>
          )}
          {tab === "settings" && <SiteForm kind="seo" title="Site Settings" notify={setNotice} />}
          {tab === "projects" && <Projects notify={setNotice} />}{" "}
          {tab === "cases" && <Cases notify={setNotice} onDirtyChange={setCasesDirty} />}{" "}
          {tab === "media" && <Media notify={setNotice} />}{" "}
          {tab === "experience" && <Experience notify={setNotice} />}
          {tab === "expertise" && <Expertise notify={setNotice} />}
        </main>
      </div>
    </div>
  );
}

export function passwordChangeError(message: string): string {
  const normalized = message.toLowerCase();
  if (
    normalized.includes("reauth") ||
    normalized.includes("aal") ||
    normalized.includes("recent authentication")
  )
    return "Supabase requires recent reauthentication before changing this password. Sign out, sign in again, then retry.";
  return message;
}

function ChangePassword({ notify }: { notify: (value: string) => void }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setError("");
    if (password.length < 8) {
      setError("Use at least 8 characters for the new password.");
      return;
    }
    if (password !== confirmation) {
      setError("The password confirmation does not match.");
      return;
    }
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(passwordChangeError(updateError.message));
        return;
      }
      setPassword("");
      setConfirmation("");
      notify("Password updated successfully.");
    } catch (cause) {
      setError(
        passwordChangeError(
          cause instanceof Error ? cause.message : "Unable to update the password.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-6 rounded-xl bg-white p-5 shadow">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Change password</h2>
          <p className="mt-1 text-sm text-slate-600">
            Set a new password for the currently signed-in owner account. Your current password is
            not required unless Supabase requests recent reauthentication.
          </p>
        </div>
      </div>
      <form className="mt-4 max-w-md space-y-3" onSubmit={submit} aria-busy={saving}>
        <label htmlFor="admin-new-password" className="block text-sm font-medium">
          New password
          <Input
            id="admin-new-password"
            name="new-password"
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label htmlFor="admin-confirm-password" className="block text-sm font-medium">
          Confirm new password
          <Input
            id="admin-confirm-password"
            name="confirm-password"
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={visible}
            onChange={(event) => setVisible(event.target.checked)}
          />
          Show password
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <Btn type="submit" disabled={saving}>
          {saving ? "Updating password?" : "Update password"}
        </Btn>
      </form>
    </section>
  );
}

function Gate({ title, body, logout }: { title: string; body: string; logout?: boolean }) {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-100 p-5">
      <div className="max-w-md rounded-2xl bg-white p-6 text-center shadow">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-slate-600">{body}</p>
        {logout && (
          <Btn className="mt-5" onClick={() => void supabase?.auth.signOut()}>
            Log out
          </Btn>
        )}
      </div>
    </div>
  );
}
function Notice({ value, clear }: { value: string; clear: () => void }) {
  return value ? (
    <div className="mb-4 flex justify-between rounded bg-emerald-100 p-3 text-sm text-emerald-900">
      {value}
      <button onClick={clear}>×</button>
    </div>
  ) : null;
}
function Login({ setSession }: { setSession: (s: Session | null) => void }) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const { data, error: authError } = await supabase!.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) {
        setError(
          authError.message === "Failed to fetch"
            ? "Unable to reach Supabase Auth. Check the network connection and deployment configuration."
            : authError.message,
        );
      } else if (data.session) {
        setSession(data.session);
      } else {
        setError("Sign-in did not return a session. Please try again.");
      }
    } catch {
      setError("Unable to complete sign-in. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="grid min-h-screen place-items-center bg-slate-100 p-5 text-slate-950">
      <form
        onSubmit={go}
        aria-busy={loading}
        className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow"
      >
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Private area
        </p>
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <label htmlFor="admin-email">
          Email
          <Input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label htmlFor="admin-password">
          Password
          <Input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <Btn type="submit" disabled={loading} className="w-full">
          {loading ? "Signing in…" : "Sign in"}
        </Btn>
      </form>
    </div>
  );
}
function Overview({ notify }: { notify: (value: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [importing, setImporting] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);
  const [importStage, setImportStage] = useState("");
  useEffect(() => {
    void supabase!
      .from("projects")
      .select("status")
      .then(({ data, error }) => {
        if (error) notify(error.message);
        else setRows(data ?? []);
      });
  }, []);
  const importContent = async () => {
    console.info("[portfolio import] confirmed by owner");
    setConfirmingImport(false);
    setImporting(true);
    setImportStage("Starting import…");
    try {
      const result = await importApprovedContent(supabase!, (stage) => {
        console.info("[portfolio import]", stage);
        setImportStage(stage);
      });
      setImportStage("Import complete.");
      notify(
        result.inserted.length
          ? `Imported ${result.inserted.length} approved records. ${result.existing.length} existing records were preserved.${result.conflicts.length ? ` ${result.conflicts.length} project conflict(s) were skipped.` : ""}`
          : `Nothing imported. ${result.existing.length} existing records were preserved.${result.conflicts.length ? ` ${result.conflicts.length} project conflict(s) were skipped.` : ""}`,
      );
      const { data } = await supabase!.from("projects").select("status");
      setRows(data ?? []);
    } catch (error) {
      console.error("[portfolio import] failed", error);
      setImportStage("Import failed.");
      notify(
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error
            ? String(error.message)
            : "Initial content import failed.",
      );
    } finally {
      setImporting(false);
    }
  };
  return (
    <section>
      <h2 className="text-2xl font-semibold">Overview</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {[
          ["Projects", rows.length],
          ["Published", rows.filter((x) => x.status === "published").length],
          ["Drafts", rows.filter((x) => x.status === "draft").length],
        ].map(([x, n]) => (
          <div key={String(x)} className="rounded-xl bg-white p-5 shadow">
            <p className="text-sm text-slate-600">{x}</p>
            <p className="text-3xl font-semibold">{n}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50 p-5">
        <h3 className="font-semibold">Initial approved-content import</h3>
        <p className="mt-1 max-w-2xl text-sm text-slate-700">
          Imports the checked-in profile, homepage, experience, expertise, and three projects only
          when their stable records do not already exist. It never overwrites remote editorial work,
          media, or case-study blocks.
        </p>
        {!confirmingImport ? (
          <Btn
            className="mt-3 bg-indigo-700"
            disabled={importing}
            onClick={() => setConfirmingImport(true)}
          >
            {importing ? "Importing…" : "Import missing approved content"}
          </Btn>
        ) : (
          <div className="mt-4 rounded-lg border border-indigo-300 bg-white p-4">
            <p className="text-sm text-slate-800">
              Import only missing approved local records? Existing Supabase content will not be
              changed.
            </p>
            <div className="mt-3 flex gap-2">
              <Btn
                className="bg-indigo-700"
                disabled={importing}
                onClick={() => void importContent}
              >
                {importing ? "Importing…" : "Confirm import"}
              </Btn>
              <Btn
                className="bg-slate-500"
                disabled={importing}
                onClick={() => {
                  setConfirmingImport(false);
                  notify("Import cancelled. No content was changed.");
                }}
              >
                Cancel
              </Btn>
            </div>
          </div>
        )}
        {importStage && (
          <p role="status" className="mt-3 text-sm text-slate-700">
            {importStage}
          </p>
        )}
      </div>
    </section>
  );
}
function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    if (dirty) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

function readText(source: Row, path: string, fallback = "") {
  const result = path
    .split(".")
    .reduce<unknown>((value, key) => (value as Row | undefined)?.[key], source);
  return typeof result === "string" ? result : fallback;
}
function writeText(source: Row, path: string, value: string): Row {
  const keys = path.split(".");
  const output: Row = { ...source };
  let cursor: Row = output;
  let input: Row = source;
  for (const key of keys.slice(0, -1)) {
    const current = input[key];
    cursor[key] = Array.isArray(current) ? [...current] : { ...(current as Row | undefined) };
    cursor = cursor[key] as Row;
    input = (input[key] as Row | undefined) ?? {};
  }
  cursor[keys.at(-1)!] = value;
  return output;
}
function SiteForm({
  kind,
  title,
  notify,
}: {
  kind: "homepage" | "profile" | "seo";
  title: string;
  notify: (v: string) => void;
}) {
  const [value, setValue] = useState<Row>({}),
    [saved, setSaved] = useState("{}"),
    [status, setStatus] = useState("draft"),
    [saving, setSaving] = useState(false);
  const [avatarOptions, setAvatarOptions] = useState<Row[]>([]);
  const dirty = JSON.stringify(value) !== saved;
  useUnsavedWarning(dirty);
  useEffect(() => {
    void supabase!
      .from("site_settings")
      .select(`${kind},status`)
      .eq("id", "primary")
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return notify(error.message);
        const next = ((data as Row | null)?.[kind] as Row | undefined) ?? {};
        setValue(next);
        setSaved(JSON.stringify(next));
        setStatus(((data as Row | null)?.status as string) ?? "draft");
      });
  }, [kind, notify]);
  useEffect(() => {
    if (kind !== "profile") return;
    void supabase!
      .from("media_assets")
      .select("id,alt_text")
      .eq("is_public", true)
      .eq("media_type", "image")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) return notify(error.message);
        setAvatarOptions(data ?? []);
      });
  }, [kind, notify]);
  const save = async (nextStatus = status) => {
    setSaving(true);
    const published = nextStatus === "published";
    const { error } = await supabase!.from("site_settings").upsert({
      id: "primary",
      [kind]: value,
      status: nextStatus,
      published_at: published ? new Date().toISOString() : null,
    });
    setSaving(false);
    if (error) return notify(error.message);
    setSaved(JSON.stringify(value));
    setStatus(nextStatus);
    notify(published ? "Published content saved." : "Draft saved.");
  };
  const fields =
    kind === "homepage"
      ? [
          ["hero.screenReaderHeadline", "Hero accessibility headline", false],
          ["hero.lines.0", "Hero line 1", false],
          ["hero.lines.1", "Hero line 2", false],
          ["hero.lines.2", "Hero line 3", false],
          ["hero.lines.3", "Hero line 4", false],
          ["hero.lines.4", "Hero line 5", false],
          ["hero.role", "Professional role", false],
          ["hero.description", "Hero description", true],
          ["hero.meta.basedIn", "Hero location label", false],
          ["hero.meta.availability", "Hero availability label", false],
          ["hero.meta.focus", "Hero focus label", false],
          ["hero.meta.practice", "Hero practice label", false],
          ["selectedWork.heading.0", "Selected work heading 1", false],
          ["selectedWork.heading.1", "Selected work heading 2", false],
          ["selectedWork.heading.2", "Selected work heading 3", false],
          ["selectedWork.description", "Selected work description", true],
          ["selectedWork.notice", "Selected work notice", true],
          ["expertise.heading.0", "Expertise heading 1", false],
          ["expertise.heading.1", "Expertise heading 2", false],
          ["expertise.description", "Expertise description", true],
          ["experience.heading.0", "Experience heading 1", false],
          ["experience.heading.1", "Experience heading 2", false],
          ["experience.heading.2", "Experience heading 3", false],
          ["experience.description", "Experience description", true],
          ["philosophy.manifesto", "Philosophy manifesto", true],
          ["philosophy.tenets.0.title", "Philosophy principle I", false],
          ["philosophy.tenets.0.body", "Principle I description", true],
          ["philosophy.tenets.1.title", "Philosophy principle II", false],
          ["philosophy.tenets.1.body", "Principle II description", true],
          ["philosophy.tenets.2.title", "Philosophy principle III", false],
          ["philosophy.tenets.2.body", "Principle III description", true],
          ["contact.availability", "Contact availability", false],
          ["contact.heading.0", "Contact heading 1", false],
          ["contact.heading.1", "Contact heading 2", false],
          ["contact.description", "Contact description", true],
        ]
      : kind === "profile"
        ? [
            ["name", "Full name", false],
            ["firstName", "First name", false],
            ["lastName", "Last name", false],
            ["role", "Professional role", false],
            ["location", "Location", false],
            ["availability", "Availability", false],
            ["email", "Email", false],
            ["linkedinUrl", "LinkedIn URL", false],
          ]
        : [
            ["title", "SEO title", false],
            ["description", "SEO description", true],
          ];
  return (
    <section>
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">
        Edits stay private until you explicitly publish them.
      </p>
      <div className="mt-5 grid gap-4 rounded-xl bg-white p-5 shadow md:grid-cols-2">
        {fields.map(([path, label, multiline]) => (
          <label key={path as string} className={multiline ? "md:col-span-2" : ""}>
            {label as string}
            {multiline ? (
              <Area
                value={readText(value, path as string)}
                onChange={(e) => setValue(writeText(value, path as string, e.target.value))}
              />
            ) : (
              <Input
                value={readText(value, path as string)}
                onChange={(e) => setValue(writeText(value, path as string, e.target.value))}
              />
            )}
          </label>
        ))}
        {kind === "profile" && (
          <ResumeManager mediaId={readText(value, "resumeMediaId")} legacyUrl={readText(value, "resumePdfUrl")} onChanged={(id) => {
            setValue(current => ({...current, resumeMediaId: id, resumePdfUrl: null}));
            setSaved(previous => JSON.stringify({...JSON.parse(previous), resumeMediaId: id, resumePdfUrl: null}));
          }} />
        )}
        {kind === "profile" && (
          <label className="md:col-span-2">
            Profile photo
            <select
              className="mt-1 w-full rounded border border-slate-300 p-2"
              value={readText(value, "avatarMediaId")}
              onChange={(e) => setValue(writeText(value, "avatarMediaId", e.target.value))}
            >
              <option value="">No photo (AK)</option>
              {avatarOptions.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.alt_text || asset.id}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === "profile" && (
          <label className="md:col-span-2">
            Specialisations, one per line
            <Area
              value={Array.isArray(value.specialization) ? value.specialization.join("\n") : ""}
              onChange={(e) =>
                setValue({
                  ...value,
                  specialization: e.target.value
                    .split("\n")
                    .map((item) => item.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-600">
          {dirty ? "Unsaved changes" : `Saved as ${status}`}
        </span>
        <Btn disabled={!dirty || saving} onClick={() => void save("draft")}>
          {saving ? "Saving…" : "Save draft"}
        </Btn>
        <Btn className="bg-indigo-700" disabled={saving} onClick={() => void save("published")}>
          Publish
        </Btn>
      </div>
    </section>
  );
}
const blank = {
  id: "",
  slug: "",
  name: "",
  project_index: "",
  category: "",
  kind: "",
  tagline: "",
  description: "",
  atmosphere: "architectural",
  featured: false,
  display_order: 0,
  status: "draft",
  focus: [],
  contribution: [],
};
function Projects({ notify }: { notify: (x: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]),
    [edit, setEdit] = useState<Row | null>(null);
  const load = () =>
    supabase!
      .from("projects")
      .select("*")
      .order("display_order")
      .then(({ data }) => setRows(data ?? []));
  useEffect(() => {
    void load();
  }, []);
  const save = async () => {
    if (!edit) return;
    const row = {
      ...edit,
      id: edit.id || crypto.randomUUID(),
      focus: Array.isArray(edit.focus)
        ? edit.focus
        : String(edit.focus).split("\n").filter(Boolean),
      contribution: Array.isArray(edit.contribution)
        ? edit.contribution
        : String(edit.contribution).split("\n").filter(Boolean),
      published_at:
        edit.status === "published" ? edit.published_at || new Date().toISOString() : null,
    };
    const { error } = await supabase!.from("projects").upsert(row);
    notify(error ? error.message : "Project saved.");
    if (!error) {
      setEdit(null);
      void load();
    }
  };
  return (
    <section>
      <div className="flex justify-between">
        <h2 className="text-2xl font-semibold">Projects</h2>
        <Btn onClick={() => setEdit({ ...blank, display_order: rows.length })}>New project</Btn>
      </div>
      {edit && (
        <div className="mt-5 grid gap-3 rounded-xl bg-white p-5 shadow md:grid-cols-2">
          {["name", "slug", "project_index", "category", "kind", "tagline"].map((k) => (
            <label key={k}>
              {k.replace(/_/g, " ")}
              <Input
                value={edit[k] ?? ""}
                onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Description
            <Area
              value={edit.description}
              onChange={(e) => setEdit({ ...edit, description: e.target.value })}
            />
          </label>
          <label>
            Focus, one per line
            <Area
              value={(edit.focus ?? []).join("\n")}
              onChange={(e) => setEdit({ ...edit, focus: e.target.value })}
            />
          </label>
          <label>
            Contributions, one per line
            <Area
              value={(edit.contribution ?? []).join("\n")}
              onChange={(e) => setEdit({ ...edit, contribution: e.target.value })}
            />
          </label>
          <label>
            Order
            <Input
              type="number"
              value={edit.display_order}
              onChange={(e) => setEdit({ ...edit, display_order: Number(e.target.value) })}
            />
          </label>
          <label>
            Status
            <select
              className="mt-1 w-full rounded border p-2"
              value={edit.status}
              onChange={(e) => setEdit({ ...edit, status: e.target.value })}
            >
              <option>draft</option>
              <option>published</option>
              <option>archived</option>
            </select>
          </label>
          <label className="mt-6 flex gap-2">
            <input
              type="checkbox"
              checked={edit.featured}
              onChange={(e) => setEdit({ ...edit, featured: e.target.checked })}
            />
            Featured
          </label>
          <div className="flex gap-2">
            <Btn onClick={() => void save()}>Save</Btn>
            <Btn className="bg-slate-500" onClick={() => setEdit(null)}>
              Cancel
            </Btn>
          </div>
          {edit.id && <ProjectMedia projectId={edit.id} notify={notify} />}
        </div>
      )}
      <div className="mt-5 space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex justify-between rounded-xl bg-white p-4 shadow">
            <span>
              <b>{r.name}</b> <small>{r.status}</small>
            </span>
            <button className="underline" onClick={() => setEdit(r)}>
              Edit
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
function DirectImageUpload({
  label,
  notify,
  onReady,
  successMessage = "Image uploaded and selected. Save the block to attach it.",
}: {
  label: string;
  notify: (value: string) => void;
  onReady: (mediaId: string) => void | boolean | Promise<void | boolean>;
  successMessage?: string;
}) {
  const [file, setFile] = useState<File | null>(null),
    [alt, setAlt] = useState(""),
    [busy, setBusy] = useState(false),
    [preview, setPreview] = useState("");
  const select = (next: File | null) => {
    setFile(next);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return next ? URL.createObjectURL(next) : "";
    });
  };
  const upload = async () => {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"].includes(file.type) ||
      file.size > 52_428_800
    )
      return notify("Choose an image smaller than 50 MiB.");
    setBusy(true);
    try {
      const id = crypto.randomUUID(),
        path = `drafts/${id}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: uploadError } = await supabase!.storage
        .from("portfolio-private")
        .upload(path, file, { contentType: file.type });
      if (uploadError) return notify(uploadError.message);
      const { error: metadataError } = await supabase!.from("media_assets").insert({
        id,
        bucket: "portfolio-private",
        storage_path: path,
        media_type: "image",
        alt_text: alt.trim(),
        is_public: false,
      });
      if (metadataError)
        return notify(`Image uploaded, but metadata failed: ${metadataError.message}`);
      const { error: promoteError } = await supabase!.functions.invoke("promote-media", {
        body: { mediaId: id },
      });
      if (promoteError)
        return notify(
          `Upload completed, but promotion failed: ${await edgeErrorMessage(promoteError)}`,
        );
      const attached = await onReady(id);
      if (attached === false)
        return notify("Image uploaded but attachment failed. Select it from the library to retry.");
      notify(successMessage);
      setFile(null);
      select(null);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Image upload failed. Please retry.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-3">
      <p className="text-sm font-medium">{label}</p>
      <Input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        onChange={(e) => select(e.target.files?.[0] ?? null)}
      />
      <Input
        placeholder="Required descriptive alt text"
        value={alt}
        onChange={(e) => setAlt(e.target.value)}
      />
      {preview && (
        <img
          className="mt-3 max-h-36 rounded object-cover"
          src={preview}
          alt="Selected upload preview"
        />
      )}
      <Btn className="mt-3" disabled={!file || !alt.trim() || busy} onClick={() => void upload()}>
        {busy ? "Uploading…" : "Upload image"}
      </Btn>
    </div>
  );
}
function ProjectMedia({
  projectId,
  notify,
}: {
  projectId: string;
  notify: (value: string) => void;
}) {
  const [assets, setAssets] = useState<Row[]>([]),
    [attached, setAttached] = useState<Row[]>([]),
    [mediaId, setMediaId] = useState(""),
    [role, setRole] = useState("cover"),
    [order, setOrder] = useState(0),
    [reordering, setReordering] = useState(false);
  const load = () => {
    void supabase!
      .from("media_assets")
      .select("id,alt_text,is_public,media_type")
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setAssets(data ?? []);
        if (!mediaId && data?.[0]) setMediaId(data[0].id);
      });
    void supabase!
      .from("project_media")
      .select("media_id,role,display_order,media_assets(alt_text)")
      .eq("project_id", projectId)
      .order("display_order")
      .then(({ data }) => setAttached(data ?? []));
  };
  useEffect(load, [projectId]);
  const attach = async (selectedMediaId = mediaId, appendGallery = false) => {
    if (!selectedMediaId) return false;
    // Replacing a cover only removes its relationship; it never deletes the media asset.
    const previousCover = attached.find((item) => item.role === "cover");
    if (role === "cover") {
      const { error: removeError } = await supabase!
        .from("project_media")
        .delete()
        .eq("project_id", projectId)
        .eq("role", "cover");
      if (removeError) {
        notify(removeError.message);
        return false;
      }
    }
    const { error } = await supabase!.from("project_media").upsert({
      project_id: projectId,
      media_id: selectedMediaId,
      role,
      display_order:
        role === "cover"
          ? 0
          : appendGallery
            ? Math.max(
                -1,
                ...attached
                  .filter((item) => item.role === "gallery")
                  .map((item) => item.display_order),
              ) + 1
            : order,
    });
    if (error && previousCover && role === "cover") {
      const { error: restoreError } = await supabase!.from("project_media").upsert({
        project_id: projectId,
        media_id: previousCover.media_id,
        role: "cover",
        display_order: 0,
      });
      notify(
        restoreError
          ? `Attachment failed and cover restoration failed: ${error.message}; ${restoreError.message}`
          : `Attachment failed; previous cover restored: ${error.message}`,
      );
      return false;
    }
    notify(error ? error.message : "Media attached.");
    if (!error) load();
    return !error;
  };
  const moveGalleryUp = async (selectedId: string) => {
    const gallery = attached
      .filter((item) => item.role === "gallery")
      .sort((a, b) => a.display_order - b.display_order);
    const index = gallery.findIndex((item) => item.media_id === selectedId);
    if (index < 1 || reordering) return;
    setReordering(true);
    try {
      const upper = gallery[index - 1],
        lower = gallery[index];
      await swapBlockOrder(
        { id: upper.media_id, display_order: upper.display_order },
        { id: lower.media_id, display_order: lower.display_order },
        Math.max(...gallery.map((item) => item.display_order)) + 1,
        async (id, display_order) => {
          const { error } = await supabase!
            .from("project_media")
            .update({ display_order })
            .eq("project_id", projectId)
            .eq("media_id", id)
            .eq("role", "gallery");
          if (error) throw error;
        },
      );
      notify("Gallery order saved.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to reorder gallery.");
    } finally {
      setReordering(false);
      load();
    }
  };
  const detach = async (attachedMediaId: string) => {
    const { error } = await supabase!
      .from("project_media")
      .delete()
      .eq("project_id", projectId)
      .eq("media_id", attachedMediaId);

    if (error) return notify(error.message);
    notify("Media removed from project.");
    load();
  };
  return (
    <div className="md:col-span-2 rounded-lg border border-slate-200 p-4">
      <p className="font-medium">Published project media</p>
      <p className="mt-1 text-xs text-slate-600">
        Upload here or choose an existing image. Replacing a cover keeps the previous asset in the
        library.
      </p>
      <DirectImageUpload
        label={`Upload and attach as ${role}`}
        notify={notify}
        onReady={(id) => attach(id, true)}
        successMessage="Image uploaded and attached to this project."
      />
      <div className="mt-3 grid gap-2 md:grid-cols-4">
        <select
          className="rounded border p-2 md:col-span-2"
          value={mediaId}
          onChange={(e) => setMediaId(e.target.value)}
        >
          {assets.map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.alt_text || asset.id}
            </option>
          ))}
        </select>
        <select
          className="rounded border p-2"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="cover">Cover</option>
          <option value="gallery">Gallery</option>
        </select>
        <Input
          type="number"
          aria-label="Gallery order"
          disabled={role === "cover"}
          value={order}
          onChange={(e) => setOrder(Number(e.target.value))}
        />
      </div>
      <Btn className="mt-3" disabled={!mediaId} onClick={() => void attach()}>
        Attach media
      </Btn>
      <ul className="mt-3 space-y-1 text-sm">
        {attached.map((item) => (
          <li key={item.media_id}>
            {item.role} · {(item.media_assets as Row | null)?.alt_text || item.media_id}
            {item.role === "gallery" && (
              <Btn disabled={reordering} onClick={() => void moveGalleryUp(String(item.media_id))}>
                Move up
              </Btn>
            )}
            <Btn onClick={() => void detach(String(item.media_id))}>Remove from project</Btn>
          </li>
        ))}
      </ul>
    </div>
  );
}
function validDecisionPayload(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const decision = value as Row;
  return Boolean(
    String(decision.challenge ?? "").trim() &&
    String(decision.context ?? "").trim() &&
    Array.isArray(decision.alternatives) &&
    decision.alternatives.length > 0 &&
    decision.alternatives.every(
      (option: Row) => String(option.label ?? "").trim() && String(option.note ?? "").trim(),
    ) &&
    Array.isArray(decision.constraints) &&
    decision.constraints.every((constraint: unknown) => typeof constraint === "string") &&
    Number.isInteger(decision.chosenIndex) &&
    decision.chosenIndex >= 0 &&
    decision.chosenIndex < decision.alternatives.length &&
    String(decision.rationale ?? "").trim() &&
    String(decision.result ?? "").trim(),
  );
}
function Cases({
  notify,
  onDirtyChange,
}: {
  notify: (x: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [projects, setProjects] = useState<Row[]>([]),
    [project, setProject] = useState(approvedProjects[0]?.id ?? ""),
    [blocks, setBlocks] = useState<Row[]>([]),
    [saved, setSaved] = useState<Row[]>([]),
    [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading"),
    [loadMessage, setLoadMessage] = useState(""),
    [projectsMessage, setProjectsMessage] = useState(""),
    [section, setSection] = useState<CaseStudySectionId>("overview"),
    [slot, setSlot] = useState(""),
    [busy, setBusy] = useState(false),
    [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const loadRequest = useRef(0);
  const isDirty = blocks.some(
    (item) => JSON.stringify(item) !== JSON.stringify(saved.find((old) => old.id === item.id)),
  );
  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);
  useEffect(() => {
    void supabase!
      .from("projects")
      .select("id,name")
      .order("display_order")
      .then(({ data, error }) => {
        if (error) {
          setProjectsMessage(`Unable to load project choices: ${error.message}`);
          return;
        }
        setProjects(data ?? []);
        if (data?.[0])
          setProject((current) => (data.some((row) => row.id === current) ? current : data[0].id));
        else
          setProjectsMessage(
            "Project choices were not returned. Editing requires the selected project's blocks to load successfully.",
          );
      });
  }, []);
  const load = async (projectId: string, preserveExceptId?: string) => {
    const requestId = ++loadRequest.current;
    setLoadState("loading");
    setLoadMessage("");
    try {
      const { data: auth, error: authError } = await supabase!.auth.getUser();
      if (authError || !auth.user)
        throw new Error("The owner session could not be verified. Sign in again before editing.");
      const { data: isOwner, error: ownerError } = await supabase!.rpc("is_portfolio_owner");
      if (ownerError) throw ownerError;
      if (isOwner !== true) throw new Error("This session is not authorized to edit case studies.");
      const { data, error, count } = await supabase!
        .from("case_study_blocks")
        .select("*", { count: "exact" })
        .eq("project_id", projectId)
        .order("display_order");
      if (requestId !== loadRequest.current) return;
      if (error) throw error;
      const safetyError = caseStudyLoadError(projectId, data, count);
      if (safetyError) throw new Error(safetyError);
      const loaded = data ?? [];
      if (preserveExceptId) {
        const unsaved = blocks.filter(
          (item) =>
            item.id !== preserveExceptId &&
            JSON.stringify(item) !== JSON.stringify(saved.find((old) => old.id === item.id)),
        );
        const unsavedById = new Map(unsaved.map((item) => [item.id, item]));
        setBlocks([
          ...loaded.map((item) => unsavedById.get(item.id) ?? item),
          ...unsaved.filter((item) => !loaded.some((row) => row.id === item.id)),
        ]);
      } else setBlocks(loaded);
      setSaved(loaded);
      setLoadState("ready");
    } catch (error) {
      if (requestId !== loadRequest.current) return;
      setLoadMessage(error instanceof Error ? error.message : "Unable to load existing blocks.");
      setLoadState("error");
    }
  };
  useEffect(() => {
    if (project) void load(project);
  }, [project]);
  const selectedSlot = caseStudySlots.find(
    (item) => item.sectionId === section && item.slot === slot,
  );
  const add = () => {
    if (!project || loadState !== "ready") return;
    if (
      selectedSlot &&
      selectedSlot.slot !== "decision" &&
      blocks.some(
        (item) =>
          item.payload?.sectionId === section &&
          item.payload?.slot === selectedSlot.slot &&
          item.status === "draft",
      )
    )
      return notify("A draft for this field already exists. Edit that draft instead.");
    const nextOrder = nextBlockOrder(
      blocks.map((item) => ({ display_order: Number(item.display_order) })),
    );
    setBlocks((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        project_id: project,
        block_type: selectedSlot?.type ?? "richText",
        display_order: nextOrder,
        payload: { sectionId: section, ...(selectedSlot ? { slot: selectedSlot.slot } : {}) },
        status: "draft",
      },
    ]);
    notify("Draft added locally. Save its card to persist it.");
  };
  const save = async (block: Row) => {
    if (busy || loadState !== "ready") return;
    const payload = {
      ...block.payload,
      id: block.id,
      type: block.block_type,
      order: block.display_order,
    };
    if (block.status === "published") {
      if (block.block_type === "decision" && !validDecisionPayload(payload.decision))
        return notify(
          "Complete the decision, alternatives, chosen option, rationale, and verified result before publishing.",
        );
      if (block.block_type === "richText" && !String(payload.body ?? "").trim())
        return notify("Write the text before publishing this block.");
      if (
        block.block_type === "outcomes" &&
        (!Array.isArray(payload.items) || !payload.items.length)
      )
        return notify("Add at least one verified item before publishing.");
      if (payload.slot === "publicationStatus" && !String(payload.title ?? "").trim())
        return notify("Add a case-study status label before publishing this field.");
      if (block.block_type === "comparison" && (!payload.beforeMediaId || !payload.afterMediaId))
        return notify("Both comparison images are required before publishing.");
      if ((block.block_type === "image" || block.block_type === "diagram") && !payload.mediaId)
        return notify("Attach an image before publishing this block.");
      if (
        block.block_type === "gallery" &&
        (!Array.isArray(payload.mediaIds) || !payload.mediaIds.length)
      )
        return notify("Add at least one gallery image before publishing.");
    }
    setBusy(true);
    try {
      const {
        data: latestOrder,
        error: orderError,
        count: latestCount,
      } = await supabase!
        .from("case_study_blocks")
        .select("id,display_order", { count: "exact" })
        .eq("project_id", project);
      if (orderError) throw orderError;
      if (
        !sameBlockOrder(
          saved.map((item) => ({ id: item.id, display_order: Number(item.display_order) })),
          latestOrder,
          latestCount,
        )
      )
        throw new Error(
          "Block order changed since loading. Reload before saving to avoid a conflict.",
        );
      const current = saved.find((item) => item.id === block.id);
      if (current && current.updated_at) {
        const { data: latest, error: checkError } = await supabase!
          .from("case_study_blocks")
          .select("updated_at")
          .eq("id", block.id)
          .single();
        if (checkError) throw checkError;
        if (latest.updated_at !== current.updated_at)
          throw new Error(
            "This block changed elsewhere. Reload before saving to avoid overwriting it.",
          );
      }
      const row = blockForSave(
        { ...block, payload } as {
          id: string;
          display_order: number;
          block_type: string;
          payload: Record<string, unknown>;
          status: "draft" | "published" | "archived";
          published_at?: string | null;
        },
        new Date().toISOString(),
      );
      if (block.status === "published") {
        const ids = [
          payload.mediaId,
          payload.beforeMediaId,
          payload.afterMediaId,
          ...(Array.isArray(payload.mediaIds) ? payload.mediaIds : []),
        ].filter((id: unknown): id is string => typeof id === "string" && Boolean(id.trim()));
        if (ids.length) {
          const { data: media, error: mediaError } = await supabase!
            .from("media_assets")
            .select("id,is_public,alt_text")
            .in("id", [...new Set(ids)]);
          if (mediaError) throw mediaError;
          if (media?.length !== new Set(ids).size || media.some((asset) => !asset.is_public))
            throw new Error("Publish each attached image through the existing upload flow first.");
          if (
            media.some((asset) => {
              const override =
                asset.id === payload.beforeMediaId
                  ? payload.beforeAlt
                  : asset.id === payload.afterMediaId
                    ? payload.afterAlt
                    : (payload.alts?.[asset.id] ?? payload.alt);
              return !String(asset.alt_text ?? "").trim() && !String(override ?? "").trim();
            })
          )
            throw new Error("Each published image needs descriptive alt text.");
        }
      }
      const replacing =
        block.status === "published" && payload.slot && payload.slot !== "decision"
          ? saved.filter(
              (item) =>
                item.id !== block.id &&
                item.status === "published" &&
                item.payload?.sectionId === payload.sectionId &&
                item.payload?.slot === payload.slot,
            )
          : [];
      if (replacing.length) {
        const { data: latest, error: latestError } = await supabase!
          .from("case_study_blocks")
          .select("id,updated_at")
          .in(
            "id",
            replacing.map((item) => item.id),
          );
        if (latestError) throw latestError;
        if (
          latest?.length !== replacing.length ||
          replacing.some(
            (item) =>
              latest.find((remote) => remote.id === item.id)?.updated_at !== item.updated_at,
          )
        )
          throw new Error(
            "The published version changed elsewhere. Reload before publishing this draft.",
          );
      }
      const rows = [
        ...replacing.map((item) => ({ ...item, status: "archived", published_at: null })),
        row,
      ];
      const { error } = await supabase!.from("case_study_blocks").upsert(rows);
      if (error) {
        if (isDisplayOrderConflict(error))
          throw new Error("Another block now uses this order. Reload before saving.");
        throw error;
      }
      notify(
        block.status === "published"
          ? "Published block saved. The public page will update after refresh."
          : "Block saved.",
      );
      await load(project, block.id);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to save block.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    if (loadState !== "ready") return;
    const original = saved.find((item) => item.id === id);
    if (!original) {
      setBlocks((current) => current.filter((item) => item.id !== id));
      setPendingDelete(null);
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase!
        .from("case_study_blocks")
        .delete()
        .eq("id", id)
        .eq("project_id", project)
        .eq("updated_at", original.updated_at)
        .select("id");
      if (error) throw error;
      if (!data?.length)
        throw new Error("This block changed elsewhere. Reload before deleting it.");
      notify("Block deleted from the database. Attached media remains in the library.");
      await load(project, id);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to delete block.");
    } finally {
      setBusy(false);
      setPendingDelete(null);
    }
  };
  const moveUp = async (block: Row) => {
    if (loadState !== "ready") return;
    const ordered = saved
      .filter((item) => item.payload?.sectionId === block.payload?.sectionId)
      .sort((a, b) => a.display_order - b.display_order);
    const index = ordered.findIndex((item) => item.id === block.id);
    if (index < 1 || busy) return;
    const upper = ordered[index - 1];
    const lower = ordered[index];
    if (
      blocks.some(
        (item) => JSON.stringify(item) !== JSON.stringify(saved.find((x) => x.id === item.id)),
      )
    )
      return notify("Save or discard unsaved changes before reordering.");
    setBusy(true);
    try {
      const { data: latest, error: latestError } = await supabase!
        .from("case_study_blocks")
        .select("id,display_order,updated_at")
        .in("id", [upper.id, lower.id]);
      if (latestError) throw latestError;
      if (
        latest?.length !== 2 ||
        [upper, lower].some((item) => {
          const remote = latest.find((row) => row.id === item.id);
          return (
            remote?.display_order !== item.display_order || remote?.updated_at !== item.updated_at
          );
        })
      )
        throw new Error("Block order changed elsewhere. Reload before reordering.");
      await swapBlockOrder(
        upper as { id: string; display_order: number },
        lower as { id: string; display_order: number },
        Math.max(...saved.map((item) => item.display_order)) + 1,
        async (id, display_order) => {
          const { error } = await supabase!
            .from("case_study_blocks")
            .update({ display_order })
            .eq("id", id)
            .eq("project_id", project)
            .select("id")
            .single();
          if (error) throw error;
        },
      );
      notify("Block order saved.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to reorder blocks.");
    } finally {
      await load(project);
      setBusy(false);
    }
  };
  const changeBlock = (id: string, patch: Row) =>
    setBlocks((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const renderBlock = (b: Row) => {
    const isSaved = saved.some((item) => item.id === b.id);
    const dirty = JSON.stringify(b) !== JSON.stringify(saved.find((item) => item.id === b.id));
    return (
      <div key={b.id} className="rounded-xl bg-white p-4 shadow">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600">
            {b.status} {dirty ? "· Unsaved changes" : "· Saved"}
          </span>
          {b.status === "published" && (
            <span className="text-xs text-amber-800">
              Saving this published block updates the public page.
            </span>
          )}
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          <label className="text-sm">
            Section
            <select
              className="mt-1 w-full rounded border p-2"
              value={b.payload?.sectionId ?? ""}
              onChange={(e) =>
                changeBlock(b.id, {
                  payload: {
                    ...b.payload,
                    sectionId: e.target.value || undefined,
                    slot: undefined,
                  },
                })
              }
            >
              <option value="">Existing unassigned content</option>
              {caseStudySections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Layout field
            <select
              className="mt-1 w-full rounded border p-2"
              value={b.payload?.slot ?? ""}
              onChange={(e) =>
                changeBlock(b.id, { payload: { ...b.payload, slot: e.target.value || undefined } })
              }
            >
              <option value="">Additional content in section</option>
              {caseStudySlots
                .filter(
                  (item) => item.sectionId === b.payload?.sectionId && item.type === b.block_type,
                )
                .map((item) => (
                  <option key={item.slot} value={item.slot}>
                    {item.label}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <select
          aria-label="Block type"
          value={b.block_type}
          onChange={(e) =>
            changeBlock(b.id, {
              block_type: e.target.value,
              payload: { ...b.payload, slot: undefined },
            })
          }
        >
          {[
            "heading",
            "richText",
            "quote",
            "callout",
            "outcomes",
            "decision",
            "image",
            "gallery",
            "comparison",
            "diagram",
          ].map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
        <BlockFields
          block={b}
          notify={notify}
          change={(patch) => changeBlock(b.id, { payload: { ...b.payload, ...patch } })}
        />
        <select
          aria-label="Publication status"
          value={b.status}
          onChange={(e) => changeBlock(b.id, { status: e.target.value })}
        >
          <option>draft</option>
          <option>published</option>
          <option>archived</option>
        </select>
        <div className="mt-3 flex flex-wrap gap-3">
          <Btn disabled={busy || loadState !== "ready" || !dirty} onClick={() => void save(b)}>
            Save block
          </Btn>
          {isSaved && b.status === "published" && (
            <Btn
              disabled={busy || loadState !== "ready"}
              onClick={() => {
                if (
                  b.payload?.slot &&
                  b.payload.slot !== "decision" &&
                  blocks.some(
                    (item) =>
                      item.id !== b.id &&
                      item.status === "draft" &&
                      item.payload?.sectionId === b.payload?.sectionId &&
                      item.payload?.slot === b.payload?.slot,
                  )
                )
                  return notify("A draft for this field already exists. Edit that draft instead.");
                const nextOrder = nextBlockOrder(
                  blocks.map((item) => ({ display_order: Number(item.display_order) })),
                );
                const { updated_at: _oldUpdate, ...copy } = b;
                setBlocks((current) => [
                  ...current,
                  {
                    ...copy,
                    id: crypto.randomUUID(),
                    display_order: nextOrder,
                    status: "draft",
                    published_at: null,
                  },
                ]);
                notify("Draft copy added locally. Save it before leaving this page.");
              }}
            >
              Create draft copy
            </Btn>
          )}
          <button
            className="text-sm underline disabled:opacity-50"
            disabled={
              busy ||
              loadState !== "ready" ||
              !isSaved ||
              saved
                .filter((item) => item.payload?.sectionId === b.payload?.sectionId)
                .sort((a, c) => a.display_order - c.display_order)[0]?.id === b.id
            }
            onClick={() => void moveUp(b)}
          >
            Move up
          </button>
          <button
            className="text-sm text-red-700 underline"
            disabled={busy || loadState !== "ready"}
            onClick={() => setPendingDelete(b.id)}
          >
            Remove
          </button>
        </div>
        {pendingDelete === b.id && (
          <div role="alert" className="mt-3 rounded bg-red-50 p-3 text-sm text-red-900">
            Delete this {b.status} block? This does not delete its media files.
            <div className="mt-2 flex gap-2">
              <Btn
                disabled={busy || loadState !== "ready"}
                className="bg-red-700"
                onClick={() => void remove(b.id)}
              >
                Confirm delete
              </Btn>
              <Btn className="bg-slate-500" onClick={() => setPendingDelete(null)}>
                Cancel
              </Btn>
            </div>
          </div>
        )}
      </div>
    );
  };
  return (
    <section>
      <div className="flex justify-between">
        <h2 className="text-2xl font-semibold">Case Studies</h2>
      </div>
      {projectsMessage && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {projectsMessage}
        </p>
      )}
      {loadState === "loading" && (
        <p role="status" className="mt-3 text-sm text-slate-600">
          Loading existing blocks…
        </p>
      )}
      {loadMessage && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {loadMessage}
        </p>
      )}
      {loadState === "error" && project && (
        <Btn className="mt-3" onClick={() => void load(project)}>
          Retry loading blocks
        </Btn>
      )}
      <select
        className="mt-5 rounded border p-2"
        value={project}
        onChange={(e) => {
          if (isDirty && !window.confirm("Discard unsaved case-study changes?")) return;
          loadRequest.current += 1;
          setBlocks([]);
          setSaved([]);
          setLoadState("loading");
          setProject(e.target.value);
        }}
      >
        {projects.length ? (
          projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))
        ) : project ? (
          <option value={project}>
            {approvedProjects.find((item) => item.id === project)?.name ?? project}
          </option>
        ) : null}
      </select>
      <div className="mt-5 rounded-xl bg-white p-4 shadow">
        <p className="font-medium">Add content to an existing section</p>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          <select
            aria-label="Case study section"
            className="rounded border p-2"
            value={section}
            onChange={(e) => {
              setSection(e.target.value as CaseStudySectionId);
              setSlot("");
            }}
          >
            {caseStudySections.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Existing layout field"
            className="rounded border p-2"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
          >
            <option value="">Additional content block inside this section</option>
            {caseStudySlots
              .filter((item) => item.sectionId === section)
              .map((item) => (
                <option key={item.slot} value={item.slot}>
                  {item.label}
                </option>
              ))}
          </select>
        </div>
        <Btn className="mt-3" disabled={!project || busy || loadState !== "ready"} onClick={add}>
          Add draft block
        </Btn>
        <p className="mt-2 text-xs text-slate-600">
          Drafts are private. The existing page changes only when its blocks are published.
        </p>
      </div>
      {caseStudySections.map((item) => {
        const group = blocks
          .filter((block) => block.payload?.sectionId === item.id)
          .sort((a, b) => a.display_order - b.display_order);
        return group.length ? (
          <div key={item.id} className="mt-6 space-y-3">
            <h3 className="text-lg font-semibold">{item.label}</h3>
            {group.map(renderBlock)}
          </div>
        ) : null;
      })}
      {blocks.some((block) => !block.payload?.sectionId) && (
        <div className="mt-6 space-y-3">
          <h3 className="text-lg font-semibold">Existing unassigned blocks</h3>
          <p className="text-sm text-slate-600">
            These blocks are preserved in their original state and order. Assign a section only if
            you intend to place one in the template.
          </p>
          {blocks
            .filter((block) => !block.payload?.sectionId)
            .sort((a, b) => a.display_order - b.display_order)
            .map(renderBlock)}
        </div>
      )}
    </section>
  );
}
function AdminMediaPreview({
  mediaId,
  label,
  alt,
}: {
  mediaId: string;
  label: string;
  alt?: string;
}) {
  const [preview, setPreview] = useState<{ url: string; alt: string } | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setPreview(null);
    setMessage(mediaId.trim() ? "Loading image preview…" : "No image selected yet.");
    if (!mediaId.trim()) return;

    const load = async () => {
      try {
        const { data: asset, error: lookupError } = await supabase!
          .from("media_assets")
          .select("bucket,storage_path,alt_text,media_type")
          .eq("id", mediaId.trim())
          .maybeSingle();
        if (!active) return;
        if (lookupError || !asset || asset.media_type !== "image") {
          setPreview(null);
          setMessage("Image preview unavailable. Check the media ID and owner access.");
          return;
        }
        if (asset.bucket !== "portfolio-private" && asset.bucket !== "portfolio-published") {
          setPreview(null);
          setMessage("Image preview unavailable: unexpected storage bucket.");
          return;
        }
        const { data, error } = await supabase!.storage
          .from(asset.bucket)
          .createSignedUrl(asset.storage_path, 300);
        if (!active) return;
        if (error || !data?.signedUrl) {
          setPreview(null);
          setMessage("Image preview unavailable. Storage access may have expired.");
          return;
        }
        setPreview({ url: data.signedUrl, alt: asset.alt_text || label });
        setMessage("");
      } catch {
        if (!active) return;
        setPreview(null);
        setMessage("Image preview unavailable. Check the connection and retry.");
      }
    };
    void load();
    const refresh = window.setInterval(() => void load(), 240_000);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, [mediaId, label]);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="mb-2 text-sm font-medium">{label} preview</p>
      {preview ? (
        <img
          src={preview.url}
          alt={alt || preview.alt}
          className="max-h-48 w-full rounded object-contain"
          onError={() => {
            setPreview(null);
            setMessage("Image could not be displayed. Check the stored file.");
          }}
        />
      ) : (
        <p role="status" className="text-sm text-slate-600">
          {message}
        </p>
      )}
    </div>
  );
}

export function updateDecisionDraft(decision: Row, blockId: string, patch: Row): Row {
  return {
    ...decision,
    id: decision.id || blockId,
    constraints: Array.isArray(decision.constraints) ? decision.constraints : [],
    chosenIndex: Number.isInteger(decision.chosenIndex) ? decision.chosenIndex : 0,
    ...patch,
  };
}

function BlockFields({
  block,
  change,
  notify,
}: {
  block: Row;
  change: (patch: Row) => void;
  notify: (value: string) => void;
}) {
  const payload = block.payload ?? {};
  const text = (key: string) => String(payload[key] ?? "");
  const lines = (key: string) => (Array.isArray(payload[key]) ? payload[key].join("\n") : "");
  if (block.block_type === "heading")
    return (
      <label className="mt-3 block">
        Heading
        <Input value={text("text")} onChange={(e) => change({ text: e.target.value, level: 2 })} />
      </label>
    );
  if (block.block_type === "richText")
    return (
      <label className="mt-3 block">
        Text
        <Area value={text("body")} onChange={(e) => change({ body: e.target.value })} />
      </label>
    );
  if (block.block_type === "quote")
    return (
      <>
        <label className="mt-3 block">
          Quote
          <Area value={text("quote")} onChange={(e) => change({ quote: e.target.value })} />
        </label>
        <label className="mt-3 block">
          Attribution
          <Input
            value={text("attribution")}
            onChange={(e) => change({ attribution: e.target.value })}
          />
        </label>
      </>
    );
  if (block.block_type === "callout" && payload.slot === "publicationStatus")
    return (
      <div className="mt-3 space-y-3">
        <label className="block text-sm">
          Case-study status label
          <Input value={text("title")} onChange={(e) => change({ title: e.target.value })} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={payload.showNotice !== false}
            onChange={(e) => change({ showNotice: e.target.checked })}
          />
          Show status notice banner
        </label>
        {payload.showNotice !== false && (
          <label className="block text-sm">
            Notice text
            <Area value={text("body")} onChange={(e) => change({ body: e.target.value })} />
          </label>
        )}
      </div>
    );
  if (block.block_type === "callout")
    return (
      <>
        <label className="mt-3 block">
          Title
          <Input value={text("title")} onChange={(e) => change({ title: e.target.value })} />
        </label>
        <label className="mt-3 block">
          Body
          <Area value={text("body")} onChange={(e) => change({ body: e.target.value })} />
        </label>
      </>
    );
  if (block.block_type === "outcomes")
    return (
      <label className="mt-3 block">
        Verified outcomes, one per line
        <Area
          value={lines("items")}
          onChange={(e) =>
            change({
              items: e.target.value
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
            })
          }
        />
      </label>
    );
  if (block.block_type === "decision") {
    const decision = (payload.decision ?? {}) as Row;
    const alternatives = Array.isArray(decision.alternatives)
      ? (decision.alternatives as Row[])
      : [];
    const setDecision = (patch: Row) =>
      change({ decision: updateDecisionDraft(decision, block.id, patch) });
    return (
      <div className="mt-3 space-y-3 rounded-lg border border-slate-200 p-3">
        <p className="text-sm font-medium">Decision Explorer content</p>
        <label className="block text-sm">
          Challenge
          <Area
            value={decision.challenge ?? ""}
            onChange={(e) => setDecision({ challenge: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          Context
          <Area
            value={decision.context ?? ""}
            onChange={(e) => setDecision({ context: e.target.value })}
          />
        </label>
        <p className="text-sm font-medium">Alternatives</p>
        {alternatives.map((option, index) => (
          <div key={index} className="rounded border p-2">
            <label className="block text-sm">
              Option {index + 1}
              <Input
                value={option.label ?? ""}
                onChange={(e) =>
                  setDecision({
                    alternatives: alternatives.map((item, i) =>
                      i === index ? { ...item, label: e.target.value } : item,
                    ),
                  })
                }
              />
            </label>
            <label className="block text-sm">
              Trade-off
              <Area
                value={option.note ?? ""}
                onChange={(e) =>
                  setDecision({
                    alternatives: alternatives.map((item, i) =>
                      i === index ? { ...item, note: e.target.value } : item,
                    ),
                  })
                }
              />
            </label>
            <button
              className="text-sm text-red-700 underline"
              onClick={() =>
                setDecision({
                  alternatives: alternatives.filter((_, i) => i !== index),
                  chosenIndex: 0,
                })
              }
            >
              Remove option
            </button>
          </div>
        ))}
        <Btn
          onClick={() => setDecision({ alternatives: [...alternatives, { label: "", note: "" }] })}
        >
          Add alternative
        </Btn>
        <label className="block text-sm">
          Constraints, one per line
          <Area
            value={Array.isArray(decision.constraints) ? decision.constraints.join("\n") : ""}
            onChange={(e) =>
              setDecision({
                constraints: e.target.value
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
        <label className="block text-sm">
          Chosen alternative
          <select
            className="mt-1 w-full rounded border p-2"
            value={decision.chosenIndex ?? 0}
            onChange={(e) => setDecision({ chosenIndex: Number(e.target.value) })}
          >
            {alternatives.map((option, index) => (
              <option key={index} value={index}>
                {option.label || `Option ${index + 1}`}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Rationale
          <Area
            value={decision.rationale ?? ""}
            onChange={(e) => setDecision({ rationale: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          Verified result (required to publish)
          <Area
            value={decision.result ?? ""}
            onChange={(e) => setDecision({ result: e.target.value })}
          />
        </label>
      </div>
    );
  }
  if (block.block_type === "comparison")
    return (
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label>
          Before media ID
          <Input
            value={text("beforeMediaId")}
            onChange={(e) => change({ beforeMediaId: e.target.value })}
          />
        </label>
        <label>
          After media ID
          <Input
            value={text("afterMediaId")}
            onChange={(e) => change({ afterMediaId: e.target.value })}
          />
        </label>
        <AdminMediaPreview
          mediaId={text("beforeMediaId")}
          label="Before image"
          alt={text("beforeAlt")}
        />
        <AdminMediaPreview
          mediaId={text("afterMediaId")}
          label="After image"
          alt={text("afterAlt")}
        />
        <label>
          Before label
          <Input
            value={text("beforeLabel")}
            onChange={(e) => change({ beforeLabel: e.target.value })}
          />
        </label>
        <label>
          After label
          <Input
            value={text("afterLabel")}
            onChange={(e) => change({ afterLabel: e.target.value })}
          />
        </label>
        <label>
          Before image alt text
          <Input
            value={text("beforeAlt")}
            onChange={(e) => change({ beforeAlt: e.target.value })}
          />
        </label>
        <label>
          After image alt text
          <Input value={text("afterAlt")} onChange={(e) => change({ afterAlt: e.target.value })} />
        </label>
        <DirectImageUpload
          label="Upload before image"
          notify={notify}
          onReady={(id) => change({ beforeMediaId: id })}
        />
        <DirectImageUpload
          label="Upload after image"
          notify={notify}
          onReady={(id) => change({ afterMediaId: id })}
        />
      </div>
    );
  if (block.block_type === "image" || block.block_type === "diagram")
    return (
      <>
        <label className="mt-3 block">
          Media ID
          <Input value={text("mediaId")} onChange={(e) => change({ mediaId: e.target.value })} />
        </label>
        <label className="mt-3 block">
          Image alt text override
          <Input value={text("alt")} onChange={(e) => change({ alt: e.target.value })} />
        </label>
        <DirectImageUpload
          label="Upload image"
          notify={notify}
          onReady={(id) => change({ mediaId: id })}
        />
        <label className="mt-3 block">
          Caption or description
          <Area
            value={text("caption") || text("description")}
            onChange={(e) =>
              change(
                block.block_type === "diagram"
                  ? { description: e.target.value }
                  : { caption: e.target.value },
              )
            }
          />
        </label>
      </>
    );
  return (
    <div className="mt-3">
      <label className="block">
        Gallery media IDs, one per line
        <Area
          value={lines("mediaIds")}
          onChange={(e) =>
            change({
              mediaIds: e.target.value
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
            })
          }
        />
      </label>
      {(Array.isArray(payload.mediaIds) ? payload.mediaIds : []).map((id: string) => (
        <div key={id} className="mt-2 grid gap-2 rounded border p-2 md:grid-cols-2">
          <label className="text-sm">
            Alt text for {id}
            <Input
              value={String(payload.alts?.[id] ?? "")}
              onChange={(e) => change({ alts: { ...payload.alts, [id]: e.target.value } })}
            />
          </label>
          <label className="text-sm">
            Caption
            <Input
              value={String(payload.captions?.[id] ?? "")}
              onChange={(e) => change({ captions: { ...payload.captions, [id]: e.target.value } })}
            />
          </label>
        </div>
      ))}
      <DirectImageUpload
        label="Upload gallery image"
        notify={notify}
        onReady={(id) =>
          change({ mediaIds: [...(Array.isArray(payload.mediaIds) ? payload.mediaIds : []), id] })
        }
      />
    </div>
  );
}
function Media({ notify }: { notify: (x: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]),
    [file, setFile] = useState<File | null>(null),
    [alt, setAlt] = useState(""),
    [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const load = () =>
    supabase!
      .from("media_assets")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => setRows(data ?? []));
  useEffect(() => {
    void load();
  }, []);
  const upload = async () => {
    if (!file) return;
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
      "image/gif",
      "video/mp4",
      "application/pdf",
    ];
    if (file.size > 52428800 || !allowed.includes(file.type))
      return notify("Unsupported file or file exceeds 50 MiB.");
    const id = crypto.randomUUID(),
      path = `drafts/${id}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    const { error: up } = await supabase!.storage
      .from("portfolio-private")
      .upload(path, file, { contentType: file.type });
    if (up) return notify(up.message);
    const media_type = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
        ? "video"
        : "document";
    const { error } = await supabase!.from("media_assets").insert({
      id,
      bucket: "portfolio-private",
      storage_path: path,
      media_type,
      alt_text: alt,
      is_public: false,
    });
    notify(error ? error.message : "Draft uploaded.");
    void load();
  };
  const promote = async (id: string) => {
    const { error } = await supabase!.functions.invoke("promote-media", { body: { mediaId: id } });
    notify(error ? await edgeErrorMessage(error) : "Media promoted.");
    void load();
  };
  const remove = async (id: string) => {
    const { data, error } = await supabase!.functions.invoke("delete-media", {
      body: { mediaId: id },
    });
    if (error) {
      const response = error.context instanceof Response ? error.context : null;
      let detail = await edgeErrorMessage(error);
      if (response?.status === 409) {
        try {
          const body = await response.clone().json();
          const places = Array.isArray(body?.usages)
            ? body.usages
                .map((usage: Row) => `${usage.resource_type}: ${usage.resource_id}`)
                .join(", ")
            : "a project, case-study block, or resume";
          detail = `Image is in use (${places}) and cannot be deleted.`;
        } catch {
          detail = "Image is in use and cannot be deleted.";
        }
      }
      notify(detail);
    } else notify(data?.deleted ? "Image and storage object deleted." : "Unable to delete image.");
    setPendingDelete(null);
    void load();
  };
  return (
    <section>
      <h2 className="text-2xl font-semibold">Media Library</h2>
      <div className="mt-5 rounded-xl bg-white p-5 shadow">
        <Input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <Input placeholder="Alt text" value={alt} onChange={(e) => setAlt(e.target.value)} />
        <Btn className="mt-3" disabled={!file} onClick={() => void upload()}>
          Upload draft
        </Btn>
      </div>
      <div className="mt-5 space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex justify-between rounded-xl bg-white p-4 shadow">
            <span>
              {r.alt_text || "Untitled"} <small>{r.bucket}</small>
            </span>
            <div className="flex gap-2">
              {!r.is_public && <Btn onClick={() => void promote(r.id)}>Promote</Btn>}
              <Btn className="bg-red-700" onClick={() => setPendingDelete(r.id)}>
                Delete
              </Btn>
            </div>
            {pendingDelete === r.id && (
              <div className="mt-3 w-full rounded border border-red-200 bg-red-50 p-3 text-sm">
                Delete this unused image permanently?
                <div className="mt-2 flex gap-2">
                  <Btn className="bg-red-700" onClick={() => void remove(r.id)}>
                    Confirm delete
                  </Btn>
                  <Btn className="bg-slate-500" onClick={() => setPendingDelete(null)}>
                    Cancel
                  </Btn>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
function Expertise({ notify }: { notify: (x: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]),
    [edit, setEdit] = useState<Row | null>(null);
  const load = () =>
    void supabase!
      .from("expertise_entries")
      .select("*")
      .order("display_order")
      .then(({ data, error }) => {
        if (error) notify(error.message);
        else setRows(data ?? []);
      });
  useEffect(() => {
    load();
  }, []);
  const save = async () => {
    if (!edit) return;
    const row = {
      ...edit,
      id: edit.id || crypto.randomUUID(),
      details: Array.isArray(edit.details)
        ? edit.details
        : String(edit.details ?? "")
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean),
      published_at:
        edit.status === "published" ? edit.published_at || new Date().toISOString() : null,
    };
    const { error } = await supabase!.from("expertise_entries").upsert(row);
    if (error) return notify(error.message);
    notify("Expertise entry saved.");
    setEdit(null);
    load();
  };
  return (
    <section>
      <div className="flex justify-between">
        <h2 className="text-2xl font-semibold">Expertise</h2>
        <Btn
          onClick={() =>
            setEdit({
              id: "",
              title: "",
              short_label: "",
              body: "",
              details: [],
              display_order: rows.length,
              status: "draft",
            })
          }
        >
          New entry
        </Btn>
      </div>
      {edit && (
        <div className="mt-5 grid gap-3 rounded-xl bg-white p-5 shadow md:grid-cols-2">
          <label>
            Title
            <Input
              value={edit.title}
              onChange={(e) => setEdit({ ...edit, title: e.target.value })}
            />
          </label>
          <label>
            Short label
            <Input
              value={edit.short_label}
              onChange={(e) => setEdit({ ...edit, short_label: e.target.value })}
            />
          </label>
          <label className="md:col-span-2">
            Description
            <Area value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
          </label>
          <label>
            Details, one per line
            <Area
              value={(edit.details ?? []).join("\n")}
              onChange={(e) => setEdit({ ...edit, details: e.target.value })}
            />
          </label>
          <label>
            Order
            <Input
              type="number"
              value={edit.display_order}
              onChange={(e) => setEdit({ ...edit, display_order: Number(e.target.value) })}
            />
          </label>
          <label>
            Status
            <select
              className="mt-1 w-full rounded border p-2"
              value={edit.status}
              onChange={(e) => setEdit({ ...edit, status: e.target.value })}
            >
              <option>draft</option>
              <option>published</option>
              <option>archived</option>
            </select>
          </label>
          <div className="flex gap-2">
            <Btn onClick={() => void save()}>Save</Btn>
            <Btn className="bg-slate-500" onClick={() => setEdit(null)}>
              Cancel
            </Btn>
          </div>
        </div>
      )}
      <div className="mt-5 space-y-2">
        {rows.map((row) => (
          <button
            key={row.id}
            className="block w-full rounded-xl bg-white p-4 text-left shadow"
            onClick={() => setEdit(row)}
          >
            <b>{row.title}</b> <small>{row.status}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
function Experience({ notify }: { notify: (x: string) => void }) {
  const [rows, setRows] = useState<Row[]>([]),
    [edit, setEdit] = useState<Row | null>(null);
  const load = () =>
    supabase!
      .from("experience_entries")
      .select("*")
      .order("display_order")
      .then(({ data }) => setRows(data ?? []));
  useEffect(() => {
    void load();
  }, []);
  const save = async () => {
    if (!edit) return;
    const { error } = await supabase!.from("experience_entries").upsert({
      ...edit,
      id: edit.id || crypto.randomUUID(),
      published_at:
        edit.status === "published" ? edit.published_at || new Date().toISOString() : null,
    });
    notify(error ? error.message : "Experience saved.");
    if (!error) {
      setEdit(null);
      void load();
    }
  };
  return (
    <section>
      <div className="flex justify-between">
        <h2 className="text-2xl font-semibold">Experience</h2>
        <Btn
          onClick={() =>
            setEdit({
              id: "",
              organization: "",
              role: "",
              context: "",
              summary: "",
              display_order: rows.length,
              status: "draft",
            })
          }
        >
          New entry
        </Btn>
      </div>
      {edit && (
        <div className="mt-5 space-y-3 rounded-xl bg-white p-5 shadow">
          {["organization", "role", "context"].map((k) => (
            <Input
              key={k}
              placeholder={k}
              value={edit[k]}
              onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
            />
          ))}
          <Area
            placeholder="Summary"
            value={edit.summary}
            onChange={(e) => setEdit({ ...edit, summary: e.target.value })}
          />
          <Input
            type="number"
            value={edit.display_order}
            onChange={(e) => setEdit({ ...edit, display_order: Number(e.target.value) })}
          />
          <select
            value={edit.status}
            onChange={(e) => setEdit({ ...edit, status: e.target.value })}
          >
            <option>draft</option>
            <option>published</option>
            <option>archived</option>
          </select>
          <Btn onClick={() => void save()}>Save</Btn>
        </div>
      )}
      <div className="mt-5 space-y-2">
        {rows.map((r) => (
          <button
            key={r.id}
            className="block w-full rounded-xl bg-white p-4 text-left shadow"
            onClick={() => setEdit(r)}
          >
            <b>{r.organization}</b> <small>{r.status}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
