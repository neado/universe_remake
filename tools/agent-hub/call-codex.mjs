import { createWriteStream, existsSync, readdirSync } from 'node:fs';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

function printHelp() {
  console.log(`Usage: node tools/agent-hub/call-codex.mjs [options]

Invoke the OpenAI Codex CLI non-interactively (codex exec) and stream output/exit code.

Options:
  --prompt-file <path>  UTF-8 file containing the prompt to send via stdin
  --prompt <text>       Inline prompt text (alternative to --prompt-file)
  --cwd <dir>           Working root passed to -C (default: D:/Projects/univee-remake2)
  --add-dir <dir>       Extra writable directory passed to --add-dir (default: D:/SolarAtlasLogs)
  --out <path>          Write Codex final message (-o) to this file
  --log <path>          Save combined stdout/stderr log to this file
  --codex <path>        Explicit path to OpenAI Codex executable (codex.exe)
  --help                Show this help message`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        opts[key] = next;
        i += 1;
      } else {
        opts[key] = 'true';
      }
    }
  }
  return opts;
}

/** Locate the desktop OpenAI Codex CLI binary (not the unrelated npm codex package). */
function resolveCodexExe(explicitPath) {
  const candidates = [explicitPath, process.env.OPENAI_CODEX_EXE].filter(Boolean);
  for (const cand of candidates) {
    if (existsSync(cand)) return cand;
  }

  const appsDir = 'C:/Program Files/WindowsApps';
  try {
    const dirs = readdirSync(appsDir)
      .filter((name) => name.startsWith('OpenAI.Codex_'))
      .sort()
      .reverse();
    for (const dir of dirs) {
      const exe = join(appsDir, dir, 'app', 'resources', 'codex.exe');
      if (existsSync(exe)) return exe;
    }
  } catch {
    // Directory listing may require elevation; fall back to inspecting running Codex processes.
  }

  try {
    const found = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', '(Get-Process -Name codex -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Path)'],
      { encoding: 'utf8' }
    ).trim();
    if (found && existsSync(found)) return found;
  } catch {
    // Ignore process lookup errors and fail cleanly below.
  }

  throw new Error('OpenAI Codex executable (codex.exe) not found. Pass --codex <path> or set OPENAI_CODEX_EXE.');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  let prompt = opts.prompt || '';
  if (opts['prompt-file']) {
    prompt = await readFile(resolve(opts['prompt-file']), 'utf8');
  }
  if (!prompt.trim()) {
    throw new Error('Either --prompt-file or --prompt is required.');
  }

  const codexExe = resolveCodexExe(opts.codex);
  const cwd = resolve(opts.cwd || 'D:/Projects/univee-remake2');
  const addDir = resolve(opts['add-dir'] || 'D:/SolarAtlasLogs');
  const outPath = opts.out ? resolve(opts.out) : '';
  const logPath = opts.log ? resolve(opts.log) : '';

  if (outPath) await mkdir(dirname(outPath), { recursive: true });
  let logStream = null;
  if (logPath) {
    await mkdir(dirname(logPath), { recursive: true });
    logStream = createWriteStream(logPath, { encoding: 'utf8' });
  }

  const execArgs = [
    'exec',
    '--skip-git-repo-check',
    '--approve-for-me',
    '-C',
    cwd,
    '--add-dir',
    addDir,
    ...(outPath ? ['-o', outPath] : []),
    '-',
  ];

  const child = spawn(codexExe, execArgs, {
    cwd,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });

  child.stdout.on('data', (chunk) => {
    process.stdout.write(chunk);
    if (logStream) logStream.write(chunk);
  });
  child.stderr.on('data', (chunk) => {
    process.stderr.write(chunk);
    if (logStream) logStream.write(chunk);
  });

  child.stdin.end(prompt, 'utf8');

  const exitCode = await new Promise((resolveExit, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => resolveExit(code ?? 1));
  });

  if (logStream) {
    await new Promise((done) => logStream.end(done));
  }
  process.exitCode = exitCode;
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
