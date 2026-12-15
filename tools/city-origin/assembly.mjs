import { Script } from 'node:vm';
import { createHash } from 'node:crypto';

// Preserve the native prototype's same-build check without loading an
// unverified document into srcdoc or giving the child access to the parent.
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export function verifyNativePair(city, native) {
  const stamps=[...city.matchAll(/<section id="cityOriginBoundary" data-native-sha="([a-f0-9]{64})"/g)];
  if(stamps.length!==1||stamps[0][1]!==digest(native))
    throw Error('Mismatched city and native preview. Rebuild tools/city-origin/build.mjs and restart the preview.');
}

const anchor = (text, key, replacement) => {
  const first=text.indexOf(key);
  if(first<0||first!==text.lastIndexOf(key))throw Error('Source anchor changed: '+key);
  return text.replace(key,()=>replacement);
};
const allowedScripts=[
  ['id="atlas-inline-assets" type="application/json"','assets'],['','bootstrap'],['defer','app'],
];
export const CHILD_POLICY = [
  "default-src 'none'", "script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:",
  "style-src 'unsafe-inline'", "connect-src data: blob:", "img-src data: blob:",
  "font-src data:", "worker-src blob:", "media-src data: blob:", "base-uri 'none'",
  "form-action 'none'", "object-src 'none'",
].join('; ');
const gateOpen="self!==top && self.origin==='null'";
const statusShim=`
(function(){
  const box=document.querySelector('[data-origin-status]');
  if(!(${gateOpen})){
    box.textContent='请从前厅在受限的本机页启动；原生探索未运行。';
    return;
  }
  box.textContent='原生探索载入中；未自动上车或起飞。';
  addEventListener('error',()=>{if(!box.hidden)box.textContent='原生探索尚未启动。请用上方返回前厅。';});
  let started=-1,frames=0;
  function tick(ms){
    if(started<0)started=ms;
    const app=window.__ATLAS_EXPLORE__, rail=document.getElementById('btn-ring-rail');
    let status=null;
    try{if(typeof app?.getStatus==='function')status=app.getStatus();}catch{}
    const veil=document.getElementById('atlas-boot-veil');
    if(status?.systemId==='imperial-core' && rail && !rail.hidden &&
       !rail.disabled && rail.getClientRects().length && status.ringRailTour?.active===false &&
       (!veil||veil.classList.contains('is-done'))){
      if(++frames>=2){box.hidden=true;return;}
    }else frames=0;
    if(ms-started>18000)box.textContent='原生环轨尚未就绪；可返回前厅。没有自动上车或写入原存档。';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
`;
function compileGuard(js,label) {
  if(/<\/script(?=[\s/>])/iu.test(js))throw Error('Unexpected script boundary: '+label);
  new Script(js,{filename:label});
  return js;
}
export function makeNativeDocument(html) {
  if(typeof html!=='string'||html.length<16000||html.length>35000000)throw Error('Unexpected native payload size');
  const nodes=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/giu)];
  if(nodes.length!==allowedScripts.length)throw Error('Native build contract changed');
  let contents=html;
  for(let i=0;i<nodes.length;i++){
    const [full,attrs,code]=nodes[i], [known,label]=allowedScripts[i];
    if(attrs.trim()!==known)throw Error('Unexpected native script attrs: '+attrs);
    if(label==='assets'){
      const data=JSON.parse(code);
      if(typeof data.starshipUrl!=='string'||!data.starshipUrl.startsWith('data:')||!Array.isArray(data.ringTerrain))
        throw Error('Offline asset contract changed');
      continue;
    }
    let raw=code;
    if(label==='app'){
      const search=/location\.search/g;
      const system=/new URLSearchParams\(location\.search\)\.get\((["'])system\1\)/g;
      const parse=/new URLSearchParams\(location\.search\)/g;
      const weather=/new URLSearchParams\(location\.search\)\.get\((["'])weather-preview\1\)/g;
      const startup=/new URLSearchParams\(location\.search\)(?=\s*[,;])/g;
      // The weather opt-in was added after e88. Recognize it explicitly and
      // leave it off; do not accept undocumented callers of a live query.
      const queryCount=[...raw.matchAll(search)].length;
      if([...raw.matchAll(system)].length!==1||[...raw.matchAll(startup)].length!==1||
         [...raw.matchAll(weather)].length!==queryCount-2||queryCount>3||
         [...raw.matchAll(parse)].length!==queryCount)
        throw Error('Native launch link contract changed');
      raw=raw.replace(search,()=>'"?system=imperial-core"');
      // The full renderer remains the existing Explore app. Main-atlas URL
      // branches are unreachable from this local variant and not exposed.
      if(!raw.includes('__ATLAS_EXPLORE__'))throw Error('Native readiness export missing');
    }
    // Validate the guarded exact classic script, including minification.
    const secured=compileGuard(`if(${gateOpen}){\n${raw}\n}`,'origin-'+label+'.js');
    contents=anchor(contents,full,'<script>\n'+secured+'\n</script>');
  }
  const naming=contents.match(/<form id="session-naming" hidden>([\s\S]*?)<\/form>/iu);
  if(naming){
    // Maintain the native controller's required nodes while removing its
    // editable save affordance and all form submission capability.
    const locked=naming[1].replace('<input id="session-name"','<input disabled id="session-name"')
      .replace('<button type="submit">','<button disabled type="button">');
    if(locked===naming[1]||!locked.includes('disabled id="session-name"'))throw Error('Native naming UI changed');
    contents=anchor(contents,naming[0],'<div id="session-naming" inert hidden>'+locked+'</div>');
  }
  const plain=contents.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/giu,'');
  if(!/<button\b[^>]*\bid="btn-ring-rail"/i.test(plain)||/<base\b|<form\b|<iframe\b|<meta\b[^>]+refresh|<a\s/i.test(plain))
    throw Error('Unexpected native links/navigation or missing native action');
  for(const m of plain.matchAll(/(?:\bhref|\bsrc|\baction)\s*=\s*(["'])(.*?)\1/giu))
    if(!m[2].startsWith('data:'))throw Error('Unexpected native network asset');
  const hide=`<style>
    #btn-back-atlas,#btn-atlas-home,#btn-gpu,#session-rename,#session-naming,[data-origin-status][hidden]{display:none!important}
    [data-origin-status]{position:fixed;z-index:200;inset:0;display:grid;place-items:center;background:#10212a;color:#edf3ef;padding:1.5rem;text-align:center;font:15px system-ui}
    /* The choice must be visible before a user knows to scroll the narrow toolbar. */
    @media(max-width:1180px){#btn-ring-rail{order:-1}}
    #btn-ring-rail:not(.btn-colony-on){background:#e0c89b;color:#17262b;border-color:#e0c89b}
  </style>`;
  const csp='<meta http-equiv="Content-Security-Policy" content="'+CHILD_POLICY+'">';
  contents=anchor(contents,'<head>','<head>'+csp+hide);
  const body=contents.match(/<body\b[^>]*>/i)?.[0];
  if(!body)throw Error('Native body missing');
  contents=anchor(contents,body,body+'<div data-origin-status role="status">原生探索未启动。</div><script>'+compileGuard(statusShim,'status.js')+'</script>');
  return contents;
}

const mount=`
const originBoundary=bindCityOrigin(document.getElementById('cityOriginBoundary'),{
 href:location.href,doc:document,events:window,canOpen:()=>!glide.riding&&atConfirmedDesk(state,LAYOUT),
 freeze:()=>clearInput(),thaw:()=>{clearInput();last=performance.now();},
 inertNodes:[document.getElementById('head'),document.getElementById('controls'),r.domElement],
});`;
export function wireCityVisual(citySource) {
  let s="import {bindCityOrigin,atConfirmedDesk} from '../city-origin/parent.mjs';\n"+citySource;
  s=anchor(s,'const draw=()=>{',mount+'\nconst draw=()=>{\n  originBoundary.sync();');
  s=anchor(s,'function frame(time){','function frame(time){\n  if(originBoundary.active){last=time;requestAnimationFrame(frame);return;}');
  return s;
}

const htmlShell=`
<section id="cityOriginBoundary" aria-label="发射接驳前厅 · 原生观光实验">
  <button data-city-open hidden type="button">打开原生环轨选择</button>
  <span data-city-note hidden role="status"></span>
  <div data-city-panel hidden>
    <header><button data-city-back type="button">返回前厅</button>
    <span>隔离临时探索 · 未自动登车或发射 · 不写入原存档</span></header>
    <div data-city-slot></div>
  </div>
</section>
<style>
#cityOriginBoundary{background:none;border:0;left:auto;right:0;top:0;padding:0;max-width:none;z-index:10}
[data-city-open],[data-city-note]{position:fixed;right:16px;top:16vh;max-width:calc(100vw - 32px)}
[data-city-open]{color:#14232b;background:#e0c89b;border-color:#f6dfb2;font-weight:600}
[data-city-note]{top:24vh;padding:.6rem;background:#14232b;color:#eef2ec}
[data-city-panel]{position:fixed;inset:0;background:#10212a;display:grid;grid-template-rows:auto minmax(0,1fr)}
[data-city-panel] header{display:flex;align-items:center;gap:.6rem;padding:.4rem .7rem}
[data-city-panel] header button{flex:0 0 auto}
[data-city-slot]{min-height:0;min-width:0}
[data-city-slot] iframe{display:block;width:100%;height:100%;border:0}
</style>`;
export function makeCityDocument(html,script,native) {
  const code=compileGuard(script,'origin-city.js');
  const imports=html.match(/<script type="importmap">[^<]+<\/script>/u)?.[0];
  if(!imports)throw Error('City import map missing');
  const shell=anchor(htmlShell,'id="cityOriginBoundary"',
    'id="cityOriginBoundary" data-native-sha="'+digest(native)+'"');
  return anchor(anchor(html,imports,'<link rel="icon" href="data:,">'),
    '<script type="module" src="./visual.mjs"></script>',shell+'\n<script>'+code+'</script>');
}
