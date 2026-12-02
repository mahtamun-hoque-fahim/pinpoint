export type Status = "todo" | "done";

export interface Step {
  id: string;
  title: string;
  course: string;
  status: Status;
  doneAt: string | null;
}

export interface Phase {
  id: string;
  title: string;
  steps: Step[];
}

export interface Roadmap {
  phases: Phase[];
}

export interface Current {
  phase: Phase;
  step: Step;
  /** Steps in `phase` with status "done". */
  phaseDone: number;
  /** All steps in `phase`. */
  phaseTotal: number;
  /** Up to 2 todo steps after `step`, in order; may continue into later phases. */
  upcoming: Step[];
}

/** Every step in file order with its phase. */
export function flatten(roadmap: Roadmap): { phase: Phase; step: Step }[] {
  return roadmap.phases.flatMap((phase) => phase.steps.map((step) => ({ phase, step })));
}

/** Index into flatten() of the first "todo" step, or -1 when every step is done. */
export function currentIndex(roadmap: Roadmap): number {
  return flatten(roadmap).findIndex((e) => e.step.status === "todo");
}

/** The step at flatten() index `i`, its phase progress and the next 2 todo steps after it. */
export function viewAt(roadmap: Roadmap, i: number): Current {
  const all = flatten(roadmap);
  const { phase, step } = all[i];
  return {
    phase,
    step,
    phaseDone: phase.steps.filter((s) => s.status === "done").length,
    phaseTotal: phase.steps.length,
    upcoming: all.slice(i + 1).filter((e) => e.step.status === "todo").slice(0, 2).map((e) => e.step),
  };
}

/** The first "todo" step with its progress, or null when every step is done. */
export function getCurrent(roadmap: Roadmap): Current | null {
  const i = currentIndex(roadmap);
  return i === -1 ? null : viewAt(roadmap, i);
}

/**
 * A new Roadmap where the step with `stepId` has status "done" and
 * doneAt = now.toISOString(). Must not mutate `roadmap`.
 * Throws if no step has that id.
 */
export function markDone(roadmap: Roadmap, stepId: string, now: Date): Roadmap {
  let found = false;
  const phases = roadmap.phases.map((phase) => ({
    ...phase,
    steps: phase.steps.map((s) => {
      if (s.id !== stepId) return s;
      found = true;
      return { ...s, status: "done" as const, doneAt: now.toISOString() };
    }),
  }));
  if (!found) throw new Error(`No step with id "${stepId}"`);
  return { ...roadmap, phases };
}
