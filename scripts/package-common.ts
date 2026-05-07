import * as fs from "fs";
import * as path from "path";

export const REPO_ROOT = path.resolve(import.meta.dir, "..");
export const SKILL_NAME = "ai-usage-review";

const ROOT_FILES = new Set([
  ".gitignore",
  "LICENSE",
  "README.md",
  "SKILL.md",
  "package.json"
]);

const ROOT_DIRS = new Set([
  "agents",
  "references",
  "scripts",
  "src"
]);

const EXCLUDED_NAMES = new Set([
  ".git",
  ".DS_Store",
  "coverage",
  "dist",
  "node_modules"
]);

function shouldCopy(relativePath: string): boolean {
  const parts = relativePath.split(path.sep).filter(Boolean);
  if (parts.some((part) => EXCLUDED_NAMES.has(part))) return false;
  if (relativePath.endsWith(".log")) return false;
  if (parts.length === 0) return false;
  if (parts.length === 1) return ROOT_FILES.has(parts[0]) || ROOT_DIRS.has(parts[0]);
  return ROOT_DIRS.has(parts[0]);
}

export function copyStandaloneSkill(destination: string): void {
  fs.rmSync(destination, { recursive: true, force: true });
  fs.mkdirSync(destination, { recursive: true });

  function copyRecursive(source: string): void {
    const relative = path.relative(REPO_ROOT, source);
    if (relative && !shouldCopy(relative)) return;

    const stat = fs.statSync(source);
    const target = path.join(destination, relative);

    if (stat.isDirectory()) {
      fs.mkdirSync(target, { recursive: true });
      for (const entry of fs.readdirSync(source)) copyRecursive(path.join(source, entry));
      return;
    }

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
    if (relative === path.join("src", "cli.ts")) fs.chmodSync(target, 0o755);
  }

  for (const entry of fs.readdirSync(REPO_ROOT)) copyRecursive(path.join(REPO_ROOT, entry));
}

export function listPackagedFiles(root: string): string[] {
  const files: string[] = [];
  function walk(current: string): void {
    for (const entry of fs.readdirSync(current)) {
      const full = path.join(current, entry);
      const relative = path.relative(root, full);
      if (fs.statSync(full).isDirectory()) walk(full);
      else files.push(relative);
    }
  }
  walk(root);
  return files.sort();
}
