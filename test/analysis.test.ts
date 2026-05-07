import { expect, test } from "bun:test";
import { analyzePromptPack } from "../src/coach/analyze";
import { normalizeEvents } from "../src/normalize/evidence";
import type { RawEvent } from "../src/types";
import { validateAnalysis } from "../src/validate/validate";

test("analysis cites valid evidence and source IDs", () => {
  const raw: RawEvent[] = [
    {
      source_kind: "manual",
      source_confidence: "A",
      session_id: "s1",
      timestamp: "2026-05-01T00:00:00Z",
      role: "user",
      text: "Plan this large implementation first, then implement it. Done when bun test passes.",
      project_match: true,
      raw_pointer: "fixture:1"
    },
    {
      source_kind: "manual",
      source_confidence: "A",
      session_id: "s1",
      timestamp: "2026-05-01T00:01:00Z",
      role: "tool",
      tool_name: "exec_command",
      tool_args_redacted: { cmd: "bun test" },
      project_match: true,
      raw_pointer: "fixture:2"
    }
  ];
  const events = normalizeEvents(raw, "/tmp/project");
  const analysis = analyzePromptPack(events, "/tmp/project");
  const validation = validateAnalysis(events, analysis);
  expect(validation.ok).toBe(true);
  expect(analysis.strengths.length).toBeGreaterThan(0);
  expect(analysis.evidence_coverage.user_prompts).toBe(1);
});
