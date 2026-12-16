import { createObservationShell } from '../_shared/shell.js';
import { BOUNDARY, DISTANCES, ELEVATIONS, ID, SYSTEM, NASA_SCAR, NASA_STREAMER, encounter, heliosIdentity, lanePosition, planeProject } from './model.mjs';
import { setHeliosView } from './globe.mjs';

function button(doc,text,key,value){
  const el=doc.createElement('button');
  el.type='button'; el.textContent=text; el.dataset[key]=value;
  return el;
}
function setPressed(buttons,match){
  buttons.forEach(el=>el.setAttribute('aria-pressed',String(match(el))));
}
const palette=['#a3847365','#cf9e79aa','#f4c695b0','#ebad84b0','#ad7f71a8','#85675fa4','#54475cb0'];
const lerp=(a,b,t)=>a+(b-a)*t;
function renderWake(canvas,b,elev,guides){
  const ctx=canvas.getContext('2d');
  const width=canvas.width,height=canvas.height;
  const clear=ctx.createLinearGradient(0,0,width,height);
  clear.addColorStop(0,'#0c1523');clear.addColorStop(.52,'#261921');clear.addColorStop(1,'#10111d');
  ctx.fillStyle=clear;ctx.fillRect(0,0,width,height);
  // Fixed screen frame and colour key; only the encounter and plan projection vary.
  const xy=(x,y)=>{
    const [a,c]=planeProject(x,y,elev);
    return [width*(.045+.91*a),height*(.51+.69*c)];
  };
  function trace(y,bend){
    ctx.beginPath();
    for(let i=0;i<=144;i++){
      const x=i/144;
      const [px,py]=xy(x,bend?lanePosition(x,y,b):y);
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.stroke();
  }
  for(let i=0;i<108;i++){
    const y=-.19+.61*(i/107);
    ctx.lineWidth=i%17===0?1.8:.75;
    ctx.strokeStyle=palette[(i>>2)%palette.length];trace(y,true);
  }
  // Stable grit lives in the same in-plane coordinates, not the screen projection.
  let seed=189242;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let i=0;i<1980;i++){
    const x=rand(),y=lerp(-.19,.42,rand()),k=rand();
    const [px,py]=xy(x,lanePosition(x,y,b));
    ctx.fillStyle=k>.98?'#ffe3b7bd':'#d4ab8958';ctx.fillRect(px,py,k>.96?1.7:.7,k>.96?1.7:.7);
  }
  if(guides){
    ctx.setLineDash([7,5]);ctx.lineWidth=1.65;ctx.strokeStyle='#b9e5efbc';
    trace(-.19,false);trace(.42,false);ctx.setLineDash([]);
  }
  // Moon/path marker is schematic, not its scale or a separate albedo depiction.
  const [mx,my]=xy(.27,-.30-.063*(b-1));
  const g=ctx.createRadialGradient(mx-5,my-4,1,mx,my,16);
  g.addColorStop(0,'#f5d1a9');g.addColorStop(.56,'#96715a');g.addColorStop(1,'#412d28');
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(mx,my,12.4,9.8,-.29,0,Math.PI*2);ctx.fill();
  ctx.lineWidth=1.25;ctx.strokeStyle='#e9bc95';
  ctx.beginPath();ctx.moveTo(mx,my-13);ctx.lineTo(mx,my-29);ctx.lineTo(mx+12,my-42);ctx.lineTo(mx+97,my-42);ctx.stroke();
  ctx.font='600 16px system-ui';ctx.fillStyle='#ffdbaf';ctx.fillText('Helios M1',mx+19,my-50);
  ctx.fillStyle='#f4ccad';ctx.font='500 14px system-ui';ctx.fillText('环面局部 / RING PLANE',width*.051,25);
  ctx.fillStyle='#bcd1df';ctx.fillText('粒子相对流向   →',width*.79,height-14);
}
function render({doc,dialog,body,heading,eyebrow}){
  dialog.style.setProperty('--observation-width','880px');
  dialog.style.setProperty('--observation-accent','#e6b887');
  dialog.style.setProperty('--observation-bg','#171d2b');
  heading.textContent='Helios M1 · 月影之外的环尾迹';
  eyebrow.textContent='近轨观测台 / RING ENCOUNTER';
  const style=doc.createElement('style');
  style.textContent=`
    [data-atlas-observation-panel=dshep-i] .hm-explain{margin:7px 0;line-height:1.45}
    [data-atlas-observation-panel=dshep-i] .hm-tools{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:6px 0}
    [data-atlas-observation-panel=dshep-i] .hm-tools strong{min-width:70px;margin-right:4px;color:#e9b88a}
    [data-atlas-observation-panel=dshep-i] .hm-wake{display:block;width:100%;height:auto;border:1px solid #917365;border-radius:8px}
    [data-atlas-observation-panel=dshep-i] .hm-stat{min-height:25px;display:block;margin-top:6px;color:#ffd79e}
    [data-atlas-observation-panel=dshep-i] .hm-sources{display:flex;gap:16px;flex-wrap:wrap}
  `;
  body.append(style);
  const boundary=doc.createElement('p');boundary.className='hm-explain';boundary.dataset.heliosBoundary='';boundary.textContent=BOUNDARY;
  const canvas=doc.createElement('canvas');canvas.className='hm-wake';canvas.width=896;canvas.height=352;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','不同环面视角与月球过境距离的归一化轨道扰动示意图');
  const stat=doc.createElement('output');stat.className='hm-stat';stat.dataset.heliosReading='';stat.setAttribute('aria-live','polite');
  const tools=(name,buttons)=>{
    const row=doc.createElement('div');row.className='hm-tools';
    const title=doc.createElement('strong');title.textContent=name;row.append(title,...buttons);return row;
  };
  const distances=DISTANCES.map(d=>button(doc,d===1?'最近 · 1×':d+'×','heliosDistance',String(d)));
  const elevations=ELEVATIONS.map(e=>button(doc,e===90?'俯视 · 90°':e===9?'掠视 · 9°':e+'°','heliosElevation',String(e)));
  const guide=button(doc,'未受扰边缘线','heliosGuide','on');
  const method=doc.createElement('p');method.className='hm-explain';
  method.textContent='固定相对速度，用简化直线近掠计算相邻两条粒子带的冲量差。改变视角只压缩环面投影；亮线是示意粒子带，不是亮度或密度测量。';
  const sources=doc.createElement('div');sources.className='hm-sources';
  for(const [href,label] of [[NASA_STREAMER,'NASA · Cassini 环束原图'],[NASA_SCAR,'NASA · Cassini 撞击地形原图']]){
    const a=doc.createElement('a');a.href=href;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';sources.append(a);
  }
  body.append(boundary,canvas,stat,tools('近掠距离',distances),tools('环面仰角',[...elevations,guide]),method,sources);
  let b=1,e=90,g=true;
  const draw=()=>{
    const value=encounter(b);
    setPressed(distances,el=>Number(el.dataset.heliosDistance)===b);
    setPressed(elevations,el=>Number(el.dataset.heliosElevation)===e);
    guide.setAttribute('aria-pressed',String(g));
    renderWake(canvas,b,e,g);
    stat.dataset.contrast=value.contrast.toFixed(8);
    stat.textContent='冲量差 '+(100*value.contrast).toFixed(1)+'%（相对最近一档） · 仰角 '+e+'° '+(e<20?'｜投影压窄，冲量不变':'｜比的是相对偏折，不是亮度');
    dialog.dataset.heliosState=[b,e,g].join(':');
  };
  for(const el of distances)el.addEventListener('click',()=>{b=Number(el.dataset.heliosDistance);draw();});
  for(const el of elevations)el.addEventListener('click',()=>{e=Number(el.dataset.heliosElevation);draw();});
  guide.addEventListener('click',()=>{g=!g;draw();});
  return draw;
}
const syncWake=createObservationShell({id:ID,label:'环尾迹观测',matches:(system,id)=>system===SYSTEM&&id===ID,render});
const controls=new WeakMap();
export function syncHeliosObservation(app,system,dest,primary,resetInput,requestFrame){
  const visible=primary?.userData?.heliosI && Boolean(heliosIdentity(system,dest));
  syncWake(app,visible?system.id:null,visible?dest.id:null,resetInput);
  const old=controls.get(app);
  if(old&&(!visible||old.primary!==primary)){old.panel.remove();controls.delete(app);}
  if(!visible||controls.has(app))return;
  const doc=app.ownerDocument,panel=doc.createElement('section'),style=doc.createElement('style');
  panel.dataset.heliosGlobe='';
  panel.setAttribute('aria-label','Helios M1 · 撞击地形');
  style.textContent=`
    [data-helios-globe]{position:absolute;z-index:6;bottom:153px;left:16px;display:flex;gap:5px;
      flex-wrap:wrap;justify-content:center;width:max-content;max-width:95%;padding:5px;background:#111720e5;border:1px solid #6d574b;border-radius:8px}
    [data-helios-globe] button{background:#211e27;color:#ffeee1;border:1px solid #806554;padding:4px 8px;border-radius:5px;min-height:35px;touch-action:manipulation}
    [data-helios-globe] button[aria-pressed=true]{background:#5e3d30;border-color:#edb386}
    #app:is(.hud-hidden,.clean-view,.warp-active) [data-helios-globe]{display:none}
    @media(max-width:520px){[data-helios-globe]{bottom:calc(202px + env(safe-area-inset-bottom));left:10px;max-width:85%}[data-helios-globe] button{min-height:44px;padding:4px 5px}}
  `;
  const poses=[['裂壁正面','ridge'],['偏转坑面','scar'],['背面','far']].map(([name,key])=>button(doc,name,'heliosPose',key));
  const lights=[['自然光','natural'],['灰阶掠光','rake']].map(([name,key])=>button(doc,name,'heliosLight',key));
  let pose='ridge',light='natural';
  const draw=()=>{
    setHeliosView(primary,pose,light);
    setPressed(poses,el=>el.dataset.heliosPose===pose);
    setPressed(lights,el=>el.dataset.heliosLight===light);
    requestFrame?.();
  };
  panel.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter') e.stopPropagation();});
  for(const el of poses)el.addEventListener('click',()=>{pose=el.dataset.heliosPose;draw();});
  for(const el of lights)el.addEventListener('click',()=>{light=el.dataset.heliosLight;draw();});
  panel.append(style,...poses,...lights);app.append(panel);controls.set(app,{panel,primary});draw();
}
