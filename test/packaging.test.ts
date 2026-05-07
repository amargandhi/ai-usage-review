import { expect, test } from "bun:test";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const root = path.resolve(import.meta.dir, "..");

test("standalone skill frontmatter stays portable", () => {
  const skill = fs.readFileSync(path.join(root, "SKILL.md"), "utf8");
  const frontmatter = skill.match(/^---\n([\s\S]*?)\n---/)?.[1] || "";
  expect(frontmatter).toContain("name: ai-usage-review");
  expect(frontmatter).toContain("description:");
  expect(frontmatter).not.toContain("allowed-tools");
  expect(skill).toContain("Do not depend on GStack or any fork");
});

test("pack:skill creates a self-contained skill folder", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ai-usage-review-pack-"));
  const out = path.join(tmp, "packed");
  const result = Bun.spawnSync({
    cmd: ["bun", "run", "scripts/pack-skill.ts", "--out", out],
    cwd: root,
    stdout: "pipe",
    stderr: "pipe"
  });
  expect(result.exitCode).toBe(0);
  expect(fs.existsSync(path.join(out, "SKILL.md"))).toBe(true);
  expect(fs.existsSync(path.join(out, "src", "cli.ts"))).toBe(true);
  expect(fs.existsSync(path.join(out, "references", "source-ledger.json"))).toBe(true);
  expect(fs.existsSync(path.join(out, ".git"))).toBe(false);
  expect(fs.existsSync(path.join(out, "test"))).toBe(false);
});

test("install:codex installs into CODEX_HOME without requiring GStack", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ai-usage-review-install-"));
  const result = Bun.spawnSync({
    cmd: ["bun", "run", "scripts/install-codex-skill.ts"],
    cwd: root,
    env: { ...process.env, CODEX_HOME: tmp },
    stdout: "pipe",
    stderr: "pipe"
  });
  expect(result.exitCode).toBe(0);
  const installed = path.join(tmp, "skills", "ai-usage-review");
  expect(fs.existsSync(path.join(installed, "SKILL.md"))).toBe(true);
  expect(fs.existsSync(path.join(installed, "agents", "openai.yaml"))).toBe(true);
  expect(fs.existsSync(path.join(installed, "src", "cli.ts"))).toBe(true);
});
