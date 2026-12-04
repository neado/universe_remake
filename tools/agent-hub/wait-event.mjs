import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

function printHelp() {
  console.log(`Usage: node tools/agent-hub/wait-event.mjs [options]

Wait on univee-agent-hub SSE /events until a matching event arrives, then print JSON and exit 0.

Options:
  --agent <id>       Agent ID for presence heartbeats (default: antigravity)
  --after <seq>      Only match events with seq > <seq> (default: latest current seq)
  --kind <csv>       Comma-separated event kinds (default: task.created,agent.message,task.submitted)
  --to <agentId>     For agent.message events, require body.to === <agentId> or broadcast (null)
  --timeout <sec>    Max wait seconds before returning TIMEOUT (default: 1800)
  --help             Show this help message`);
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

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const base = process.env.AGENT_HUB_URL || 'http://127.0.0.1:43821';
  const dataDir = process.env.AGENT_HUB_DATA_DIR || 'D:/SolarAtlasLogs/univee-agent-hub';
  const token = (await readFile(resolve(dataDir, 'token.txt'), 'utf8')).trim();
  const agentId = opts.agent || process.env.AGENT_ID || 'antigravity';
  const kinds = new Set(String(opts.kind || 'task.created,agent.message,task.submitted').split(',').map((s) => s.trim()).filter(Boolean));
  const toFilter = opts.to || '';
  const timeoutMs = Math.max(1, Number(opts.timeout || 1800)) * 1000;
  const capabilities = ['coding', 'review', 'visual'];

  const ping = () =>
    fetchJson(`${base}/api/agents/heartbeat`, token, {
      method: 'POST',
      body: { agentId, capabilities },
    }).catch((err) => process.stderr.write(`heartbeat warning: ${err.message}\n`));

  await ping();
  const hbTimer = setInterval(ping, 30_000);
  hbTimer.unref();

  let lastSeq = 0;
  if (opts.after !== undefined && Number(opts.after) >= 0) {
    lastSeq = Number(opts.after);
  } else {
    const initial = await fetchJson(`${base}/api/events?after=0&limit=500`, token);
    const events = initial.events || [];
    if (events.length > 0) lastSeq = events[events.length - 1].seq;
  }

  const deadline = Date.now() + timeoutMs;

  const matches = (ev) => {
    if (!ev || ev.seq <= lastSeq || !kinds.has(ev.kind)) return false;
    if (toFilter && ev.kind === 'agent.message') {
      return ev.body?.to === null || ev.body?.to === toFilter;
    }
    return true;
  };

  const listenOnce = () =>
    new Promise((resolveOnce, rejectOnce) => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return resolveOnce(null);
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
          if (res.statusCode !== 200) {
            res.resume();
            clearTimeout(timer);
            return rejectOnce(new Error(`SSE HTTP ${res.statusCode}`));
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
              if (matches(ev)) {
                clearTimeout(timer);
                res.destroy();
                req.destroy();
                return resolveOnce(ev);
              }
              if (Number.isFinite(ev?.seq) && ev.seq > lastSeq) lastSeq = ev.seq;
            }
          });
          res.on('end', () => {
            clearTimeout(timer);
            resolveOnce(undefined);
          });
          res.on('error', (err) => {
            clearTimeout(timer);
            rejectOnce(err);
          });
        }
      );
      const timer = setTimeout(() => {
        req.destroy();
        resolveOnce(null);
      }, remaining);
      timer.unref();
      req.on('error', (err) => {
        clearTimeout(timer);
        rejectOnce(err);
      });
      req.end();
    });

  try {
    while (Date.now() < deadline) {
      try {
        const result = await listenOnce();
        if (result && typeof result === 'object') {
          console.log(JSON.stringify({ status: 'EVENT', event: result }, null, 2));
          return;
        }
        if (result === null) break;
      } catch (err) {
        if (Date.now() >= deadline) break;
        process.stderr.write(`SSE reconnect: ${err.message}\n`);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    console.log(JSON.stringify({ status: 'TIMEOUT', lastSeq }, null, 2));
  } finally {
    clearInterval(hbTimer);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
