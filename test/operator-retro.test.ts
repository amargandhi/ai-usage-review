import { expect, test } from "bun:test";
import { analyzeOperatorRetroDeterministic } from "../src/coach/operator-retro";
import { normalizeEvents } from "../src/normalize/evidence";
import type { RawEvent } from "../src/types";
import { validateOperatorRetro } from "../src/validate/validate";

function events(raw: RawEvent[]) {
  return normalizeEvents(raw, "/tmp/operator-retro-project");
}

function user(text: string, index: number): RawEvent {
  return {
    source_kind: "manual",
    source_confidence: "A",
    session_id: "quality",
    timestamp: `2026-05-0${index}T00:00:00Z`,
    role: "user",
    text,
    project_match: true,
    raw_pointer: `fixture:${index}`
  };
}

function gstack(skill: string, index: number): RawEvent {
  return {
    source_kind: "gstack",
    source_confidence: "B",
    session_id: "timeline",
    timestamp: `2026-05-0${index}T00:30:00Z`,
    role: "metadata",
    text: `timeline: ${skill} completed`,
    tool_name: skill,
    project_match: true,
    raw_pointer: `timeline.jsonl:${index}`
  };
}

test("great operator session gets a best-run finding without invented criticism", () => {
  const normalized = events([
    user("Before editing, plan the approach. Implement this narrow change. Done when bun test passes. Touch only src/operator-retro.", 1)
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  expect(analysis.best_runs.length).toBeGreaterThan(0);
  expect(analysis.operator_findings).toHaveLength(0);
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("endless fix loop recommends investigation and a proposed learning", () => {
  const normalized = events([
    user("The same error is still failing. Fix again.", 1),
    user("It still does not work, try again and patch it.", 2)
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  expect(analysis.operator_findings.some((item) => item.title.includes("fix-loop"))).toBe(true);
  expect(analysis.proposed_actions.some((item) => item.command_hint === "/investigate")).toBe(true);
  expect(analysis.proposed_actions.some((item) => item.type === "learning_candidate")).toBe(true);
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("skipped UI QA claim is only strong with high timeline coverage", () => {
  const normalized = events([
    user("Implement the full UI layout update and verify the screen visually.", 1),
    gstack("review", 1),
    gstack("ship", 2),
    gstack("review", 3),
    gstack("ship", 4),
    gstack("review", 5),
    gstack("ship", 6),
    gstack("review", 7),
    gstack("ship", 8)
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  expect(analysis.coverage.timeline_coverage).toBe("high");
  expect(analysis.coverage.can_claim_skipped_gate).toBe(true);
  expect(analysis.missed_gstack_leverage[0].title).toContain("skipped QA");
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("UI QA finding stays potential when coverage is not high", () => {
  const normalized = events([
    user("Implement the full UI layout update and verify the screen visually.", 1),
    gstack("review", 1),
    gstack("ship", 2)
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  expect(analysis.coverage.can_claim_skipped_gate).toBe(false);
  expect(analysis.missed_gstack_leverage[0].title.toLowerCase()).toContain("potential");
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("broad ask without constraints produces scope advice", () => {
  const normalized = events([
    user("Build the entire operator retro feature and update everything.", 1)
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  expect(analysis.operator_findings.some((item) => item.title.includes("scope"))).toBe(true);
  expect(analysis.proposed_actions.some((item) => item.command_hint === "/plan-eng-review")).toBe(true);
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("repeated preference becomes a proposed learning, not an automatic write", () => {
  const normalized = events([
    user("Remember that I always prefer pnpm and do not use npm in this repo.", 1)
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  const learning = analysis.proposed_actions.find((item) => item.type === "learning_candidate");
  expect(learning?.status).toBe("proposed");
  expect(learning?.command_hint).toBe("/learn");
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("model or tool failure despite good prompt is not blamed on the operator", () => {
  const normalized = events([
    user("Before editing, plan the approach. Implement one fix. Done when bun test passes. Touch only src.", 1),
    {
      source_kind: "manual",
      source_confidence: "A",
      session_id: "quality",
      timestamp: "2026-05-01T01:00:00Z",
      role: "tool",
      tool_name: "bun test",
      text: "tool crashed before running tests",
      project_match: true,
      raw_pointer: "fixture:tool"
    }
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  expect(analysis.best_runs.length).toBeGreaterThan(0);
  expect(analysis.operator_findings).toHaveLength(0);
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("no usable evidence reports coverage limits", () => {
  const normalized = events([]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");

  expect(analysis.coverage_limits.some((item) => item.title.includes("No usable operator prompts"))).toBe(true);
  expect(validateOperatorRetro(normalized, analysis).ok).toBe(true);
});

test("validator rejects proposed actions with non-proposed status", () => {
  const normalized = events([
    user("Build the entire operator retro feature and update everything.", 1)
  ]);
  const analysis = analyzeOperatorRetroDeterministic(normalized, "project");
  (analysis.proposed_actions[0] as any).status = "accepted";

  const result = validateOperatorRetro(normalized, analysis);
  expect(result.ok).toBe(false);
  expect(result.errors.join("\n")).toContain("status must be proposed");
});
