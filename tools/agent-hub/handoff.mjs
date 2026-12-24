import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../..');
const HUB_BASE = process.env.AGENT_HUB_URL || 'http://127.0.0.1:43821';
const DATA_DIR = process.env.AGENT_HUB_DATA_DIR || 'D:/SolarAtlasLogs/univee-agent-hub';
const HANDOFF_DIR = path.join(DATA_DIR, 'handoffs');
const LATEST_FILE = path.join(HANDOFF_DIR, 'latest.json');

function printHelp() {
  console.log(`Usage: node tools/agent-hub/handoff.mjs <command> [options]

Lightweight, token-saving handoff bridge between Antigravity and Codex.
Prefers univee-agent-hub when online; falls back automatically to codex.exe queue.

Commands:
  send      Generate a compact handoff receipt (<4 KB) and send via Hub or codex queue
  status    Show latest handoff receipt, ack (if any), and recent git commits
  ack       Record a compact completion receipt (avoids reading multi-GB session logs)
  check     Check Hub health and codex.exe availability

Options (send):
  --thread <uuid>     Target Codex thread UUID (required for queue fallback)
  --title <text>      Short handoff title
  --files <csv>       Comma-separated owned file/dir paths (auto-summarizes diffstat)
  --shared <text>     Note about any shared file touched
  --verify <text>     Compact verification summary (e.g. "build OK, 8/8 PASS")
  --question <text>   Decision requested from receiver
  --dry-run           Write receipt JSON/MD locally without sending

Options (ack):
  --id <handoffId>    Handoff ID to acknowledge (defaults to latest)
  --status <text>     done | blocked | partial (default: done)
  --commits <csv>     Comma-separated commit hashes
  --note <text>       Short summary note`);
}

function parseArgs(argv) {
  const [cmd = 'help', ...rest] = argv;
  const opts = {};
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--dry-run') opts['dry-run'] = true;
    else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = rest[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        opts[key] = next;
        i += 1;
      } else {
        opts[key] = 'true';
      }
    }
  }
  return { cmd, opts };
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch {
    return '';
  }
}

function resolveCodexExe() {
  if (process.env.OPENAI_CODEX_EXE && fs.existsSync(process.env.OPENAI_CODEX_EXE)) {
    return process.env.OPENAI_CODEX_EXE;
  }
  try {
    const dirs = fs
      .readdirSync('C:/Program Files/WindowsApps')
      .filter((n) => n.startsWith('OpenAI.Codex_'))
      .sort()
      .reverse();
    for (const d of dirs) {
      const exe = path.join('C:/Program Files/WindowsApps', d, 'app', 'resources', 'codex.exe');
      if (fs.existsSync(exe)) return exe;
    }
  } catch {}
  try {
    const found = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', '(Get-Process -Name codex -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Path)'],
      { encoding: 'utf8' },
    ).trim();
    if (found && fs.existsSync(found)) return found;
  } catch {}
  return null;
}

async function checkHub() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 900);
    const res = await fetch(`${HUB_BASE}/health`, { signal: controller.signal });
    clearTimeout(timer);
    return { online: res.ok, status: res.status, url: HUB_BASE };
  } catch {
    return { online: false, status: 0, url: HUB_BASE };
  }
}

function buildCompactMarkdown(receipt) {
  const lines = [
    `[Handoff ${receipt.id}] ${receipt.title}`,
    `分支: ${receipt.git.branch} | HEAD: ${receipt.git.head}`,
    receipt.files.length ? `范围: ${receipt.files.join(', ')}` : '',
    receipt.git.diffStat ? `统计: ${receipt.git.diffStat}` : '',
    receipt.shared ? `共享文件说明: ${receipt.shared}` : '',
    receipt.verify ? `验证: ${receipt.verify}` : '',
    receipt.question ? `待确认: ${receipt.question}` : '',
    `回执命令: node tools/agent-hub/handoff.mjs ack --id ${receipt.id} --status done --commits <hashes> --note "<摘要>"`,
    `回执目录: ${HANDOFF_DIR.replaceAll('\\', '/')}`,
  ];
  return lines.filter(Boolean).join('\n');
}

async function cmdCheck() {
  const hub = await checkHub();
  const codexExe = resolveCodexExe();
  console.log(JSON.stringify({ hub, codexQueue: { available: Boolean(codexExe), exe: codexExe } }, null, 2));
}

async function cmdSend(opts) {
  await fsp.mkdir(HANDOFF_DIR, { recursive: true });
  const files = opts.files ? opts.files.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const id = `ho-${stamp.slice(0, 19)}`;
  const branch = git(['branch', '--show-current']) || 'DETACHED';
  const head = git(['rev-parse', '--short', 'HEAD']) || 'unknown';
  const diffStat = files.length ? git(['diff', '--shortstat', '--', ...files]) : '';

  const receipt = {
    id,
    createdAt: new Date().toISOString(),
    title: opts.title || '协作交接',
    thread: opts.thread || null,
    files,
    shared: opts.shared || '',
    verify: opts.verify || '',
    question: opts.question || '',
    git: { branch, head, diffStat },
    transport: 'dry-run',
    ack: null,
  };

  const md = buildCompactMarkdown(receipt);
  const jsonPath = path.join(HANDOFF_DIR, `${id}.json`);
  const mdPath = path.join(HANDOFF_DIR, `${id}.md`);

  if (!opts['dry-run']) {
    const hub = await checkHub();
    if (hub.online) {
      const tokenPath = path.join(DATA_DIR, 'token.txt');
      const token = fs.existsSync(tokenPath) ? fs.readFileSync(tokenPath, 'utf8').trim() : '';
      const res = await fetch(`${HUB_BASE}/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ to: 'codex', message: md }),
      });
      if (res.ok) {
        receipt.transport = 'agent-hub';
      }
    }

    if (receipt.transport === 'dry-run') {
      if (!opts.thread) {
        throw new Error('Agent Hub is offline; pass --thread <uuid> to fall back to codex.exe queue.');
      }
      const codexExe = resolveCodexExe();
      if (!codexExe) {
        throw new Error('Neither Agent Hub nor codex.exe is available.');
      }
      const out = spawnSync(
        codexExe,
        ['queue', '--thread', opts.thread, '--message', md, '-C', ROOT],
        { encoding: 'utf8', windowsHide: true },
      );
      if (out.status !== 0) {
        throw new Error(`codex queue failed (${out.status}): ${(out.stderr || out.stdout || '').trim()}`);
      }
      receipt.transport = 'codex-queue';
      receipt.queueOutput = (out.stdout || '').trim();
    }
  }

  await fsp.writeFile(jsonPath, JSON.stringify(receipt, null, 2), 'utf8');
  await fsp.writeFile(mdPath, md + '\n', 'utf8');
  await fsp.writeFile(LATEST_FILE, JSON.stringify(receipt, null, 2), 'utf8');
  console.log(JSON.stringify({ ok: true, id, transport: receipt.transport, jsonPath, mdPath }, null, 2));
}

async function cmdAck(opts) {
  await fsp.mkdir(HANDOFF_DIR, { recursive: true });
  let id = opts.id;
  if (!id && fs.existsSync(LATEST_FILE)) {
    id = JSON.parse(fs.readFileSync(LATEST_FILE, 'utf8')).id;
  }
  if (!id) throw new Error('No handoff id provided and no latest.json found.');
  const jsonPath = path.join(HANDOFF_DIR, `${id}.json`);
  const base = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, 'utf8')) : { id };
  base.ack = {
    at: new Date().toISOString(),
    status: opts.status || 'done',
    commits: opts.commits ? opts.commits.split(',').map((s) => s.trim()).filter(Boolean) : [],
    note: opts.note || '',
  };
  await fsp.writeFile(jsonPath, JSON.stringify(base, null, 2), 'utf8');
  await fsp.writeFile(LATEST_FILE, JSON.stringify(base, null, 2), 'utf8');
  console.log(JSON.stringify({ ok: true, id, ack: base.ack }, null, 2));
}

async function cmdStatus() {
  const latest = fs.existsSync(LATEST_FILE) ? JSON.parse(fs.readFileSync(LATEST_FILE, 'utf8')) : null;
  const recentCommits = git(['log', '-n', '5', '--oneline']).split(/\r?\n/).filter(Boolean);
  console.log(JSON.stringify({ latest, recentCommits }, null, 2));
}

async function main() {
  const { cmd, opts } = parseArgs(process.argv.slice(2));
  if (opts.help || cmd === 'help') return printHelp();
  if (cmd === 'check') return cmdCheck();
  if (cmd === 'send') return cmdSend(opts);
  if (cmd === 'ack') return cmdAck(opts);
  if (cmd === 'status') return cmdStatus();
  throw new Error(`Unknown command: ${cmd}`);
}

main().catch((err) => {
  console.error(err?.message ?? err);
  process.exit(1);
});
