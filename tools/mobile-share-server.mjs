import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname, '..');
const DIST = resolve(ROOT, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.zip': 'application/zip',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const FILES = {
  mainHtml: {
    name: 'atlas-drift.html',
    title: 'ATLAS DRIFT · 主游戏完整单文件版',
    desc: '十级宇宙尺度、银河星表、太阳系轨道、火星地表探索与飞船轨道驾驶（零外部依赖，离线可打开）',
    path: resolve(DIST, 'atlas-drift.html'),
  },
  mainZip: {
    name: 'atlas-drift.zip',
    path: resolve(DIST, 'atlas-drift.zip'),
  },
  combatHtml: {
    name: 'atlas-combat.html',
    title: 'ATLAS DRIFT · Blender 3D 战斗独立版',
    desc: '内嵌 Blender 精密 M4-EX 第一人称武器、EX-27 ORION 飞船与 16 骨 EVA 探测服 GLB 模型',
    path: resolve(DIST, 'combat/atlas-combat.html'),
  },
  combatZip: {
    name: 'atlas-combat.zip',
    path: resolve(DIST, 'combat/atlas-combat.zip'),
  },
};

function fmtSize(bytes) {
  if (!Number.isFinite(bytes)) return '未生成';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function getLocalAddresses() {
  const ifaces = networkInterfaces();
  const list = [];
  for (const [name, addrs] of Object.entries(ifaces)) {
    for (const addr of addrs ?? []) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue;
      if (/wsl|hyper-v|default switch|mihomo/i.test(name)) continue;
      list.push({ name, address: addr.address });
    }
  }
  return list;
}

function renderLandingPage() {
  const mainStat = existsSync(FILES.mainHtml.path) ? statSync(FILES.mainHtml.path) : null;
  const mainZipStat = existsSync(FILES.mainZip.path) ? statSync(FILES.mainZip.path) : null;
  const combatStat = existsSync(FILES.combatHtml.path) ? statSync(FILES.combatHtml.path) : null;
  const combatZipStat = existsSync(FILES.combatZip.path) ? statSync(FILES.combatZip.path) : null;

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>ATLAS DRIFT · 手机下载与直连试玩</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #070b12;
      --card: rgba(15, 22, 34, 0.92);
      --border: rgba(102, 225, 255, 0.24);
      --text: #ebf4ff;
      --muted: #93a7c2;
      --accent: #38e2ff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px 16px 36px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      background: radial-gradient(circle at top, #122036 0%, var(--bg) 65%);
      color: var(--text);
      min-height: 100vh;
    }
    .wrap { max-width: 560px; margin: 0 auto; }
    header { margin-bottom: 16px; }
    .kicker { font-size: 12px; letter-spacing: .16em; color: var(--accent); font-weight: 700; }
    h1 { margin: 6px 0 8px; font-size: 24px; }
    p.lead { margin: 0; font-size: 14px; color: var(--muted); line-height: 1.55; }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px;
      margin-top: 14px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
    .card h2 { margin: 0; font-size: 17px; }
    .size {
      font-size: 12px; font-weight: 700; color: var(--accent);
      background: rgba(56, 226, 255, 0.12); padding: 3px 8px; border-radius: 999px;
      white-space: nowrap;
    }
    .desc { margin: 8px 0 14px; font-size: 13px; color: var(--muted); line-height: 1.5; }
    .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
    .actions .full { grid-column: 1 / -1; }
    a.btn {
      display: flex; align-items: center; justify-content: center;
      text-decoration: none; font-weight: 700; font-size: 13.5px;
      padding: 11px 10px; border-radius: 11px; text-align: center; min-height: 44px;
    }
    a.btn-dl { background: linear-gradient(135deg, #27b9e6, #3be4ff); color: #05131f; }
    a.btn-zip { background: rgba(56, 226, 255, 0.14); color: #8eefff; border: 1px solid rgba(56, 226, 255, 0.35); }
    a.btn-play { background: rgba(255, 140, 58, 0.16); color: #ffb37d; border: 1px solid rgba(255, 140, 58, 0.45); }
    .tip {
      margin-top: 16px; font-size: 12.5px; color: var(--muted); line-height: 1.6;
      background: rgba(255, 255, 255, 0.04); padding: 12px 14px; border-radius: 12px;
    }
    code { color: #bfefff; font-family: ui-monospace, Consolas, monospace; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="kicker">ATLAS DRIFT // MOBILE TRANSFER</div>
      <h1>手机下载与直接试玩</h1>
      <p class="lead">如手机浏览器拦截直接保存 <code>.html</code>，请点“下载 ZIP 压缩包”（解压后用 Chrome/Edge 打开）；或直接点橙色按钮在线试玩。</p>
    </header>

    <section class="card">
      <div class="row">
        <h2>${FILES.mainHtml.title}</h2>
        <span class="size">${fmtSize(mainStat?.size)}</span>
      </div>
      <p class="desc">${FILES.mainHtml.desc}</p>
      <div class="actions">
        <a class="btn btn-dl" href="/download/atlas-drift.html" download="atlas-drift.html">直接下载 HTML</a>
        <a class="btn btn-zip" href="/download/atlas-drift.zip" download="atlas-drift.zip">下载 ZIP (${fmtSize(mainZipStat?.size)})</a>
        <a class="btn btn-play full" href="/web/index.html">浏览器直接在线试玩（推荐）</a>
      </div>
    </section>

    <section class="card">
      <div class="row">
        <h2>${FILES.combatHtml.title}</h2>
        <span class="size">${fmtSize(combatStat?.size)}</span>
      </div>
      <p class="desc">${FILES.combatHtml.desc}</p>
      <div class="actions">
        <a class="btn btn-dl" href="/download/atlas-combat.html" download="atlas-combat.html">直接下载 HTML</a>
        <a class="btn btn-zip" href="/download/atlas-combat.zip" download="atlas-combat.zip">下载 ZIP (${fmtSize(combatZipStat?.size)})</a>
        <a class="btn btn-play full" href="/play/atlas-combat.html">浏览器直接在线打开</a>
      </div>
    </section>

    <div class="tip">
      <strong>提示：</strong>如在微信/QQ 内打开被拦截，请点击右上角 <code>···</code> 选择“在浏览器中打开”（推荐 Chrome / Edge / 小米浏览器 / Safari）。
    </div>
  </div>
</body>
</html>`;
}

function serveStaticFile(filePath, req, res, { downloadName = null } = {}) {
  if (!existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('File not found');
    return;
  }
  const st = statSync(filePath);
  if (st.isDirectory()) {
    serveStaticFile(join(filePath, 'index.html'), req, res);
    return;
  }
  const headers = {
    'Content-Length': st.size,
    'Cache-Control': 'no-cache',
    'Accept-Ranges': 'bytes',
  };
  if (downloadName) {
    headers['Content-Type'] = downloadName.endsWith('.zip') ? 'application/zip' : 'application/octet-stream';
    headers['Content-Disposition'] = `attachment; filename="${downloadName}"`;
  } else {
    headers['Content-Type'] = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
  console.log(`[mobile-share] ${req.method} ${reqPath} from ${req.socket.remoteAddress}`);

  if (reqPath === '/' || reqPath === '/index.html') {
    const html = renderLandingPage();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': Buffer.byteLength(html) });
    res.end(req.method === 'HEAD' ? undefined : html);
    return;
  }
  if (reqPath === '/download/atlas-drift.html') {
    serveStaticFile(FILES.mainHtml.path, req, res, { downloadName: 'atlas-drift.html' });
    return;
  }
  if (reqPath === '/download/atlas-drift.zip') {
    serveStaticFile(FILES.mainZip.path, req, res, { downloadName: 'atlas-drift.zip' });
    return;
  }
  if (reqPath === '/download/atlas-combat.html') {
    serveStaticFile(FILES.combatHtml.path, req, res, { downloadName: 'atlas-combat.html' });
    return;
  }
  if (reqPath === '/download/atlas-combat.zip') {
    serveStaticFile(FILES.combatZip.path, req, res, { downloadName: 'atlas-combat.zip' });
    return;
  }
  if (reqPath === '/play/atlas-drift.html') {
    serveStaticFile(FILES.mainHtml.path, req, res);
    return;
  }
  if (reqPath === '/play/atlas-combat.html') {
    serveStaticFile(FILES.combatHtml.path, req, res);
    return;
  }
  if (reqPath.startsWith('/web/')) {
    let rel = reqPath.slice('/web/'.length);
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    const target = normalize(join(DIST, rel));
    if (!target.startsWith(DIST)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    serveStaticFile(target, req, res);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

function listenOnAvailablePort(startPort = 8787, maxTries = 12) {
  let port = startPort;
  const tryListen = () => {
    server.once('error', (err) => {
      if (err.code === 'EADDRINUSE' && port < startPort + maxTries) {
        port += 1;
        tryListen();
      } else {
        console.error('[mobile-share] Listen error:', err);
        process.exit(1);
      }
    });
    server.listen(port, '0.0.0.0', () => {
      const addrs = getLocalAddresses();
      console.log(JSON.stringify({
        status: 'READY',
        pid: process.pid,
        port,
        urls: addrs.map((a) => ({ interface: a.name, url: `http://${a.address}:${port}/` })),
      }, null, 2));
    });
  };
  tryListen();
}

listenOnAvailablePort(Number(process.env.PORT) || 8787);
