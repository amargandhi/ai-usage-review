import { expect, test } from "bun:test";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const root = path.resolve(import.meta.dir, "..");

function runCliCollect(home: string, project: string, out: string, extra: string[] = []) {
  return Bun.spawnSync({
    cmd: ["bun", "run", "src/cli.ts", "collect", "--project", project, "--output", out, ...extra],
    cwd: root,
    env: { ...process.env, HOME: home, AI_USAGE_REVIEW_HOME: path.join(home, ".ai-usage-review") },
    stdout: "pipe",
    stderr: "pipe"
  });
}

function readEvidence(out: string): Array<Record<string, unknown>> {
  const file = path.join(out, "evidence.normalized.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
}

function claudeProjectDir(project: string): string {
  return project.replace(/\//g, "-").toLowerCase();
}

test("Claude CLI basename collision is excluded by exact project path", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aiur-provenance-"));
  const home = path.join(tmp, "home");
  const project = path.join(tmp, "target", "app");
  const wrongProject = path.join(tmp, "other", "app");
  const out = path.join(tmp, "run");
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(wrongProject, { recursive: true });

  const goodDir = path.join(home, ".claude", "projects", claudeProjectDir(project));
  const badDir = path.join(home, ".claude", "projects", claudeProjectDir(wrongProject));
  fs.mkdirSync(goodDir, { recursive: true });
  fs.mkdirSync(badDir, { recursive: true });
  fs.writeFileSync(path.join(goodDir, "good.jsonl"), JSON.stringify({
    type: "user",
    sessionId: "good",
    message: { role: "user", content: "correct project prompt" }
  }) + "\n");
  fs.writeFileSync(path.join(badDir, "bad.jsonl"), JSON.stringify({
    type: "user",
    sessionId: "bad",
    message: { role: "user", content: "wrong basename prompt" }
  }) + "\n");

  const result = runCliCollect(home, project, out);
  expect(result.exitCode).toBe(0);
  const text = readEvidence(out).map((item) => String(item.redacted_text || "")).join("\n");
  expect(text).toContain("correct project prompt");
  expect(text).not.toContain("wrong basename prompt");
});

test("Codex thread basename collision is excluded by exact cwd", () => {
  const sqliteProbe = Bun.spawnSync({ cmd: ["sqlite3", "-version"], stdout: "pipe", stderr: "pipe" });
  if (sqliteProbe.exitCode !== 0) return;

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aiur-codex-"));
  const home = path.join(tmp, "home");
  const project = path.join(tmp, "target", "app");
  const wrongProject = path.join(tmp, "other", "app");
  const out = path.join(tmp, "run");
  const codex = path.join(home, ".codex");
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(wrongProject, { recursive: true });
  fs.mkdirSync(codex, { recursive: true });

  const goodRollout = path.join(tmp, "good-rollout.jsonl");
  const badRollout = path.join(tmp, "bad-rollout.jsonl");
  fs.writeFileSync(goodRollout, JSON.stringify({
    type: "response_item",
    payload: { type: "message", role: "user", content: [{ type: "input_text", text: "correct codex prompt" }] }
  }) + "\n");
  fs.writeFileSync(badRollout, JSON.stringify({
    type: "response_item",
    payload: { type: "message", role: "user", content: [{ type: "input_text", text: "wrong codex prompt" }] }
  }) + "\n");

  const db = path.join(codex, "state_test.sqlite");
  const sql = [
    "create table threads (id text, rollout_path text, model text, reasoning_effort text, cwd text, updated_at_ms integer);",
    `insert into threads values ('good','${goodRollout.replace(/'/g, "''")}','gpt','medium','${project.replace(/'/g, "''")}',1);`,
    `insert into threads values ('bad','${badRollout.replace(/'/g, "''")}','gpt','medium','${wrongProject.replace(/'/g, "''")}',2);`
  ].join(" ");
  const create = Bun.spawnSync({ cmd: ["sqlite3", db, sql], stdout: "pipe", stderr: "pipe" });
  expect(create.exitCode).toBe(0);

  const result = runCliCollect(home, project, out);
  expect(result.exitCode).toBe(0);
  const text = readEvidence(out).map((item) => String(item.redacted_text || "")).join("\n");
  expect(text).toContain("correct codex prompt");
  expect(text).not.toContain("wrong codex prompt");
});

test("desktop sources are skipped unless exact-provenance probing is requested", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aiur-desktop-"));
  const home = path.join(tmp, "home");
  const project = path.join(tmp, "project");
  const out = path.join(tmp, "run");
  const desktop = path.join(home, "Library", "Application Support", "Claude", "claude-code-sessions");
  fs.mkdirSync(project, { recursive: true });
  fs.mkdirSync(desktop, { recursive: true });
  fs.writeFileSync(path.join(desktop, "session.json"), JSON.stringify({
    type: "user",
    sessionId: "desktop",
    project,
    text: "desktop exact provenance prompt"
  }));

  const result = runCliCollect(home, project, out);
  expect(result.exitCode).toBe(0);
  const evidence = readEvidence(out);
  expect(evidence.some((item) => item.source_kind === "claude_desktop")).toBe(false);
  const manifest = JSON.parse(fs.readFileSync(path.join(out, "manifest.json"), "utf8"));
  expect(JSON.stringify(manifest.warnings)).toContain("Claude desktop session source skipped");
});

test("manual import is included only when explicitly passed", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aiur-manual-"));
  const home = path.join(tmp, "home");
  const project = path.join(tmp, "project");
  const outWithout = path.join(tmp, "without");
  const outWith = path.join(tmp, "with");
  const importFile = path.join(tmp, "manual.jsonl");
  fs.mkdirSync(project, { recursive: true });
  fs.writeFileSync(importFile, JSON.stringify({
    role: "user",
    session_id: "manual",
    text: "explicit manual import prompt"
  }) + "\n");

  expect(runCliCollect(home, project, outWithout).exitCode).toBe(0);
  expect(readEvidence(outWithout).some((item) => item.source_kind === "manual")).toBe(false);

  expect(runCliCollect(home, project, outWith, ["--import", importFile]).exitCode).toBe(0);
  expect(readEvidence(outWith).some((item) => item.source_kind === "manual")).toBe(true);
});
