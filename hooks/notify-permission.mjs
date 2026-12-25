#!/usr/bin/env node
/**
 * Claude Code PermissionRequest notification hook (zero external dependencies).
 *
 * Sends an alert to Telegram, ntfy, or a generic JSON webhook whenever Claude Code
 * is about to pause for a human approval prompt. Always exits 0 so notification
 * transport errors never break an active Claude Code session.
 *
 * Usage:
 *   node hooks/notify-permission.mjs [--dry-run]
 */

import { readFileSync } from "node:fs";
import { hostname } from "node:os";

function formatAlert(payload) {
  const tool = String(payload?.tool_name || "Tool");
  const cwd = String(payload?.cwd || process.cwd());
  const input = payload?.tool_input || {};
  const detail =
    input.command ||
    input.file_path ||
    input.path ||
    JSON.stringify(input).slice(0, 180);

  return {
    title: `Claude Code needs approval (${tool})`,
    body: [
      `Host: ${hostname()}`,
      `Dir: ${cwd}`,
      `Tool: ${tool}`,
      `Detail: ${String(detail).slice(0, 240)}`,
    ].join("\n"),
  };
}

async function sendTelegram(alert) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: `${alert.title}\n\n${alert.body}`,
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(5000),
  });
  return res.ok;
}

async function sendNtfy(alert) {
  const url = process.env.NTFY_URL;
  if (!url) return false;

  const res = await fetch(url, {
    method: "POST",
    headers: { Title: alert.title, Priority: "high" },
    body: alert.body,
    signal: AbortSignal.timeout(5000),
  });
  return res.ok;
}

async function sendWebhook(alert) {
  const url = process.env.WEBHOOK_URL;
  if (!url) return false;

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: `*${alert.title}*\n\`\`\`\n${alert.body}\n\`\`\``,
      content: `**${alert.title}**\n\`\`\`\n${alert.body}\n\`\`\``,
    }),
    signal: AbortSignal.timeout(5000),
  });
  return res.ok;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const raw = readFileSync(0, "utf8").trim();
  if (!raw) process.exit(0);

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    process.exit(0);
  }

  const alert = formatAlert(payload);
  if (dryRun) {
    process.stdout.write(JSON.stringify(alert, null, 2) + "\n");
    process.exit(0);
  }

  try {
    await Promise.allSettled([sendTelegram(alert), sendNtfy(alert), sendWebhook(alert)]);
  } catch {
    // Fail open: notification errors must never disrupt Claude Code.
  }
  process.exit(0);
}

main();
