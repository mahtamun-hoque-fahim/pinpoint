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

/**
 * The first "todo" step walking phases and steps in file order, plus its phase,
 * that phase's progress and the next 2 todo steps.
 * Returns null when every step is done.
 */
export function getCurrent(roadmap: Roadmap): Current | null {
  const todo = roadmap.phases.flatMap((phase) =>
    phase.steps.filter((s) => s.status === "todo").map((step) => ({ phase, step })),
  );
  if (todo.length === 0) return null;
  const { phase, step } = todo[0];
  return {
    phase,
    step,
    phaseDone: phase.steps.filter((s) => s.status === "done").length,
    phaseTotal: phase.steps.length,
    upcoming: todo.slice(1, 3).map((t) => t.step),
  };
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
