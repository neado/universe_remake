import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = resolve(import.meta.dirname, '..');
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const ONLY = onlyArg ? onlyArg.slice('--only='.length) : 'models';
const idsArg = process.argv.find((a) => a.startsWith('--ids='));
const FILTER_IDS = idsArg ? new Set(idsArg.slice('--ids='.length).split(',').filter(Boolean)) : null;
const SKIP_EXISTING = process.argv.includes('--skip-existing');
const OUT_DIR = resolve(
  ROOT,
  ONLY === 'observers'
    ? 'assets/observer-posters'
    : ONLY === 'artifacts'
      ? 'assets/artifact-posters'
      : 'assets/gallery-posters',
);
const PORT = Number(process.env.GALLERY_PORT || 3000);
const BASE_URL = `http://localhost:${PORT}/gallery/`;

const EDGE_CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);

const executablePath = EDGE_CANDIDATES.find((p) => existsSync(p));
if (!executablePath) {
  throw new Error('Edge/Chrome executable not found.');
}

async function waitForPort(url, timeoutMs = 10000) {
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
  const manifest = JSON.parse(await readFile(resolve(ROOT, 'dist/gallery/manifest.json'), 'utf8'));
  const profileDir = resolve(tmpdir(), `atlas-gallery-cap-${Date.now()}`);
  await mkdir(profileDir, { recursive: true });

  const cdpPort = 9222 + Math.floor(Math.random() * 500);
  const child = spawn(
    executablePath,
    [
      '--headless=new',
      '--disable-gpu-sandbox',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--enable-unsafe-swiftshader',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      '--window-size=960,640',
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
    await client.send('Page.navigate', { url: BASE_URL });

    // Wait for __galleryCapture and manifest to be ready
    for (let i = 0; i < 60; i++) {
      const check = await client.send('Runtime.evaluate', {
        expression: `Boolean(window.__galleryCapture && document.getElementById('stat-models')?.textContent?.trim() !== '—')`,
        returnByValue: true,
      });
      if (check?.result?.value) break;
      await new Promise((r) => setTimeout(r, 250));
    }

    const rawItems =
      ONLY === 'observers'
        ? manifest.observers.filter((o) => o.hasPreview)
        : ONLY === 'artifacts'
          ? (manifest.artifacts ?? [])
          : manifest.models;
    const items = rawItems.filter((x) => !FILTER_IDS || FILTER_IDS.has(x.id));
    const captureFn =
      ONLY === 'observers'
        ? '__galleryCaptureObserver'
        : ONLY === 'artifacts'
          ? '__galleryCaptureArtifact'
          : '__galleryCapture';
    const [capW, capH] = [960, 600];

    const okList = [];
    const failList = [];
    for (const item of items) {
      const outPath = resolve(OUT_DIR, `${item.id}.webp`);
      if (SKIP_EXISTING && existsSync(outPath)) {
        console.log(`[skip] ${item.id}`);
        continue;
      }
      const t0 = Date.now();
      try {
        const res = await client.send('Runtime.evaluate', {
          expression: `window.${captureFn}(${JSON.stringify(item.id)}, ${capW}, ${capH})`,
          awaitPromise: true,
          returnByValue: true,
        });
        if (res?.exceptionDetails) {
          throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'evaluate error');
        }
        const dataUrl = res?.result?.value;
        if (!dataUrl || !dataUrl.startsWith('data:image/webp;base64,')) {
          throw new Error('Invalid image output');
        }
        const buf = Buffer.from(dataUrl.slice('data:image/webp;base64,'.length), 'base64');
        await writeFile(outPath, buf);
        okList.push({ id: item.id, bytes: buf.byteLength, ms: Date.now() - t0 });
        console.log(`[ok] ${item.id} (${Math.round(buf.byteLength / 1024)} KB, ${Date.now() - t0} ms)`);
      } catch (err) {
        failList.push({ id: item.id, error: err?.message ?? String(err) });
        console.error(`[fail] ${item.id}: ${err?.message ?? err}`);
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
