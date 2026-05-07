import { expect, test } from "bun:test";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const root = path.resolve(import.meta.dir, "..");

test("CLI review works in batch mode with manual import", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ai-usage-review-"));
  const project = path.join(tmp, "project");
  fs.mkdirSync(project);
  const importFile = path.join(tmp, "manual.jsonl");
  fs.writeFileSync(importFile, JSON.stringify({
    role: "user",
    session_id: "manual",
    timestamp: "2026-05-01T00:00:00Z",
    text: "This is a large implementation. Plan first and verify with bun test."
  }) + "\n");
  const out = path.join(tmp, "run");
  const result = Bun.spawnSync({
    cmd: ["bun", "run", "src/cli.ts", "review", "--project", project, "--import", importFile, "--output", out, "--no-questions", "--no-second-opinion"],
    cwd: root,
    env: { ...process.env, HOME: tmp, AI_USAGE_REVIEW_HOME: path.join(tmp, ".ai-usage-review") },
    stdout: "pipe",
    stderr: "pipe"
  });
  expect(result.exitCode).toBe(0);
  expect(fs.existsSync(path.join(out, "report.md"))).toBe(true);
  expect(fs.readFileSync(path.join(out, "report.md"), "utf8")).toContain("## Next Session Script");
});
