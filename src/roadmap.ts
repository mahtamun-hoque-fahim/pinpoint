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
  void roadmap;
  throw new Error("TODO: implement getCurrent in src/roadmap.ts");
}

/**
 * A new Roadmap where the step with `stepId` has status "done" and
 * doneAt = now.toISOString(). Must not mutate `roadmap`.
 * Throws if no step has that id.
 */
export function markDone(roadmap: Roadmap, stepId: string, now: Date): Roadmap {
  void roadmap;
  void stepId;
  void now;
  throw new Error("TODO: implement markDone in src/roadmap.ts");
}
