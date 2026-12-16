import {createObservationShell} from '../_shared/shell.js';
import {CROWN_FROST_ID as ID,CROWN_FROST_SYSTEM as SYSTEM,CROWN_FROST_BOUNDARY as BOUNDARY,
 CROWN_FROST_LABELS as LABELS,CROWN_FROST_LATS as LATS,CROWN_FROST_SOURCES as SOURCES,modeledArea,frostMargin} from './frost.js';

const roots=new WeakMap(), docs=new WeakMap();
const views={wide:'远望 / 复位',fringe:'霜缘近察',pole:'极区俯看'};
function el(doc,tag,text){
 const x=doc.createElement(tag);if(text)x.textContent=text;return x;
}
function control(doc,name,key,value,apply){
 const x=el(doc,'button',name);x.type='button';x.dataset[key]=value;x.onclick=apply;return x;
}
function svg(parent,tag,a,text){
 const s=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(a))s.setAttribute(k,v);
 if(text)s.textContent=text;
 parent.append(s);return s;
}
function plotPolar(svgRoot,cut){
 const c={x:202,y:123,r:92};
 svgRoot.replaceChildren();
 svg(svgRoot,'rect',{x:0,y:0,width:432,height:252,rx:9,fill:'#091620'});
 const grid=svg(svgRoot,'g',{fill:'none',stroke:'#4b6574','stroke-width':1});
 for(const r of [23,46,69,92])svg(grid,'circle',{cx:c.x,cy:c.y,r,opacity:r===92?.93:.37});
 for(let i=0;i<8;i++){
  const lon=i*Math.PI/4;
  svg(grid,'line',{x1:c.x,y1:c.y,x2:c.x+Math.sin(lon)*92,y2:c.y-Math.cos(lon)*92,opacity:.37});
 }
 const d=Array.from({length:128},(_,i)=>{
  const lon=i/128*Math.PI*2, rad=92*(90-frostMargin(cut,lon))/90;
  return (i?'L':'M')+(c.x+Math.sin(lon)*rad).toFixed(2)+','+(c.y-Math.cos(lon)*rad).toFixed(2);
 }).join('')+'Z';
 svg(svgRoot,'path',{d,fill:'#7cc2cd','fill-opacity':.28,stroke:'#b1e0e4','stroke-width':1.7});
 svg(svgRoot,'circle',{cx:c.x,cy:c.y,r:3,fill:'#e1edf0'});
 svg(svgRoot,'text',{x:c.x,y:140,fill:'#d5e6eb','font-size':11,'text-anchor':'middle'},'模型北极');
 svg(svgRoot,'text',{x:16,y:23,fill:'#d5e6eb','font-size':13},'霜缘极投影示意');
 svg(svgRoot,'text',{x:325,y:125,fill:'#a9c6d3','font-size':12},'赤道');
 svg(svgRoot,'text',{x:16,y:234,fill:'#a9c6d3','font-size':12},'轮廓为假设边界，不是地形高程');
}

const syncModal=createObservationShell({
 id:ID,label:'霜缘覆盖实验',matches:(sys,id)=>sys===SYSTEM&&id===ID,
 render({doc,dialog,body,heading,eyebrow}){
  heading.textContent='Sanctum II · 霜缘覆盖实验';
  eyebrow.textContent='ATLAS DRIFT / SANCTUM II / 游戏设定';
  dialog.style.setProperty('--observation-width','690px');
  dialog.style.setProperty('--observation-accent','#b7dfe8');
  dialog.style.setProperty('--observation-bg','#112630');
  const boundary=el(doc,'p',BOUNDARY);boundary.dataset.crownFrostBoundary='1';
  const buttons=el(doc,'div');buttons.className='crown-frost-row';
  const slider=el(doc,'input');slider.type='range';slider.min=2;slider.max=70;slider.step=1;
  slider.value=String(LATS[docs.get(doc)?.coat]??LATS.balanced);slider.dataset.crownFrostSlider='1';
  const label=el(doc,'label','模型名义霜界');
  label.append(slider);
  const chart=svg(body,'svg',{viewBox:'0 0 432 252',role:'img','aria-label':'虚构冰盖的北极投影'});
  const reading=el(doc,'output');reading.dataset.crownFrostArea='1';reading.setAttribute('aria-live','polite');
  const note=el(doc,'p','面积按名义霜界和整个球面计算，不是相机看到的亮面比例。只比较霜层覆盖；坑壁地形不变，不推算物质迁移。');
  const footer=el(doc,'footer','实测类比（海卫一）：');
  SOURCES.forEach(([name,url],i)=>{
   if(i)footer.append(' · ');
   const a=el(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';footer.append(a);
  });
  const refresh=()=>{
   const value=Number(slider.value);
   reading.textContent='名义北纬 '+value+'° ｜ 约 '+(modeledArea(value)*100).toFixed(1)+'% 全球表面';
   for(const b of buttons.children)b.setAttribute('aria-pressed',String(value===LATS[b.dataset.crownFrostPreset]));
   chart.dataset.crownFrostLatitude=String(value);plotPolar(chart,value);
  };
  for(const [k,lat] of Object.entries(LATS)){
   buttons.append(control(doc,LABELS[k],'crownFrostPreset',k,()=>{slider.value=String(lat);refresh();}));
  }
  slider.addEventListener('input',refresh);
  body.prepend(boundary,buttons,label,reading);body.append(note,footer);refresh();
 }
});

function style(doc){
 if(doc.getElementById('crown-frost-style'))return;
 const x=el(doc,'style',`
   [data-scrown-ii-controls]{position:absolute;left:16px;bottom:max(153px,env(safe-area-inset-bottom));width:min(570px,calc(100% - 32px));z-index:7;color:#e8f4f6;background:#101f2be8;border:1px solid #89a5aa;border-radius:9px;padding:7px 10px;font:12px/1.4 system-ui;pointer-events:auto}
   [data-scrown-ii-controls] button{font:inherit;color:inherit;min-height:36px;background:#173642;border:1px solid #78969f;border-radius:6px;padding:3px 8px}
   [data-scrown-ii-controls] button[aria-pressed=true]{background:#3b626c;border-color:#c4f0f3}
   [data-scrown-ii-controls] button:focus-visible{outline:2px solid white;outline-offset:1px}
   [data-scrown-ii-controls] small{font-size:12px;color:#bbd1da}
   .crown-frost-row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
   [data-crown-frost-mode],[data-crown-frost-area]{display:block;color:#bee5e8;font-weight:600}
   #app:is(.hud-hidden,.clean-view,.warp-active) [data-scrown-ii-controls]{display:none}
   [data-atlas-observation-panel="scrown-ii"]::backdrop{background:#05121a99}
   [data-atlas-observation-panel="scrown-ii"] svg{width:100%;max-height:32vh;margin-top:9px;display:block}
   [data-atlas-observation-panel="scrown-ii"] label{display:flex;flex-wrap:wrap;align-items:center;gap:10px;color:#d2e8eb}
   [data-atlas-observation-panel="scrown-ii"] input{flex:1 1 170px}
   [data-crown-frost-boundary]{border-left:2px solid #91c6d1;padding:5px 9px;background:#0a1c27}
   [data-atlas-observation-panel="scrown-ii"] footer{font-size:12px;}
   @media(max-width:560px){[data-scrown-ii-controls]{left:10px;bottom:calc(199px + env(safe-area-inset-bottom));width:calc(100% - 20px)}}
   @media(max-height:515px){[data-scrown-ii-controls]{bottom:96px}}
 `);
 x.id='crown-frost-style';doc.head.append(x);
}
export function syncCrownFrost(app,primary,stage,reset,wake){
 if(!app)return;
 const doc=app.ownerDocument, previous=roots.get(app);
 const lens=primary?.userData?.crownFrost===ID&&stage?.primary===primary&&stage.crownFrostLens;
 if(!lens){
  if(previous){previous.panel.remove();roots.delete(app);docs.delete(doc);}
  syncModal(app,null,null,reset);return;
 }
 syncModal(app,SYSTEM,ID,reset);
 if(previous?.stage===stage)return;
 previous?.panel.remove();
 const panel=el(doc,'aside');panel.dataset.scrownIiControls=ID;
 panel.setAttribute('aria-label','Sanctum II 原生霜界观察');
 const row=el(doc,'div');row.className='crown-frost-row';
 const result=el(doc,'output');result.dataset.crownFrostMode='1';result.setAttribute('aria-live','polite');
 panel.append(el(doc,'strong','Sanctum II · 极区霜幕'),row,result,
  el(doc,'small','虚构卫星 · 霜只改变表面覆层。同一地形可随时对照。'));
 function say(){
  for(const b of row.children){
   b.setAttribute('aria-pressed',String(b.dataset.crownFrostCamera
    ? b.dataset.crownFrostCamera===lens.mode : b.dataset.crownFrostCoat===lens.coat));
  }
  result.textContent=views[lens.mode]+' · '+LABELS[lens.coat]+(lens.coat==='bare'?' · 坑壁不变':
    ' · 名义北纬 '+LATS[lens.coat]+'° / 全球 ≈ '+(modeledArea(LATS[lens.coat])*100).toFixed(1)+'%');
 }
 function apply(camera,coat){reset?.();if(lens.set(camera,coat)){say();wake?.();}}
 for(const [k,text] of Object.entries(views)){
  row.append(control(doc,text,'crownFrostCamera',k,()=>apply(k,k==='wide'?'balanced':lens.coat)));
 }
 for(const [k,text] of Object.entries(LABELS)){
  row.append(control(doc,text,'crownFrostCoat',k,()=>apply(lens.mode,k)));
 }
 panel.addEventListener('keydown',e=>{if([' ','Enter'].includes(e.key)&&e.target?.tagName==='BUTTON')e.stopPropagation();});
 style(doc);say();roots.set(app,{stage,panel});docs.set(doc,lens);app.append(panel);
}
