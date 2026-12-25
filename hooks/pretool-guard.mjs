#!/usr/bin/env node
/**
 * Claude Code PreToolUse safety guardrail (zero external dependencies).
 *
 * Reads the hook JSON event from stdin and exits:
 *   0 - allow tool call to proceed to normal permission evaluation
 *   2 - block tool call and print human-readable reason to stderr
 */

import { readFileSync } from "node:fs";

const BASH_BLOCK_PATTERNS = [
  { re: /(?:^|[;&|]\s*)rm\s+-[a-zA-Z]*r[a-zA-Z]*f[a-zA-Z]*\s+(?:\/(?:\*|\s|$)|~(?:\/|\s|$)|\$HOME(?:\/|\s|$))/, reason: "Blocked recursive force delete of root or home directory" },
  { re: /(?:^|[;&|]\s*)rm\s+-[a-zA-Z]*f[a-zA-Z]*r[a-zA-Z]*\s+(?:\/(?:\*|\s|$)|~(?:\/|\s|$)|\$HOME(?:\/|\s|$))/, reason: "Blocked recursive force delete of root or home directory" },
  { re: /\bgit\s+push\b[^\n]*(?:--force(?:-with-lease)?|\s-f\b)[^\n]*\b(?:main|master)\b/, reason: "Blocked force push to main/master branch" },
  { re: /\bgit\s+push\b[^\n]*\b(?:main|master)\b[^\n]*(?:--force(?:-with-lease)?|\s-f\b)/, reason: "Blocked force push to main/master branch" },
  { re: /\b(?:curl|wget)\b[^\n]*\|\s*(?:sudo\s+)?(?:sh|bash|zsh)\b/, reason: "Blocked piped remote shell execution (curl/wget | sh)" },
  { re: /\b(?:mkfs(?:\.[a-z0-9]+)?|wipefs)\b/, reason: "Blocked raw filesystem format command" },
  { re: /\bdd\b[^\n]*\bof=\/dev\//, reason: "Blocked raw block-device write via dd" },
  { re: /(?:~|\/Users\/[^/\s]+|\/home\/[^/\s]+|\$HOME)\/\.(?:ssh|aws\/credentials|gnupg)\b/, reason: "Blocked shell access to ~/.ssh, ~/.aws/credentials, or ~/.gnupg" },
  { re: /\b(?:cat|head|tail|less|more|grep|rg|awk|sed|base64|cp|scp|curl)\b[^\n]*\B\.env(?:\.[a-zA-Z0-9_-]+)?\b/, reason: "Blocked shell reading or exfiltrating .env file" },
];

const FILE_BLOCK_PATTERNS = [
  { re: /(?:^|\/)\.env(?:\.(?!example\b|sample\b|template\b)[a-zA-Z0-9_-]+)?$/, reason: "Blocked access to .env secret file (use .env.example instead)" },
  { re: /(?:^|\/)\.ssh\//, reason: "Blocked access to ~/.ssh directory" },
  { re: /(?:^|\/)\.aws\/credentials$/, reason: "Blocked access to AWS credentials file" },
  { re: /(?:^|\/)(?:id_rsa|id_ed25519|id_ecdsa)(?:\.pub)?$/, reason: "Blocked access to SSH key file" },
  { re: /\.pem$/, reason: "Blocked access to PEM private key file" },
];

function evaluate(payload) {
  const tool = String(payload?.tool_name || "");
  const input = payload?.tool_input || {};

  if (tool === "Bash") {
    const cmd = String(input.command || "");
    for (const rule of BASH_BLOCK_PATTERNS) {
      if (rule.re.test(cmd)) return { blocked: true, reason: rule.reason };
    }
    const extra = process.env.CLAUDE_GUARD_EXTRA_DENY;
    if (extra) {
      const customRe = new RegExp(extra);
      if (customRe.test(cmd)) {
        return { blocked: true, reason: "Blocked by CLAUDE_GUARD_EXTRA_DENY policy" };
      }
    }
  }

  if (tool === "Read" || tool === "Edit" || tool === "Write") {
    const filePath = String(input.file_path || input.path || "");
    for (const rule of FILE_BLOCK_PATTERNS) {
      if (rule.re.test(filePath)) return { blocked: true, reason: rule.reason };
    }
  }

  return { blocked: false };
}

function main() {
  const raw = readFileSync(0, "utf8").trim();
  if (!raw) process.exit(0);

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    process.exit(0);
  }

  const verdict = evaluate(payload);
  if (verdict.blocked) {
    process.stderr.write(`[claude-safe-hooks] ${verdict.reason}\n`);
    process.exit(2);
  }
  process.exit(0);
}

main();
