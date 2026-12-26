# claude-safe-hooks

Zero-dependency MIT-licensed **safety presets**, **`PreToolUse` guardrails**, **`PermissionRequest` phone/Telegram notification hooks**, and a **`tmux` session helper** for running **Claude Code** unattended without blindly using `--dangerously-skip-permissions` on your daily laptop.

Maintained by **[Chatcode](https://chatcode.dev)** (Holy Traction OÜ) — works **100% standalone** with zero accounts or hosted services required.

---

## Why This Exists

Most developers reach for `claude --dangerously-skip-permissions` for one simple reason: they step away from the keyboard during a long refactor and come back to a session stalled on a single confirmation prompt.

Running `bypassPermissions` bare on a laptop exposes `~/.ssh`, `.env` files, and production CLIs to prompt injection or a bad shell command. This repo gives you the safer four-step ladder out of the box:

1. **Hardened `.claude/settings.json` presets** (`presets/`) enabling OS sandboxing (`sandbox.enabled: true`, `allowUnsandboxedCommands: false`) and explicit `permissions.deny` rules.
2. **Programmatic `PreToolUse` guardrail** (`hooks/pretool-guard.mjs`) blocking destructive shell commands, force pushes to `main`/`master`, piped remote shell execution (`curl | sh`), and secret-file access (`.env`, `~/.ssh`, `~/.aws`) with exit code `2`.
3. **Remote `PermissionRequest` notifier** (`hooks/notify-permission.mjs`) alerting you via **Telegram**, **ntfy**, or **Slack/Discord webhook** the instant Claude pauses for human approval.
4. **Harness-agnostic `tmux` launcher** (`bin/claude-tmux`) to keep Claude Code, OpenAI Codex, OpenCode, Pi, or Microsoft Freehand alive on a Linux VPS or Mac when you close your laptop.

> For a deep dive into permission precedence, OS sandboxing vs. VPS isolation, and why text-based deny rules alone are not a full sandbox, read the full guide: **[Claude Code `--dangerously-skip-permissions`: Safe Setup Guide](https://chatcode.dev/articles/claude-code-dangerously-skip-permissions-safe-setup)**.

---

## Quick Start

Requires Node.js 20+ (no `npm install` needed).

```bash
git clone https://github.com/chatcode-lab/claude-safe-hooks.git
cd claude-safe-hooks
node test/run-tests.mjs
```

### 1. Install a hardened preset into your project

Use the bundled installer (refuses to overwrite an existing `.claude/settings.json` unless `--force` is passed):

```bash
node scripts/install.mjs --preset safe-laptop --target /path/to/your-repo
```

Or copy files manually:

```bash
mkdir -p /path/to/your-repo/.claude/hooks
cp presets/safe-laptop.json /path/to/your-repo/.claude/settings.json
cp hooks/pretool-guard.mjs hooks/notify-permission.mjs /path/to/your-repo/.claude/hooks/
chmod +x /path/to/your-repo/.claude/hooks/*.mjs
```

### 2. Enable phone notifications when Claude needs approval (optional)

Set any of the following environment variables in your shell or VPS profile before launching `claude`:

```bash
# Option A: Telegram Bot API
export TELEGRAM_BOT_TOKEN="123456:ABC..."
export TELEGRAM_CHAT_ID="your-chat-id"

# Option B: ntfy (ntfy.sh or self-hosted)
export NTFY_URL="https://ntfy.sh/your-private-topic"

# Option C: Slack / Discord / generic JSON webhook
export WEBHOOK_URL="https://hooks.slack.com/services/..."
```

Test formatting without sending a network request:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"git push origin main"},"cwd":"/srv/app"}' \
  | node hooks/notify-permission.mjs --dry-run
```

### 3. Run any CLI agent inside persistent `tmux`

```bash
./bin/claude-tmux start my-repo claude /path/to/your-repo
./bin/claude-tmux start my-codex codex /path/to/your-repo
./bin/claude-tmux list
./bin/claude-tmux attach my-repo
```

---

## Included Presets

| Preset | `defaultMode` | OS Sandbox | Best For |
| :--- | :--- | :---: | :--- |
| [`presets/safe-laptop.json`](presets/safe-laptop.json) | `acceptEdits` | `enabled: true` | Everyday coding on a personal Mac/Linux laptop; auto-runs safe tests and read-only git, blocks secrets & destructive commands |
| [`presets/vps-sandbox.json`](presets/vps-sandbox.json) | `acceptEdits` | `enabled: true` | Dedicated Linux VPS with `PreToolUse` guard + `PermissionRequest` phone notifications |
| [`presets/ci-strict.json`](presets/ci-strict.json) | `dontAsk` | `enabled: true` | Headless `claude -p` and CI pipelines — auto-denies anything not explicitly allowlisted |

---

## What `hooks/pretool-guard.mjs` Blocks

`pretool-guard.mjs` inspects `Bash`, `Read`, `Edit`, and `Write` tool payloads on `stdin` and exits with code `2` (hard block in Claude Code) if it detects:

- Root or home recursive deletes (`rm -rf /`, `rm -rf /*`, `rm -rf ~`)
- Force pushes to protected branches (`git push --force` / `-f` targeting `main` or `master`)
- Remote piped shell execution (`curl ... | sh`, `wget ... | bash`)
- Raw disk/filesystem destruction (`mkfs.*`, `dd ... of=/dev/...`)
- Direct reads or edits of `.env*`, `~/.ssh/*`, `~/.aws/credentials`, or `*.pem` / `id_rsa` / `id_ed25519` private keys
- Optional custom org regex via `CLAUDE_GUARD_EXTRA_DENY` (e.g. `CLAUDE_GUARD_EXTRA_DENY="terraform\\s+destroy|kubectl\\s+delete\\s+namespace"`)

> **Honest security note:** Command-pattern hooks reduce accidental damage and naive prompt injection, **not** a determined shell escape. Always pair hooks with OS sandboxing (`sandbox.enabled: true`) or a dedicated non-root VPS / Docker container.

---

## DIY Hooks vs. Remote Control vs. Chatcode

| Approach | Interactive tap-to-approve from phone | Works with Codex / OpenCode / Freehand | Real `tmux` persistence | Cost |
| :--- | :---: | :---: | :---: | :--- |
| **`claude-safe-hooks` (this repo, DIY)** | Alert only (reattach via SSH/Mosh) | `bin/claude-tmux` works with any CLI | Yes | Free (MIT) |
| **Claude Code Remote Control / Channels** | Native Claude mobile app (Channels chat-only) | Claude Code only | Separate session | Claude subscription |
| **[Chatcode](https://chatcode.dev)** | Native Telegram inline buttons + browser terminal | Yes (Claude Code, Codex, OpenCode, Pi, Freehand) | Yes (your own VPS/Mac) | Free Basic tier / Paid plans |

---

## Related Resources

- [Claude Code `--dangerously-skip-permissions`: Safe Setup Guide](https://chatcode.dev/articles/claude-code-dangerously-skip-permissions-safe-setup)
- [Do Agent Harnesses Still Matter for Modern LLMs? (Microsoft Freehand Analysis)](https://chatcode.dev/articles/do-agent-harnesses-matter-for-modern-llms)
- [Chatcode Wire Protocol & Security Model (`chatcode-lab/chatcode-protocol`)](https://github.com/chatcode-lab/chatcode-protocol)
- [Chatcode Security Documentation](https://chatcode.dev/docs/security)
