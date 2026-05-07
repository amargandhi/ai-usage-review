import { expect, test } from "bun:test";
import { codexEventFromRollout } from "../src/sources/codex";

test("Codex rollout parser handles session metadata, user messages, and tool calls", () => {
  const session = codexEventFromRollout({
    timestamp: "2026-05-01T11:00:00Z",
    type: "session_meta",
    payload: { id: "codex-fixture", cwd: "/tmp/project", model: "gpt-5.5" }
  }, "/tmp/rollout.jsonl", 0);
  const user = codexEventFromRollout({
    timestamp: "2026-05-01T11:01:00Z",
    type: "response_item",
    payload: { type: "message", role: "user", content: [{ type: "input_text", text: "Use a second opinion." }] }
  }, "/tmp/rollout.jsonl", 1);
  const tool = codexEventFromRollout({
    timestamp: "2026-05-01T11:02:00Z",
    type: "response_item",
    payload: { type: "function_call", name: "exec_command", arguments: { cmd: "bun test" } }
  }, "/tmp/rollout.jsonl", 2);

  expect(session?.role).toBe("metadata");
  expect(session?.model).toBe("gpt-5.5");
  expect(user?.role).toBe("user");
  expect(user?.text).toContain("second opinion");
  expect(tool?.role).toBe("tool");
  expect(tool?.tool_name).toBe("exec_command");
});
