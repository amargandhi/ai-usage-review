#!/usr/bin/env bun
import * as os from "os";
import * as path from "path";
import { copyStandaloneSkill, SKILL_NAME } from "./package-common";

function codexHome(): string {
  return process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
}

const destination = path.join(codexHome(), "skills", SKILL_NAME);
copyStandaloneSkill(destination);

console.log(`Installed ${SKILL_NAME} to ${destination}`);
console.log("Restart Codex, then ask: Use ai-usage-review to review this project for the last 21 days.");
