import { useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Check, CircleAlert, Flag, LoaderCircle } from "lucide-react";
import { getCurrent, markDone, type Current, type Roadmap } from "./roadmap";

export default function App() {
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    invoke<string>("load_roadmap")
      .then((raw) => setRoadmap(JSON.parse(raw)))
      .catch((e) => setError(String(e)));
  }, []);

  let current: Current | null = null;
  let viewError = error;
  if (roadmap && !viewError) {
    try {
      current = getCurrent(roadmap);
    } catch (e) {
      viewError = String(e);
    }
  }

  async function done() {
    if (!roadmap || !current || saving) return;
    setSaving(true);
    try {
      const next = markDone(roadmap, current.step.id, new Date());
      await invoke("save_roadmap", { json: JSON.stringify(next, null, 2) + "\n" });
      setRoadmap(next);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main
      data-tauri-drag-region
      className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4 font-sans text-ink"
    >
      {viewError ? (
        <Message icon={<CircleAlert size={18} className="text-accent" />} text={viewError} />
      ) : !roadmap ? (
        <Message icon={<LoaderCircle size={18} className="animate-spin text-muted" />} text="Loading" />
      ) : !current ? (
        <Message icon={<Flag size={18} className="text-accent" />} text="Roadmap complete" />
      ) : (
        <Widget current={current} saving={saving} onDone={done} />
      )}
    </main>
  );
}

function Widget({ current, saving, onDone }: { current: Current; saving: boolean; onDone: () => void }) {
  const { phase, step, phaseDone, phaseTotal, upcoming } = current;
  return (
    <>
      <header data-tauri-drag-region className="pointer-events-none flex items-baseline justify-between text-[11px] tracking-wide text-muted">
        <span className="truncate uppercase">{phase.title}</span>
        <span className="tabular-nums">
          {phaseDone}/{phaseTotal}
        </span>
      </header>
      <div className="pointer-events-none mt-1.5 h-[3px] overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${(phaseDone / phaseTotal) * 100}%` }}
        />
      </div>

      <div data-tauri-drag-region className="mt-3 flex flex-1 items-start justify-between gap-3">
        <div className="pointer-events-none min-w-0">
          <p className="text-[11px] font-medium text-accent">{step.course}</p>
          <h1 className="mt-0.5 line-clamp-2 text-xl leading-tight font-semibold">{step.title}</h1>
        </div>
        <button
          onClick={onDone}
          disabled={saving}
          aria-label="Mark step done"
          title="Done"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-accent text-on-accent transition hover:brightness-110 active:scale-95 disabled:opacity-50"
        >
          {saving ? <LoaderCircle size={18} className="animate-spin" /> : <Check size={18} strokeWidth={2.5} />}
        </button>
      </div>

      <ul className="pointer-events-none space-y-0.5 text-[13px]">
        {upcoming.map((s, i) => (
          <li key={s.id} className={`truncate ${i === 0 ? "text-muted" : "text-muted/50"}`}>
            {s.title}
          </li>
        ))}
      </ul>
    </>
  );
}

function Message({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div data-tauri-drag-region className="flex flex-1 items-center gap-2 text-sm text-muted">
      {icon}
      <span className="pointer-events-none line-clamp-4">{text}</span>
    </div>
  );
}
