import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { FLIGHT_SCENES } from '../src/data/flight-scenes.js';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = resolve(ROOT, 'assets/flight-posters');
const PORT = Number(process.env.GALLERY_PORT || 3000);
const BASE_URL = `http://localhost:${PORT}/index.html`;
const onlyArg = process.argv.find((a) => a.startsWith('--ids='));
const FILTER_IDS = onlyArg ? new Set(onlyArg.slice('--ids='.length).split(',').filter(Boolean)) : null;
const SKIP_EXISTING = process.argv.includes('--skip-existing');

const EDGE_CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);

const executablePath = EDGE_CANDIDATES.find((p) => existsSync(p));
if (!executablePath) throw new Error('Edge/Chrome executable not found.');

async function waitForPort(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

async function run() {
  await mkdir(OUT_DIR, { recursive: true });
  const scenes = FLIGHT_SCENES.filter((s) => !FILTER_IDS || FILTER_IDS.has(s.id));
  const profileDir = resolve(tmpdir(), `atlas-flight-cap-${Date.now()}`);
  await mkdir(profileDir, { recursive: true });

  const cdpPort = 9350 + Math.floor(Math.random() * 400);
  const child = spawn(
    executablePath,
    [
      '--headless=new',
      '--disable-gpu-sandbox',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=d3d11',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      '--window-size=960,540',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let client = null;
  try {
    const targets = await waitForPort(`http://127.0.0.1:${cdpPort}/json/list`, 15000);
    const page = targets.find((t) => t.type === 'page') || targets[0];
    client = new CDPClient(page.webSocketDebuggerUrl);
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    const okList = [];
    const failList = [];

    for (const scene of scenes) {
      const outPath = resolve(OUT_DIR, `${scene.id}.webp`);
      if (SKIP_EXISTING && existsSync(outPath)) {
        console.log(`[skip] ${scene.id}`);
        continue;
      }
      const t0 = Date.now();
      try {
        await client.send('Page.navigate', { url: `${BASE_URL}?t=${Date.now()}#fly=${encodeURIComponent(scene.id)}` });

        // Wait until boot splash is gone and canvas has drawn real pixels
        let ready = false;
        for (let i = 0; i < 90; i++) {
          await new Promise((r) => setTimeout(r, 500));
          const check = await client.send('Runtime.evaluate', {
            expression: `(() => {
              const s = document.getElementById('boot-splash');
              const c = document.getElementById('scene');
              if (!c) return false;
              if (s && !s.hidden && getComputedStyle(s).display !== 'none' && getComputedStyle(s).opacity !== '0') return false;
              return c.width > 0 && c.height > 0;
            })()`,
            returnByValue: true,
          });
          if (check?.result?.value) {
            ready = true;
            break;
          }
        }
        if (!ready) throw new Error('Timed out waiting for flight scene to render');

        // Give the renderer a couple seconds to settle sky/clouds/HUD fade
        await new Promise((r) => setTimeout(r, 2200));

        // Hide top/bottom UI chrome briefly for clean movie-still framing
        await client.send('Runtime.evaluate', {
          expression: `document.getElementById('app')?.classList.add('hud-hidden'); void 0;`,
          returnByValue: true,
        });
        await new Promise((r) => setTimeout(r, 300));

        const shot = await client.send('Page.captureScreenshot', {
          format: 'webp',
          quality: 84,
        });
        if (!shot?.data) throw new Error('Empty screenshot');
        const buf = Buffer.from(shot.data, 'base64');
        await writeFile(outPath, buf);
        okList.push({ id: scene.id, bytes: buf.byteLength, ms: Date.now() - t0 });
        console.log(`[ok] ${scene.id} (${Math.round(buf.byteLength / 1024)} KB, ${Date.now() - t0} ms)`);
      } catch (err) {
        failList.push({ id: scene.id, error: err?.message ?? String(err) });
        console.error(`[fail] ${scene.id}: ${err?.message ?? err}`);
      }
    }

    console.log(JSON.stringify({ ok: failList.length === 0, captured: okList.length, failed: failList.length, failList }, null, 2));
    if (failList.length) process.exitCode = 1;
  } finally {
    client?.close();
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 400));
    await rm(profileDir, { recursive: true, force: true }).catch(() => {});
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
