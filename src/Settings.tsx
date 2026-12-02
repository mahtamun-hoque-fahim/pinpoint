import { useCallback, useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { LoaderCircle, Monitor, Moon, Plus, Save, Sun, Trash2 } from "lucide-react";
import { loadPrefs, savePrefs, type Prefs, type ThemePref } from "./appearance";
import type { Phase, Roadmap, Step } from "./roadmap";

const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export default function Settings() {
  return (
    <div className="h-full overflow-y-auto bg-panel font-sans text-ink select-text">
      <div className="mx-auto max-w-2xl space-y-8 p-6">
        <AppearanceSection />
        <RoadmapSection />
      </div>
    </div>
  );
}

function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-xs font-medium tracking-wide text-muted uppercase">{children}</h2>
      {right}
    </div>
  );
}

function AppearanceSection() {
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
    <section>
      <SectionTitle>Appearance</SectionTitle>
      <div className="space-y-4 rounded-xl border border-line p-4">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm">Theme</span>
          <div role="radiogroup" aria-label="Theme" className="flex rounded-lg bg-field p-0.5">
            {themes.map((t) => (
              <button
                key={t.value}
                role="radio"
                aria-checked={prefs.theme === t.value}
                onClick={() => update({ theme: t.value })}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs transition ${
                  prefs.theme === t.value ? "bg-accent text-on-accent" : "text-muted hover:text-ink"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center justify-between gap-4">
          <span className="text-sm">Background opacity</span>
          <span className="flex items-center gap-3">
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={prefs.opacity}
              onChange={(e) => update({ opacity: Number(e.target.value) })}
              className="w-40 accent-[var(--color-accent)]"
            />
            <span className="w-9 text-right text-xs text-muted tabular-nums">{Math.round(prefs.opacity * 100)}%</span>
          </span>
        </label>
      </div>
    </section>
  );
}

function RoadmapSection() {
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    invoke<string>("load_roadmap")
      .then((raw) => {
        setRoadmap(JSON.parse(raw));
        setDirty(false);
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
  const editPhase = (pid: string, fn: (p: Phase) => Phase) => edit((ps) => ps.map((p) => (p.id === pid ? fn(p) : p)));
  const editStep = (pid: string, sid: string, patch: Partial<Step>) =>
    editPhase(pid, (p) => ({ ...p, steps: p.steps.map((s) => (s.id === sid ? { ...s, ...patch } : s)) }));

  async function save() {
    if (!roadmap) return;
    const blank = roadmap.phases.some((p) => !p.title.trim() || p.steps.some((s) => !s.title.trim()));
    if (blank) return setStatus("Every phase and step needs a title.");
    setSaving(true);
    try {
      await invoke("save_roadmap", { json: JSON.stringify(roadmap, null, 2) + "\n" });
      setDirty(false);
      setStatus("Saved");
    } catch (e) {
      setStatus(String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <SectionTitle
        right={
          <div className="flex items-center gap-3">
            {status && <span className="text-xs text-muted">{status}</span>}
            <button
              onClick={save}
              disabled={!dirty || saving}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-on-accent transition hover:brightness-110 disabled:cursor-default disabled:opacity-40"
            >
              {saving ? <LoaderCircle size={14} className="animate-spin" /> : <Save size={14} />}
              Save
            </button>
          </div>
        }
      >
        Roadmap
      </SectionTitle>

      {!roadmap ? (
        <LoaderCircle size={18} className="animate-spin text-muted" />
      ) : (
        <div className="space-y-4">
          {roadmap.phases.map((phase) => (
            <div key={phase.id} className="rounded-xl border border-line p-3">
              <div className="mb-2 flex items-center gap-2">
                <input
                  value={phase.title}
                  onChange={(e) => editPhase(phase.id, (p) => ({ ...p, title: e.target.value }))}
                  aria-label="Phase title"
                  placeholder="Phase title"
                  className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 text-sm font-semibold outline-none focus:bg-field"
                />
                <IconButton label="Delete phase" onClick={() => confirm(`Delete phase "${phase.title}" and its steps?`) && edit((ps) => ps.filter((p) => p.id !== phase.id))}>
                  <Trash2 size={14} />
                </IconButton>
              </div>

              <ul className="space-y-1">
                {phase.steps.map((step) => (
                  <li key={step.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={step.status === "done"}
                      onChange={(e) =>
                        editStep(phase.id, step.id, e.target.checked ? { status: "done", doneAt: new Date().toISOString() } : { status: "todo", doneAt: null })
                      }
                      aria-label={`Mark "${step.title}" done`}
                      className="size-4 shrink-0 accent-[var(--color-accent)]"
                    />
                    <input
                      value={step.title}
                      onChange={(e) => editStep(phase.id, step.id, { title: e.target.value })}
                      aria-label="Step title"
                      placeholder="Step title"
                      className="min-w-0 flex-[2] rounded-md bg-field px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-accent"
                    />
                    <input
                      value={step.course}
                      onChange={(e) => editStep(phase.id, step.id, { course: e.target.value })}
                      aria-label="Course"
                      placeholder="Course"
                      className="min-w-0 flex-1 rounded-md bg-field px-2 py-1 text-xs text-muted outline-none focus:ring-1 focus:ring-accent"
                    />
                    <IconButton label="Delete step" onClick={() => editPhase(phase.id, (p) => ({ ...p, steps: p.steps.filter((s) => s.id !== step.id) }))}>
                      <Trash2 size={14} />
                    </IconButton>
                  </li>
                ))}
              </ul>

              <button
                onClick={() =>
                  editPhase(phase.id, (p) => ({
                    ...p,
                    steps: [...p.steps, { id: newId(p.id), title: "", course: p.steps[p.steps.length - 1]?.course ?? p.title, status: "todo", doneAt: null }],
                  }))
                }
                className="mt-2 flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted transition hover:bg-field hover:text-ink"
              >
                <Plus size={14} /> Add step
              </button>
            </div>
          ))}

          <button
            onClick={() => edit((ps) => [...ps, { id: newId("phase"), title: "Custom", steps: [] }])}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-2 text-xs text-muted transition hover:text-ink"
          >
            <Plus size={14} /> Add phase
          </button>
        </div>
      )}
    </section>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted transition hover:bg-field hover:text-ink"
    >
      {children}
    </button>
  );
}
