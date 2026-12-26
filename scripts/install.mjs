#!/usr/bin/env node
/**
 * Copy a hardened Claude Code preset and zero-dependency hooks into a target repo.
 *
 * Usage:
 *   node scripts/install.mjs --preset safe-laptop --target /path/to/repo [--force]
 */

import { chmodSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PRESETS = new Set(["safe-laptop", "vps-sandbox", "ci-strict"]);

function parseArgs(argv) {
  const opts = { preset: "safe-laptop", target: "", force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--preset" && argv[i + 1]) opts.preset = argv[++i];
    else if (a === "--target" && argv[i + 1]) opts.target = argv[++i];
    else if (a === "--force") opts.force = true;
    else if (a === "-h" || a === "--help") {
      console.log("Usage: node scripts/install.mjs --preset safe-laptop|vps-sandbox|ci-strict --target <repo-dir> [--force]");
      process.exit(0);
    }
  }
  return opts;
}

const { preset, target, force } = parseArgs(process.argv.slice(2));
if (!PRESETS.has(preset)) {
  console.error(`Unknown preset "${preset}". Choose one of: ${[...PRESETS].join(", ")}`);
  process.exit(1);
}
if (!target) {
  console.error("Missing --target <repo-dir>");
  process.exit(1);
}

const targetDir = resolve(target);
const claudeDir = join(targetDir, ".claude");
const hooksDir = join(claudeDir, "hooks");
const settingsDest = join(claudeDir, "settings.json");

if (existsSync(settingsDest) && !force) {
  console.error(`Refusing to overwrite existing ${settingsDest}. Pass --force to replace it.`);
  process.exit(1);
}

mkdirSync(hooksDir, { recursive: true });
copyFileSync(join(root, "presets", `${preset}.json`), settingsDest);
for (const hook of ["pretool-guard.mjs", "notify-permission.mjs"]) {
  const dest = join(hooksDir, hook);
  copyFileSync(join(root, "hooks", hook), dest);
  chmodSync(dest, 0o755);
}

console.log(`Installed "${preset}" preset and hooks into ${claudeDir}`);
