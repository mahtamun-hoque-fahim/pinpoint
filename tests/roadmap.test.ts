import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { currentIndex, getCurrent, markDone, viewAt, type Roadmap } from "../src/roadmap.ts";

const step = (id: string, status: "todo" | "done") => ({ id, title: id, course: "C", status, doneAt: null });
const fixture = (): Roadmap => ({
  phases: [
    { id: "p1", title: "P1", steps: [step("a", "done"), step("b", "todo")] },
    { id: "p2", title: "P2", steps: [step("c", "todo"), step("d", "todo")] },
  ],
});

test("getCurrent picks first todo, counts phase, looks ahead across phases", () => {
  const c = getCurrent(fixture())!;
  assert.equal(c.step.id, "b");
  assert.equal(c.phase.id, "p1");
  assert.equal(c.phaseDone, 1);
  assert.equal(c.phaseTotal, 2);
  assert.deepEqual(c.upcoming.map((s) => s.id), ["c", "d"]);
});

test("getCurrent returns null when all done", () => {
  let r = fixture();
  for (const id of ["b", "c", "d"]) r = markDone(r, id, new Date());
  assert.equal(getCurrent(r), null);
});

test("markDone sets status and doneAt without mutating input", () => {
  const r = fixture();
  const now = new Date("2026-12-02T10:00:00Z");
  const next = markDone(r, "b", now);
  assert.equal(r.phases[0].steps[1].status, "todo");
  assert.deepEqual(next.phases[0].steps[1], { ...step("b", "done"), doneAt: now.toISOString() });
  assert.equal(getCurrent(next)!.step.id, "c");
});

test("viewAt browses any step, including done ones", () => {
  const r = fixture();
  assert.equal(currentIndex(r), 1);
  const prev = viewAt(r, 0);
  assert.equal(prev.step.id, "a");
  assert.deepEqual(prev.upcoming.map((s) => s.id), ["b", "c"]);
  assert.equal(viewAt(r, 3).upcoming.length, 0);
});

test("markDone throws on unknown id", () => {
  assert.throws(() => markDone(fixture(), "nope", new Date()));
});

test("real roadmap.json is well-formed", () => {
  const r: Roadmap = JSON.parse(readFileSync(new URL("../roadmap.json", import.meta.url), "utf8"));
  const steps = r.phases.flatMap((p) => p.steps);
  assert.ok(steps.length > 0);
  assert.ok(steps.every((s) => s.status === "todo" || s.status === "done"));
  assert.equal(new Set(steps.map((s) => s.id)).size, steps.length, "step ids are unique");
});
