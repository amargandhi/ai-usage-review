import { expect, test } from "bun:test";
import { analyzePromptPack } from "../src/coach/analyze";
import { normalizeEvents } from "../src/normalize/evidence";
import type { RawEvent } from "../src/types";
import { validateAnalysis } from "../src/validate/validate";

test("validator rejects missing evidence IDs", () => {
  const raw: RawEvent[] = [{
    source_kind: "manual",
    source_confidence: "A",
    session_id: "s1",
    role: "user",
    text: "Implement this and run tests.",
    project_match: true,
    raw_pointer: "fixture:1"
  }];
  const events = normalizeEvents(raw, "/tmp/project");
  const analysis = analyzePromptPack(events, "/tmp/project");
  analysis.next_session_script[0].evidence_ids = ["ev-missing"];
  const validation = validateAnalysis(events, analysis);
  expect(validation.ok).toBe(false);
  expect(validation.errors.join("\n")).toContain("ev-missing");
});
