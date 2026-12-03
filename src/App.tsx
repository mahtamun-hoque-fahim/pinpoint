import { useCallback, useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { Check, ChevronLeft, ChevronRight, CircleAlert, Flag, LoaderCircle, LocateFixed, Settings } from "lucide-react";
import { currentIndex, flatten, markDone, viewAt, type Roadmap } from "./roadmap";

async function openSettings() {
  const existing = await WebviewWindow.getByLabel("settings");
  if (existing) return existing.setFocus();
  new WebviewWindow("settings", {
    url: "index.html?view=settings",
    title: "pinpoint settings",
    width: 680,
    height: 680,
    minWidth: 480,
    minHeight: 420,
    decorations: false,
    transparent: true,
    shadow: false,
  });
}

export default function App() {
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // null follows the current step; a number is a step the user browsed to.
  const [viewIndex, setViewIndex] = useState<number | null>(null);

  const load = useCallback(() => {
    invoke<string>("load_roadmap")
      .then((raw) => {
        setRoadmap(JSON.parse(raw));
        setError(null);
      })
      .catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    load();
    const offs = [
      listen("roadmap-changed", () => {
        setViewIndex(null);
        load();
      }),
      listen("open-settings", openSettings),
    ];
    return () => offs.forEach((off) => void off.then((f) => f()));
  }, [load]);

  const total = roadmap ? flatten(roadmap).length : 0;
  const cur = roadmap ? currentIndex(roadmap) : -1;
  const index = viewIndex === null ? cur : Math.min(viewIndex, total - 1);

  async function done(stepId: string) {
    if (!roadmap || saving) return;
    setSaving(true);
    try {
      const next = markDone(roadmap, stepId, new Date());
      await invoke("save_roadmap", { json: JSON.stringify(next, null, 2) + "\n" });
      setRoadmap(next);
      setViewIndex(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  let body: ReactNode;
  if (error) body = <Message icon={<CircleAlert size={18} className="text-accent" />} text={error} />;
  else if (!roadmap) body = <Message icon={<LoaderCircle size={18} className="animate-spin text-muted" />} text="Loading" />;
  else if (index === -1 || total === 0) body = <Message icon={<Flag size={18} className="text-accent" />} text="Roadmap complete" />;

  const view = !body && roadmap ? viewAt(roadmap, index) : null;
  const isDone = view?.step.status === "done";

  return (
    <main
      data-tauri-drag-region
      className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4 font-sans text-ink [@media(max-height:150px)]:p-3"
    >
      <header data-tauri-drag-region className="flex items-center gap-1 text-[11px] tracking-wide text-muted">
        <span className="pointer-events-none min-w-0 flex-1 truncate uppercase">{view?.phase.title ?? "pinpoint"}</span>
        {view && (
          <span className="pointer-events-none mr-1 tabular-nums">
            {view.phaseDone}/{view.phaseTotal}
          </span>
        )}
        {view && index !== cur && cur !== -1 && (
          <IconButton label="Back to current step" onClick={() => setViewIndex(null)}>
            <LocateFixed size={14} />
          </IconButton>
        )}
        {roadmap && total > 0 && (
          <>
            <IconButton label="Previous step" disabled={index <= 0} onClick={() => setViewIndex(Math.max(0, (index === -1 ? total : index) - 1))}>
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton label="Next step" disabled={index === -1 || index >= total - 1} onClick={() => setViewIndex(index + 1)}>
              <ChevronRight size={16} />
            </IconButton>
          </>
        )}
        <IconButton label="Settings" onClick={openSettings}>
          <Settings size={14} />
        </IconButton>
      </header>

      {body ??
        (view && (
          <>
            <div className="pointer-events-none mt-1.5 h-[3px] overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-500"
                style={{ width: `${(view.phaseDone / view.phaseTotal) * 100}%` }}
              />
            </div>

            <div data-tauri-drag-region className="mt-3 flex flex-1 items-start justify-between gap-3">
              <div className="pointer-events-none min-w-0">
                <p className="text-[11px] font-medium text-accent">{view.step.course}</p>
                <h1 className={`mt-0.5 line-clamp-2 text-xl leading-tight font-semibold [@media(max-width:300px)]:text-lg [@media(max-height:150px)]:line-clamp-1 ${isDone ? "text-muted line-through" : ""}`}>
                  {view.step.title}
                </h1>
              </div>
              <button
                onClick={() => done(view.step.id)}
                disabled={saving || isDone}
                aria-label={isDone ? "Step already done" : "Mark step done"}
                title={isDone ? "Done" : "Mark done"}
                className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition active:scale-95 disabled:cursor-default ${
                  isDone ? "border border-accent text-accent" : "bg-accent text-on-accent hover:brightness-110 disabled:opacity-50"
                }`}
              >
                {saving ? <LoaderCircle size={18} className="animate-spin" /> : <Check size={18} strokeWidth={2.5} />}
              </button>
            </div>

            <ul className="pointer-events-none space-y-0.5 text-[13px] [@media(max-height:185px)]:hidden">
              {view.upcoming.map((s, i) => (
                <li key={s.id} className={`truncate ${i === 0 ? "text-muted" : "text-muted/50"}`}>
                  {s.title}
                </li>
              ))}
            </ul>
          </>
        ))}
    </main>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-6 cursor-pointer place-items-center rounded-md text-muted transition hover:bg-line hover:text-ink disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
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
