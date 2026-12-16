import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const source = name => readFile(new URL(`../../../src/celestial-observers/sir3-i/${name}`, import.meta.url),'utf8');
const [renderer,styles,module] = await Promise.all(['render.js','styles.js','observer.js'].map(source));
const html = `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Canis I / ATLAS DRIFT</title>
<style>
html,body,#host{height:100%;margin:0}html,body{background:#050911;color:#d0edf8;font-family:system-ui,sans-serif}
#dock{display:grid;place-content:center;position:absolute;inset:0;gap:14px;justify-items:center}
#open{padding:12px 16px;color:#071221;background:#c3e9f4;border:0;cursor:pointer}
[hidden]{display:none!important}
</style></head><body><div id="host" aria-label="观测器宿主"></div>
<div id="dock"><strong>ATLAS DRIFT · 天体组件预览</strong><span id="status" role="status">组件待命</span>
<button type="button" id="open">开启 Canis I 观测器</button></div>
<script type="module">${renderer}\n${styles}\n${module.split('\n').filter(line=>!line.startsWith('import ')).join('\n')}
const dock=document.getElementById('dock'),host=document.getElementById('host'),open=document.getElementById('open');
const requested = new URL(location.href).searchParams.get('route') ?? routes[0];
open.addEventListener('click',()=>{
  const status = document.getElementById('status');
  try{
    dock.hidden = true;
    mountCanisObserver(host, {route:requested,onExit: outcome=>{
      status.dataset.target=outcome.targetId;
      dock.hidden=false;
      status.textContent = '已返回 ' + outcome.route;
      open.focus();
    }});
  }catch(error){
    dock.hidden=false;
    status.textContent=error.message;
  }
});
</script></body></html>`;
const destination=process.argv[2];
if(!destination)throw Error('Usage: node build.mjs /path/outside/repo/atlas-canis-i.html');
await writeFile(resolve(destination),html);
console.log(JSON.stringify({artifact:'atlas-canis-i.html',bytes:Buffer.byteLength(html),sha256:createHash('sha256').update(html).digest('hex')}));
