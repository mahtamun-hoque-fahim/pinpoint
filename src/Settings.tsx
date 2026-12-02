import { useCallback, useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Check, LoaderCircle, Minus, Monitor, Pipette, Moon, Plus, Sun, Trash2, X } from "lucide-react";
import { loadPrefs, savePrefs, systemAccent, type Prefs, type ThemePref } from "./appearance";

const PRESETS = ["#5fd39a", "#2dd4bf", "#60a5fa", "#a78bfa", "#f472b6", "#fb923c", "#facc15"];
import { flatten, type Phase, type Roadmap, type Step } from "./roadmap";

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

// Bare text that only shows a field on hover/focus, so the list reads as content, not a form.
const bare =
  "min-w-0 rounded-md bg-transparent px-2 py-1 outline-none transition-colors hover:bg-field focus:bg-field placeholder:text-muted/60";

export default function Settings() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const updatePrefs = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    savePrefs(next);
  };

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
  const current = all.find((e) => e.step.status === "todo");
  const currentPhaseDone = current?.phase.steps.filter((s) => s.status === "done").length ?? 0;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-panel font-sans text-ink">
      <TitleBar theme={prefs.theme} onTheme={(theme) => updatePrefs({ theme })} />

      <div className="settings-scroll flex-1 overflow-y-auto select-text">
        <div className="space-y-4 p-4">
          {roadmap && (
            <div className="grid grid-cols-3 gap-4">
              <Tile label="Done" value={`${doneCount}`} sub={`of ${all.length} steps`} />
              <Tile
                label="Current phase"
                value={current?.phase.title ?? "Complete"}
                sub={current ? `${currentPhaseDone} of ${current.phase.steps.length} steps` : "Every phase finished"}
              />
              <Tile label="Up next" value={current?.step.title ?? "Nothing left"} sub={current?.step.course ?? ""} />
            </div>
          )}

          <Panel title="Appearance">
            <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
              <span className="text-sm">Accent colour</span>
              <AccentPicker value={prefs.accent} onChange={(accent) => updatePrefs({ accent })} />
            </div>
            <div className="flex items-center justify-between gap-4 pt-3">
              <span className="text-sm">Widget opacity</span>
              <span className="flex items-center gap-3">
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={prefs.opacity}
                  onChange={(e) => updatePrefs({ opacity: Number(e.target.value) })}
                  aria-label="Widget opacity"
                  className="w-44 cursor-pointer accent-[var(--color-accent)]"
                />
                <span className="w-10 text-right text-sm text-muted tabular-nums">{Math.round(prefs.opacity * 100)}%</span>
              </span>
            </div>
          </Panel>

          {!roadmap ? (
            <LoaderCircle size={18} className="animate-spin text-muted" />
          ) : (
            <>
              {roadmap.phases.map((phase) => (
                <PhaseBlock key={phase.id} phase={phase} currentId={current?.step.id} edit={edit} />
              ))}
              <button
                onClick={() => edit((ps) => [...ps, { id: newId("phase"), title: "Custom", steps: [] }])}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line py-3 text-sm text-muted transition-colors hover:border-muted/50 hover:text-ink"
              >
                <Plus size={16} /> New phase
              </button>
            </>
          )}
        </div>
      </div>

      {(dirty || status) && (
        <footer className="flex items-center justify-between gap-4 border-t border-line px-4 py-3">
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

function TitleBar({ theme, onTheme }: { theme: ThemePref; onTheme: (t: ThemePref) => void }) {
  const win = getCurrentWindow();
  const themes: { value: ThemePref; label: string; icon: ReactNode }[] = [
    { value: "system", label: "System theme", icon: <Monitor size={14} /> },
    { value: "light", label: "Light theme", icon: <Sun size={14} /> },
    { value: "dark", label: "Dark theme", icon: <Moon size={14} /> },
  ];
  return (
    <div data-tauri-drag-region className="flex h-14 shrink-0 items-center gap-3 border-b border-line pr-2 pl-4">
      <span className="pointer-events-none flex-1 text-[15px] font-semibold">pinpoint</span>

      <div role="radiogroup" aria-label="Theme" className="flex rounded-lg bg-field p-0.5">
        {themes.map((t) => (
          <button
            key={t.value}
            role="radio"
            aria-checked={theme === t.value}
            aria-label={t.label}
            title={t.label}
            onClick={() => onTheme(t.value)}
            className={`grid size-7 cursor-pointer place-items-center rounded-md transition-colors ${
              theme === t.value ? "bg-ink/10 text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {t.icon}
          </button>
        ))}
      </div>

      <div className="ml-2 flex">
        <WindowButton label="Minimize" onClick={() => win.minimize()}>
          <Minus size={16} />
        </WindowButton>
        <WindowButton label="Close" onClick={() => win.close()}>
          <X size={16} />
        </WindowButton>
      </div>
    </div>
  );
}

function AccentPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isCustom = value !== "system" && !PRESETS.includes(value);
  const ring = (on: boolean) => (on ? "ring-2 ring-ink/70 ring-offset-2 ring-offset-panel" : "hover:scale-110");
  return (
    <div role="radiogroup" aria-label="Accent colour" className="flex items-center gap-2.5">
      <button
        role="radio"
        aria-checked={value === "system"}
        onClick={() => onChange("system")}
        title="Follow system accent"
        className={`flex cursor-pointer items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 text-xs transition ${
          value === "system" ? "bg-ink/10 text-ink" : "text-muted hover:text-ink"
        }`}
      >
        <span className="size-4 rounded-full" style={{ background: systemAccent() }} />
        System
      </button>
      {PRESETS.map((c) => (
        <button
          key={c}
          role="radio"
          aria-checked={value === c}
          aria-label={`Accent ${c}`}
          title={c}
          onClick={() => onChange(c)}
          className={`size-5 cursor-pointer rounded-full transition ${ring(value === c)}`}
          style={{ background: c }}
        />
      ))}
      <label
        title="Custom colour"
        className={`relative grid size-5 cursor-pointer place-items-center rounded-full border border-dashed border-muted/60 text-muted transition hover:text-ink ${ring(isCustom)}`}
        style={isCustom ? { background: value, borderStyle: "solid", borderColor: value } : undefined}
      >
        {!isCustom && <Pipette size={11} />}
        <input
          type="color"
          value={value === "system" ? systemAccent() : value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Custom accent colour"
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

function WindowButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-field hover:text-ink"
    >
      {children}
    </button>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-field p-4">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 truncate text-2xl font-semibold tracking-tight" title={value}>
        {value}
      </p>
      <p className="mt-1 truncate text-xs text-muted">{sub}</p>
    </div>
  );
}

function Panel({ title, right, children }: { title: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="group/phase rounded-xl border border-line p-4">
      <div className="mb-3 flex items-center gap-2">
        <div className="min-w-0 flex-1 text-sm font-semibold">{title}</div>
        {right}
      </div>
      {children}
    </section>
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
    <Panel
      title={
        <input
          value={phase.title}
          onChange={(e) => editPhase((p) => ({ ...p, title: e.target.value }))}
          aria-label="Phase title"
          placeholder="Phase title"
          className={`${bare} -ml-2 w-full font-semibold`}
        />
      }
      right={
        <>
          <span className="text-xs text-muted tabular-nums">
            {done}/{phase.steps.length}
          </span>
          <HoverButton
            label={`Delete phase ${phase.title}`}
            group="phase"
            onClick={() => confirm(`Delete "${phase.title}" and its ${phase.steps.length} steps?`) && edit((ps) => ps.filter((p) => p.id !== phase.id))}
          />
        </>
      }
    >
      <Progress value={done} max={phase.steps.length} className="-mt-1 mb-3" />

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
    </Panel>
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
