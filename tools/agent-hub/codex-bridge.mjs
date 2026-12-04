import http from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

function printHelp() {
  console.log(`Usage: node tools/agent-hub/codex-bridge.mjs [options]

Subscribe to univee-agent-hub SSE /events and automatically wake headless Codex (via call-codex.mjs)
when Antigravity submits a task result or sends a message to codex.

Options:
  --after <seq>       Only react to events with seq > <seq> (default: current latest seq)
  --max-rounds <n>    Hard limit on Codex wakeups before exiting cleanly (default: 3)
  --cooldown <sec>    Minimum delay between consecutive rounds (default: 5)
  --timeout <sec>     Max bridge lifetime before exiting cleanly (default: 1800)
  --log-dir <dir>     Directory for prompt/log/output files (default: D:/SolarAtlasLogs/univee-agent-hub/bridge-runs)
  --help              Show this help message`);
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

async function fetchJson(url, token, { method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${res.status}: ${data.error || 'hub request failed'}`);
  return data;
}

function shouldTrigger(ev) {
  if (!ev || ev.agentId === 'codex') return false;
  if (ev.kind === 'task.submitted') return true;
  if (ev.kind === 'agent.message') {
    const to = ev.body?.to;
    const text = String(ev.body?.message || '');
    if (text.includes('[NO_WAKE]') || text.includes('BRIDGE_DONE')) return false;
    return to === 'codex' || to === null;
  }
  return false;
}

function buildCodexPrompt(ev, round) {
  const payloadSummary = JSON.stringify(ev, null, 2);
  return `你已被 univee-agent-hub 自动唤醒桥接器触发（第 ${round} 轮，事件 seq=${ev.seq}，kind=${ev.kind}）。

触发事件载荷：
\`\`\`json
${payloadSummary}
\`\`\`

请通过 \`univee_agent_hub\` MCP 执行以下动作：
1. 调用 \`list_tasks\` 和 \`read_agent_messages\`（after 设为近期序号）了解当前最新任务与消息状态。
2. 如果存在待审阅（\`status === 'review'\`）的任务且证据齐全，执行 \`review_task\` 做出 \`approve\` 或 \`reject\` 裁决；若需要进一步集成或修订，请直接落实或创建明确的子任务。
3. 完成后调用 \`send_agent_message\`（\`to: "antigravity"\`）简要回传处理结果（若本轮已全部结束无需再互相唤醒，请在消息末尾附上 \`[NO_WAKE]\`）。`;
}

async function runCallCodex({ round, ev, logDir, projectRoot }) {
  await mkdir(logDir, { recursive: true });
  const stamp = `${Date.now()}-r${round}-seq${ev.seq}`;
  const promptPath = resolve(logDir, `prompt-${stamp}.md`);
  const outPath = resolve(logDir, `last-message-${stamp}.md`);
  const logPath = resolve(logDir, `exec-${stamp}.log`);
  const callCodexPath = resolve(projectRoot, 'tools/agent-hub/call-codex.mjs');

  await writeFile(promptPath, buildCodexPrompt(ev, round), 'utf8');

  const exitCode = await new Promise((resolveExit, reject) => {
    const child = spawn(
      process.execPath,
      [callCodexPath, '--prompt-file', promptPath, '--out', outPath, '--log', logPath, '--cwd', projectRoot],
      { cwd: projectRoot, stdio: 'inherit', windowsHide: true }
    );
    child.once('error', reject);
    child.once('exit', (code) => resolveExit(code ?? 1));
  });

  return { round, seq: ev.seq, exitCode, promptPath, outPath, logPath };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const base = process.env.AGENT_HUB_URL || 'http://127.0.0.1:43821';
  const dataDir = process.env.AGENT_HUB_DATA_DIR || 'D:/SolarAtlasLogs/univee-agent-hub';
  const token = (await readFile(resolve(dataDir, 'token.txt'), 'utf8')).trim();
  const projectRoot = resolve(import.meta.dirname, '../..');
  const maxRounds = Math.max(1, Number(opts['max-rounds'] || 3));
  const cooldownMs = Math.max(0, Number(opts.cooldown || 5)) * 1000;
  const timeoutMs = Math.max(1, Number(opts.timeout || 1800)) * 1000;
  const logDir = resolve(opts['log-dir'] || 'D:/SolarAtlasLogs/univee-agent-hub/bridge-runs');

  let lastSeq = 0;
  if (opts.after !== undefined && Number(opts.after) >= 0) {
    lastSeq = Number(opts.after);
  } else {
    const initial = await fetchJson(`${base}/api/events?after=0&limit=500`, token);
    const events = initial.events || [];
    if (events.length > 0) lastSeq = events[events.length - 1].seq;
  }

  const deadline = Date.now() + timeoutMs;
  let rounds = 0;
  let running = false;
  let pendingEv = null;
  let activeReq = null;
  let activeRes = null;
  const runs = [];

  const stopStream = () => {
    try { activeRes?.destroy(); } catch {}
    try { activeReq?.destroy(); } catch {}
  };

  async function processQueue(initialEv) {
    running = true;
    let nextEv = initialEv;
    try {
      while (nextEv && rounds < maxRounds && Date.now() < deadline) {
        rounds += 1;
        console.log(JSON.stringify({ status: 'WAKE_CODEX', round: rounds, seq: nextEv.seq, kind: nextEv.kind }));
        const res = await runCallCodex({ round: rounds, ev: nextEv, logDir, projectRoot });
        runs.push(res);
        nextEv = pendingEv;
        pendingEv = null;
        if (nextEv && rounds < maxRounds && cooldownMs > 0) {
          await new Promise((r) => setTimeout(r, cooldownMs));
        }
      }
    } finally {
      running = false;
    }
    if (rounds >= maxRounds) stopStream();
  }

  const waitLoop = () =>
    new Promise((resolveDone) => {
      const connect = () => {
        if (rounds >= maxRounds || Date.now() >= deadline) return resolveDone();
        const url = new URL(`${base}/events`);
        const req = http.request(
          url,
          {
            method: 'GET',
            agent: false,
            headers: {
              authorization: `Bearer ${token}`,
              ...(lastSeq > 0 ? { 'last-event-id': String(lastSeq) } : {}),
            },
          },
          (res) => {
            activeRes = res;
            if (res.statusCode !== 200) {
              res.resume();
              setTimeout(connect, 1000);
              return;
            }
            res.setEncoding('utf8');
            let buffer = '';
            res.on('data', (chunk) => {
              buffer += chunk.replaceAll('\r\n', '\n');
              const frames = buffer.split('\n\n');
              buffer = frames.pop() || '';
              for (const frame of frames) {
                const dataLine = frame.split('\n').find((line) => line.startsWith('data: '));
                if (!dataLine) continue;
                const ev = JSON.parse(dataLine.slice(6));
                if (!ev || ev.seq <= lastSeq) continue;
                lastSeq = ev.seq;
                if (!shouldTrigger(ev)) continue;
                if (running) {
                  pendingEv = ev;
                } else if (rounds < maxRounds) {
                  void processQueue(ev).then(() => {
                    if (rounds >= maxRounds) resolveDone();
                  });
                }
              }
            });
            res.on('end', () => {
              if (rounds >= maxRounds || Date.now() >= deadline) return resolveDone();
              setTimeout(connect, 1000);
            });
            res.on('error', () => {
              if (rounds >= maxRounds || Date.now() >= deadline) return resolveDone();
              setTimeout(connect, 1000);
            });
          }
        );
        activeReq = req;
        req.on('error', () => {
          if (rounds >= maxRounds || Date.now() >= deadline) return resolveDone();
          setTimeout(connect, 1000);
        });
        req.end();
      };

      const deadlineTimer = setTimeout(() => {
        stopStream();
        resolveDone();
      }, Math.max(1, deadline - Date.now()));
      deadlineTimer.unref();

      connect();
    });

  await waitLoop();
  console.log(JSON.stringify({ status: rounds >= maxRounds ? 'MAX_ROUNDS_REACHED' : 'TIMEOUT', rounds, lastSeq, runs }, null, 2));
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
