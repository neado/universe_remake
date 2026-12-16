import {createObservationShell} from '../_shared/shell.js';
import {BOUNDARY, ECHO_I, SYSTEM, SECTIONS, SOURCES, reliefProfile} from './terrain.js';

const lightNames={natural:'自然光',east:'东掠光',west:'西掠光',albedo:'反照率'};
const lightNotes={natural:'同一地形的自然预览',east:'对照光：由东侧以 9° 掠过所选剖面',west:'对照光：由西侧以 9° 掠过同一剖面',albedo:'仅显示无量纲纹理，不是地形高程'};
const el=(doc,tag,value)=>{
  const e=doc.createElement(tag);
  if(value)e.textContent=value;
  return e;
};
const btn=(doc,label,key,value,fn)=>{
  const b=el(doc,'button',label);
  b.type='button';b.dataset[key]=value;b.onclick=fn;
  return b;
};
const s=(root,tag,attrs={},text)=>{
  const x=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  Object.entries(attrs).forEach(([k,v])=>x.setAttribute(k,v));
  if(text)x.textContent=text;
  root.append(x);return x;
};

function crossSection(svg, site, reflectance) {
  svg.replaceChildren();
  const data=reliefProfile(site), y=val=>193-(val+.015)/.043*154;
  const x=i=>66+502*(i/(data.length-1));
  const path=(val, scale)=>data.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+','+scale(v[val]).toFixed(2)).join(' ');
  s(svg,'rect',{x:0,y:0,width:604,height:258,rx:12,fill:'#091520'});
  const grid=s(svg,'g',{fill:'#99b7c9','font-size':11});
  for(const v of [-.01,0,.01,.02]){
    const a=y(v);
    s(grid,'path',{d:`M66 ${a}H568`,stroke:v?'#213548':'#527486','stroke-dasharray':v?'2 6':'none'});
    s(grid,'text',{x:53,y:a+4,'text-anchor':'end'},v===0?'0':v.toFixed(2));
  }
  s(grid,'path',{d:'M66 35V194H568',stroke:'#6d8b9c',fill:'none'});
  s(grid,'text',{x:66,y:24},'相对底面高度 / R');
  s(grid,'text',{x:317,y:229,'text-anchor':'middle'},'模型横向取样坐标  −0.18 → +0.18');
  const hp=path('altitude',y);
  s(svg,'path',{d:hp+' L568,193 H66Z',fill:'#214357','fill-opacity':.8});
  s(svg,'path',{d:hp,fill:'none',stroke:'#bde8f6','stroke-width':2.3});
  if(reflectance){
    const rp=path('albedo',v=>196-v*153);
    s(svg,'path',{d:rp,fill:'none',stroke:'#e4ba83','stroke-dasharray':'4 5','stroke-width':1.8});
    s(svg,'text',{x:565,y:24,fill:'#e4ba83','text-anchor':'end','font-size':11},'虚线：反照率 0–1（独立尺度）');
  }
}

const profile=createObservationShell({
  id:ECHO_I,label:'冰脊剖面',matches:(sys,id)=>sys===SYSTEM&&id===ECHO_I,
  render({doc,dialog,body,heading,eyebrow}){
    eyebrow.textContent='ATLAS DRIFT / ECHO I / 虚构天然卫星';
    heading.textContent='Echo I · 冰脊剖面';
    dialog.style.setProperty('--observation-width','735px');
    dialog.style.setProperty('--observation-accent','#b4d8e8');
    dialog.style.setProperty('--observation-bg','#122230');
    const modal=documentMode.get(doc)?.state;
    const boundary=el(doc,'p',BOUNDARY);boundary.dataset.echoBoundary='1';
    const row=el(doc,'div');row.className='echo-row';
    const plot=s(body,'svg',{role:'img',viewBox:'0 0 604 258','data-echo-profile':'1'});
    const notes=el(doc,'p');notes.dataset.echoProfileNote='1';notes.setAttribute('aria-live','polite');
    const footer=el(doc,'footer','实测类比：');
    SOURCES.forEach(([text,url],i)=>{
      if(i)footer.append(' · ');
      const a=el(doc,'a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';footer.append(a);
    });
    let site=modal?.site??'twins', albedo=false;
    const paint=()=>{
      plot.dataset.echoSection=site;
      plot.setAttribute('aria-label',SECTIONS[site].label+'，取样自原生地形');
      crossSection(plot,site,albedo);
      notes.textContent=SECTIONS[site].description+'　纵轴单位为虚构半径 R；局部起伏有艺术夸张。';
      row.querySelectorAll('[data-echo-profile-site]').forEach(a=>a.setAttribute('aria-pressed',String(a.dataset.echoProfileSite===site)));
      row.querySelector('[data-echo-profile-albedo]').setAttribute('aria-pressed',String(albedo));
    };
    for(const [key,section] of Object.entries(SECTIONS)){
      row.append(btn(doc,section.label,'echoProfileSite',key,()=>{site=key;paint();}));
    }
    row.append(btn(doc,'叠加反照率','echoProfileAlbedo','1',()=>{albedo=!albedo;paint();}));
    body.prepend(boundary,row);body.append(notes,footer);paint();
  },
});

const overlays=new WeakMap(), documentMode=new WeakMap();
function installStyles(doc) {
  if(doc.getElementById('echo-i-style'))return;
  const css=el(doc,'style',`
    [data-echo-orbit]{position:absolute;left:16px;bottom:max(155px,env(safe-area-inset-bottom));width:min(560px,calc(100% - 32px));z-index:7;color:#e8f2f6;background:#101f2de8;border:1px solid #708e9d;border-radius:10px;padding:8px 10px;font:12px/1.4 system-ui;pointer-events:auto}
    [data-echo-orbit] strong{font-size:14px;letter-spacing:.025em}
    .echo-row{display:flex;gap:5px;flex-wrap:wrap;margin:5px 0}
    [data-echo-orbit] button{min-height:36px;padding:3px 8px;color:inherit;background:#193548;border:1px solid #658696;border-radius:6px}
    [data-echo-orbit] button[aria-pressed=true]{border-color:#c5e2eb;background:#335869}
    [data-echo-orbit] button:focus-visible{outline:2px solid white;outline-offset:1px}
    [data-echo-orbit] output{display:block;color:#bfe5ef}
    [data-echo-orbit] small{color:#b4c4cf}
    #app:is(.hud-hidden,.clean-view,.warp-active) [data-echo-orbit]{display:none}
    [data-atlas-observation-panel="smirror-i"]::backdrop{background:#0a16238f}
    [data-atlas-observation-panel="smirror-i"] svg{width:100%;display:block}
    [data-atlas-observation-panel="smirror-i"] footer{font-size:12px;color:#bdd3df}
    [data-echo-boundary]{border-left:2px solid #6e9eb2;padding:5px 9px;background:#0e1b28;margin:9px 0;color:#d7ecf6}
    @media(max-width:560px){[data-echo-orbit]{left:10px;bottom:calc(201px + env(safe-area-inset-bottom));width:calc(100% - 20px)}}
    @media(max-height:550px){[data-echo-orbit]{bottom:94px}}
  `);
  css.id='echo-i-style';doc.head.append(css);
}

export function syncEchoOrbit(app, primary, stage, reset, wake){
  if(!app)return;
  const doc=app.ownerDocument, old=overlays.get(app);
  const match=primary?.userData?.echoI===ECHO_I&&stage?.primary===primary&&stage.echoI;
  if(!match){
    if(old){old.panel.remove();overlays.delete(app);documentMode.delete(doc);}
    profile(app,null,null,reset);
    return;
  }
  profile(app,SYSTEM,ECHO_I,reset);
  if(old?.stage===stage)return;
  old?.panel.remove();
  const state=stage.echoI;
  const panel=el(doc,'aside');panel.dataset.echoOrbit=ECHO_I;
  panel.setAttribute('aria-label','Echo I 原生近轨地形对照');
  const title=el(doc,'strong','Echo I · 冰痕交切');
  const line=el(doc,'div');line.className='echo-row';
  const out=el(doc,'output');out.dataset.echoMode='1';out.setAttribute('aria-live','polite');
  const limits=el(doc,'small','虚构卫星 · 同一表面，切换镜头与照明。实拍类比见冰脊剖面。');
  panel.append(title,line,out,limits);
  panel.addEventListener('keydown',e=>{
    if([' ','Enter'].includes(e.key)&&e.target?.tagName==='BUTTON')e.stopPropagation();
  });
  const read=()=>{
    for(const b of line.children){
      const current=b.dataset.echoLight?same(b.dataset.echoLight,state.compare)
        : b.dataset.echoLens?same(b.dataset.echoLens,state.lens)
        : same(b.dataset.echoSite,state.site)&&state.lens==='detail';
      b.setAttribute('aria-pressed',String(current));
    }
    out.textContent=(state.lens==='wide'?'广角 · 原生卫星与母星':SECTIONS[state.site].label)+' · '+lightNotes[state.compare];
  };
  const apply=(view,light,site)=>{reset?.();state.apply(view,light,site);read();wake?.();};
  const same=(a,b)=>a===b;
  line.append(btn(doc,'广角 / 复位','echoLens','wide',()=>apply('wide','natural','twins')));
  for(const [key,section] of Object.entries(SECTIONS)){
    line.append(btn(doc,section.label,'echoSite',key,()=>apply('detail',state.compare,key)));
  }
  for(const [key,name] of Object.entries(lightNames)){
    line.append(btn(doc,name,'echoLight',key,()=>apply(state.lens,key,state.site)));
  }
  installStyles(doc);read();
  overlays.set(app,{stage,panel});documentMode.set(doc,{state});app.append(panel);
}
