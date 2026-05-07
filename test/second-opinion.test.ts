import { expect, test } from "bun:test";
import { normalizeEvents } from "../src/normalize/evidence";
import type { SecondOpinion, RawEvent } from "../src/types";
import { validateAnalysis } from "../src/validate/validate";
import { analyzePromptPack } from "../src/coach/analyze";

test("validator rejects completed second opinions that invent IDs", () => {
  const raw: RawEvent[] = [{
    source_kind: "manual",
    source_confidence: "A",
    session_id: "s1",
    role: "user",
    text: "Plan this large implementation and verify it.",
    project_match: true,
    raw_pointer: "fixture:1"
  }];
  const events = normalizeEvents(raw, "/tmp/project");
  const analysis = analyzePromptPack(events, "project");
  const second: SecondOpinion = {
    schema_version: 1,
    status: "completed",
    provider: "codex",
    evidence_ids: ["ev-invented"],
    source_ids: ["source-invented"]
  };

  const validation = validateAnalysis(events, analysis, second);
  expect(validation.ok).toBe(false);
  expect(validation.errors.join("\n")).toContain("ev-invented");
  expect(validation.errors.join("\n")).toContain("source-invented");
});
