import { expect, test } from "bun:test";
import { analyzePromptPack } from "../src/coach/analyze";
import { normalizeEvents } from "../src/normalize/evidence";
import { buildPromptPack, renderMarkdown } from "../src/render/render";
import { skippedSecondOpinion } from "../src/second-opinion";
import type { RawEvent, ReportJson } from "../src/types";

test("rendered report includes required sections and source links", () => {
  const raw: RawEvent[] = [{
    source_kind: "manual",
    source_confidence: "A",
    session_id: "s1",
    role: "user",
    text: "Plan this large implementation and verify with tests.",
    project_match: true,
    raw_pointer: "fixture:1"
  }];
  const events = normalizeEvents(raw, "/tmp/project");
  const analysis = analyzePromptPack(events, "/tmp/project");
  const report: ReportJson = {
    schema_version: 1,
    generated_at: "2026-05-01T00:00:00Z",
    project: "/tmp/project",
    analysis,
    second_opinion: skippedSecondOpinion()
  };
  const md = renderMarkdown(report);
  expect(md).toContain("## What You Are Good At");
  expect(md).toContain("## Second Opinion");
  expect(md).toContain("## Source Links");
  expect(md).toContain("`ev-");
  expect(md).toContain("https://");
});

test("prompt pack excludes assistant prose by default", () => {
  const raw: RawEvent[] = [
    {
      source_kind: "manual",
      source_confidence: "A",
      session_id: "s1",
      role: "user",
      text: "Please plan this change.",
      project_match: true,
      raw_pointer: "fixture:1"
    },
    {
      source_kind: "manual",
      source_confidence: "A",
      session_id: "s1",
      role: "assistant",
      text: "Assistant implementation details should not enter the prompt pack by default.",
      project_match: true,
      raw_pointer: "fixture:2"
    }
  ];
  const events = normalizeEvents(raw, "/tmp/project");
  const pack = buildPromptPack(events);
  expect(pack).toContain("Please plan this change.");
  expect(pack).not.toContain("Assistant implementation details");

  const packWithAssistant = buildPromptPack(events, { includeAssistantContext: true });
  expect(packWithAssistant).toContain("Assistant implementation details");
});
