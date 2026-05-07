import { expect, test } from "bun:test";
import { analyzePromptPack } from "../src/coach/analyze";
import { normalizeEvents } from "../src/normalize/evidence";
import type { RawEvent } from "../src/types";

test("evidence IDs are stable across repeated normalization", () => {
  const raw: RawEvent[] = [{
    source_kind: "manual",
    source_confidence: "A",
    session_id: "s1",
    timestamp: "2026-05-01T00:00:00Z",
    role: "user",
    text: "Implement login. Done when bun test passes.",
    project_match: true,
    raw_pointer: "fixture:1"
  }];

  const first = normalizeEvents(raw, "/tmp/project");
  const second = normalizeEvents(raw, "/tmp/project");
  expect(first[0].evidence_id).toBe(second[0].evidence_id);
});

test("low coverage runs are explicitly limited", () => {
  const raw: RawEvent[] = [{
    source_kind: "manual",
    source_confidence: "A",
    session_id: "s1",
    timestamp: "2026-05-01T00:00:00Z",
    role: "user",
    text: "Fix it.",
    project_match: true,
    raw_pointer: "fixture:1"
  }];
  const events = normalizeEvents(raw, "/tmp/project");
  const analysis = analyzePromptPack(events, "project");
  expect(analysis.limits.join("\n")).toContain("Low prompt coverage");
});
