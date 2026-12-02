import { useCallback, useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Check, LoaderCircle, Monitor, Moon, Plus, Sun, Trash2 } from "lucide-react";
import { loadPrefs, savePrefs, type Prefs, type ThemePref } from "./appearance";
import { flatten, type Phase, type Roadmap, type Step } from "./roadmap";

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

// Bare text that only shows a field on hover/focus, so the list reads as content, not a form.
const bare =
  "min-w-0 rounded-md bg-transparent px-2 py-1 outline-none transition-colors hover:bg-field focus:bg-field placeholder:text-muted/60";

export default function Settings() {
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    invoke<string>("load_roadmap")
      .then((raw) => {
        setRoadmap(JSON.parse(raw));
        setDirty(false);
        setStatus(null);
      })
      .catch((e) => setStatus(String(e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Pick up "Done" clicks from the widget, unless that would discard unsaved edits here.
  useEffect(() => {
    const off = listen("roadmap-changed", () => !dirty && load());
    return () => void off.then((f) => f());
  }, [dirty, load]);

  const edit = (fn: (phases: Phase[]) => Phase[]) => {
    setRoadmap((r) => (r ? { ...r, phases: fn(r.phases) } : r));
    setDirty(true);
    setStatus(null);
  };

  async function save() {
    if (!roadmap) return;
    if (roadmap.phases.some((p) => !p.title.trim() || p.steps.some((s) => !s.title.trim())))
      return setStatus("Give every phase and step a title before saving.");
    setSaving(true);
    try {
      await invoke("save_roadmap", { json: JSON.stringify(roadmap, null, 2) + "\n" });
      setDirty(false);
      setStatus(null);
    } catch (e) {
      setStatus(String(e));
    } finally {
      setSaving(false);
    }
  }

  const all = roadmap ? flatten(roadmap) : [];
  const doneCount = all.filter((e) => e.step.status === "done").length;
  const currentId = all.find((e) => e.step.status === "todo")?.step.id;

  return (
    <div className="flex h-full flex-col bg-panel font-sans text-ink select-text">
      <div className="settings-scroll flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-7 pt-7 pb-10">
          <header>
            <div className="flex items-baseline justify-between gap-4">
              <h1 className="text-2xl font-semibold tracking-tight">pinpoint</h1>
              {roadmap && (
                <span className="text-sm text-muted tabular-nums">
                  {doneCount} of {all.length} steps done
                </span>
              )}
            </div>
            <Progress value={doneCount} max={all.length} className="mt-3" />
          </header>

          <Appearance />

          <section className="mt-10">
            <h2 className="mb-4 text-lg font-semibold tracking-tight">Roadmap</h2>
            {!roadmap ? (
              <LoaderCircle size={18} className="animate-spin text-muted" />
            ) : (
              <div className="space-y-9">
                {roadmap.phases.map((phase) => (
                  <PhaseBlock key={phase.id} phase={phase} currentId={currentId} edit={edit} />
                ))}
                <button
                  onClick={() => edit((ps) => [...ps, { id: newId("phase"), title: "Custom", steps: [] }])}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted transition-colors hover:bg-field hover:text-ink"
                >
                  <Plus size={16} /> New phase
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {(dirty || status) && (
        <footer className="flex items-center justify-between gap-4 border-t border-line bg-panel px-7 py-3">
          <span className="min-w-0 truncate text-sm text-muted">{status ?? "Unsaved changes"}</span>
          {dirty && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={load}
                disabled={saving}
                className="cursor-pointer rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-field hover:text-ink"
              >
                Discard
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-1.5 text-sm font-medium text-on-accent transition hover:brightness-110 disabled:opacity-50"
              >
                {saving && <LoaderCircle size={14} className="animate-spin" />}
                Save changes
              </button>
            </div>
          )}
        </footer>
      )}
    </div>
  );
}

function Progress({ value, max, className = "" }: { value: number; max: number; className?: string }) {
  return (
    <div className={`h-[3px] overflow-hidden rounded-full bg-line ${className}`}>
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
        style={{ width: `${max ? (value / max) * 100 : 0}%` }}
      />
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 border-b border-line py-2 last:border-b-0">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  );
}

function Appearance() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const update = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    savePrefs(next);
  };
  const themes: { value: ThemePref; label: string; icon: ReactNode }[] = [
    { value: "system", label: "System", icon: <Monitor size={14} /> },
    { value: "dark", label: "Dark", icon: <Moon size={14} /> },
    { value: "light", label: "Light", icon: <Sun size={14} /> },
  ];

  return (
    <section className="mt-10">
      <h2 className="mb-1 text-lg font-semibold tracking-tight">Appearance</h2>
      <Row label="Theme">
        <div role="radiogroup" aria-label="Theme" className="flex rounded-lg bg-field p-0.5">
          {themes.map((t) => (
            <button
              key={t.value}
              role="radio"
              aria-checked={prefs.theme === t.value}
              onClick={() => update({ theme: t.value })}
              className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs transition-colors ${
                prefs.theme === t.value ? "bg-accent text-on-accent" : "text-muted hover:text-ink"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </Row>
      <Row label="Widget opacity">
        <span className="flex items-center gap-3">
          <input
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={prefs.opacity}
            onChange={(e) => update({ opacity: Number(e.target.value) })}
            aria-label="Widget opacity"
            className="w-40 cursor-pointer accent-[var(--color-accent)]"
          />
          <span className="w-10 text-right text-sm text-muted tabular-nums">{Math.round(prefs.opacity * 100)}%</span>
        </span>
      </Row>
    </section>
  );
}

function PhaseBlock({
  phase,
  currentId,
  edit,
}: {
  phase: Phase;
  currentId: string | undefined;
  edit: (fn: (phases: Phase[]) => Phase[]) => void;
}) {
  const editPhase = (fn: (p: Phase) => Phase) => edit((ps) => ps.map((p) => (p.id === phase.id ? fn(p) : p)));
  const editStep = (sid: string, patch: Partial<Step>) =>
    editPhase((p) => ({ ...p, steps: p.steps.map((s) => (s.id === sid ? { ...s, ...patch } : s)) }));
  const done = phase.steps.filter((s) => s.status === "done").length;

  return (
    <div className="group/phase">
      <div className="flex items-center gap-2">
        <input
          value={phase.title}
          onChange={(e) => editPhase((p) => ({ ...p, title: e.target.value }))}
          aria-label="Phase title"
          placeholder="Phase title"
          className={`${bare} -ml-2 flex-1 text-[15px] font-semibold`}
        />
        <span className="text-xs text-muted tabular-nums">
          {done}/{phase.steps.length}
        </span>
        <HoverButton
          label={`Delete phase ${phase.title}`}
          group="phase"
          onClick={() => confirm(`Delete "${phase.title}" and its ${phase.steps.length} steps?`) && edit((ps) => ps.filter((p) => p.id !== phase.id))}
        />
      </div>
      <Progress value={done} max={phase.steps.length} className="mt-1.5 mb-3" />

      {/* The rail: one continuous line the step markers sit on, echoing a roadmap. */}
      <ol className="relative before:absolute before:top-3 before:bottom-3 before:left-[9px] before:w-px before:bg-line">
        {phase.steps.map((step) => {
          const isDone = step.status === "done";
          const isCurrent = step.id === currentId;
          return (
            <li key={step.id} className="group/step relative flex items-center gap-2 py-0.5">
              <button
                onClick={() => editStep(step.id, isDone ? { status: "todo", doneAt: null } : { status: "done", doneAt: new Date().toISOString() })}
                role="checkbox"
                aria-checked={isDone}
                aria-label={`${step.title || "Untitled step"}: ${isDone ? "done" : "to do"}`}
                className={`relative z-10 grid size-[19px] shrink-0 cursor-pointer place-items-center rounded-full border transition-colors ${
                  isDone
                    ? "border-accent bg-accent text-on-accent"
                    : isCurrent
                      ? "border-accent bg-panel ring-4 ring-accent/20"
                      : "border-muted/50 bg-panel hover:border-accent"
                }`}
              >
                {isDone && <Check size={11} strokeWidth={3} />}
              </button>
              <input
                value={step.title}
                onChange={(e) => editStep(step.id, { title: e.target.value })}
                aria-label="Step title"
                placeholder="What's the step?"
                className={`${bare} flex-1 text-sm ${isDone ? "text-muted line-through decoration-muted/50" : isCurrent ? "font-medium" : ""}`}
              />
              <input
                value={step.course}
                onChange={(e) => editStep(step.id, { course: e.target.value })}
                aria-label="Course"
                placeholder="Course"
                className={`${bare} w-36 text-right text-xs text-muted`}
              />
              <HoverButton
                label={`Delete step ${step.title}`}
                group="step"
                onClick={() => editPhase((p) => ({ ...p, steps: p.steps.filter((s) => s.id !== step.id) }))}
              />
            </li>
          );
        })}
        <li className="relative flex items-center gap-2 py-0.5">
          <button
            onClick={() =>
              editPhase((p) => ({
                ...p,
                steps: [...p.steps, { id: newId(p.id), title: "", course: p.steps[p.steps.length - 1]?.course ?? p.title, status: "todo", doneAt: null }],
              }))
            }
            className="flex cursor-pointer items-center gap-2 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink"
          >
            <span className="relative z-10 grid size-[19px] place-items-center rounded-full border border-dashed border-muted/60 bg-panel">
              <Plus size={11} strokeWidth={2.5} />
            </span>
            <span className="py-1">Add step</span>
          </button>
        </li>
      </ol>
    </div>
  );
}

function HoverButton({ label, group, onClick }: { label: string; group: "phase" | "step"; onClick: () => void }) {
  const reveal = group === "phase" ? "group-hover/phase:opacity-100" : "group-hover/step:opacity-100";
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title="Delete"
      className={`grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted opacity-0 transition hover:bg-field hover:text-ink focus-visible:opacity-100 ${reveal}`}
    >
      <Trash2 size={14} />
    </button>
  );
}
