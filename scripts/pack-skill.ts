#!/usr/bin/env bun
import * as path from "path";
import { copyStandaloneSkill, listPackagedFiles, REPO_ROOT, SKILL_NAME } from "./package-common";

function parseOutDir(argv: string[]): string {
  const index = argv.indexOf("--out");
  if (index >= 0 && argv[index + 1]) return path.resolve(argv[index + 1]);
  return path.join(REPO_ROOT, "dist", SKILL_NAME);
}

const outDir = parseOutDir(process.argv.slice(2));
copyStandaloneSkill(outDir);

const files = listPackagedFiles(outDir);
console.log(`Packed ${files.length} files to ${outDir}`);
for (const file of files) console.log(file);
