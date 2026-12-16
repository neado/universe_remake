import { STAR_SYSTEMS_CATALOG } from '../../data/star-systems-catalog.js';
import { createObservationShell } from '../_shared/shell.js';

const fictionalPlanet = STAR_SYSTEMS_CATALOG.find(s => s.id === 'carina').planets.find(p => p.id === 'carina-f');
export const orbit = Object.freeze({ aKm: fictionalPlanet.semiMajorAxisKm, e: fictionalPlanet.orbitElements.eccentricity });
export const sources = Object.freeze({
  kepler: 'https://science.nasa.gov/solar-system/orbits-and-keplers-laws/',
  flux: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter6-1/',
  comparison: 'https://science.nasa.gov/missions/webb/nasas-webb-catches-exoplanet-getting-roasted/',
});
const tau = 2*Math.PI;
const bound = (v, min, max) => Math.max(min, Math.min(max, v));
export function sampleOrbit(phase, e=orbit.e) {
  const M = tau*bound(Number.isFinite(phase)?phase:0,0,1);
  let E = M;
  for(let i=0;i<10;i++){
    const delta = (E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
    E -= delta;
    if(Math.abs(delta)<1e-12)break;
  }
  const x = Math.cos(E)-e, y = Math.sqrt(1-e*e)*Math.sin(E);
  const r = 1-e*Math.cos(E);
  return { M,E,x,y,r,v:Math.sqrt(2/r-1),flux:1/(r*r),swept:(E-e*Math.sin(E))/tau };
}
export function phaseAtAngle(fraction,e=orbit.e){
  if(fraction===1)return 1;
  const angle=bound(fraction,0,1)*tau;
  const signed=Math.atan2(Math.sqrt(1-e*e)*Math.sin(angle),e+Math.cos(angle));
  const E=signed<0?signed+tau:signed;
  return (E-e*Math.sin(E))/tau;
}
export function shares(e=orbit.e) {
  // r=a crossings are at E=±π/2. F dt ∝ dν with fixed luminosity and Kepler area law.
  // For e=0 these numbers represent equal half-planes, not "distance below a".
  return { time: .5-e/Math.PI, incident: Math.acos(-e)/Math.PI };
}

const boundary = 'Carina f 与主星均为游戏虚构，不是海山二（η Carinae）。真实类比是 Webb 观测的 HD 80606 b；这里是游戏轨道的双体模型，通量只指几何入射，不是温度、气候或实测。';
const percentage = value => (value*100).toFixed(1)+'%';
const fixed = value => Number(value).toFixed(2);
const encode = point => point.map(n=>n.toFixed(2)).join(' ');
const draw = (samples, project) => samples.map((a,i)=>(i?'L':'M')+encode(project(a))).join('');
const sequence = n => Array.from({length:n+1},(_,i)=>i/n);
const sky = Array.from({length:37},(_,i)=>{
  const x=16+(i*137.513)%396, y=10+(i*91.023)%279;
  return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(i%8===0?'1.1':'.6')+'" fill="#abe0fa" opacity="'+(i%8===0?'.28':'.12')+'"/>';
}).join('');
const projection = a => [212+126*(a.x+orbit.e*.18),152-126*a.y];
const star = projection({x:0,y:0}), focus = encode(star);
function orbitMarkup(at,e,markers){
  const samples=sequence(100).map(t=>sampleOrbit(t,e));
  const points=sequence(8).map(t=>sampleOrbit(markers==='angle'?phaseAtAngle(t,e):t,e));
  const selected=markers==='time'?Math.min(7,Math.floor(at.M/tau*8)):
    Math.min(7,Math.floor(((Math.atan2(at.y,at.x)+tau)%tau)/tau*8));
  const markStart=markers==='time'?selected/8:phaseAtAngle(selected/8,e);
  const markEnd=markers==='time'?(selected+1)/8:phaseAtAngle((selected+1)/8,e);
  const slice=sequence(38).map(t=>sampleOrbit(markStart+(markEnd-markStart)*t,e)).map(p=>'L'+encode(projection(p))).join('');
  const [px,py]=projection(at);
  const [perix]=projection(points[0]), [apox]=projection(points[4]);
  const reference=draw(sequence(64).map(t=>sampleOrbit(t,0)),projection);
  return `<defs>
   <radialGradient id="carina-f-star"><stop stop-color="#fff4af"/><stop offset=".19" stop-color="#f9d992" stop-opacity=".86"/><stop offset=".45" stop-color="#edbc6f" stop-opacity=".29"/><stop offset="1" stop-color="#efb871" stop-opacity="0"/></radialGradient>
   <radialGradient id="carina-f-body"><stop stop-color="#e7f7ff"/><stop offset=".45" stop-color="#80b8de"/><stop offset="1" stop-color="#204c82"/></radialGradient>
   <linearGradient id="carina-f-track"><stop stop-color="#7ec9f1"/><stop offset=".64" stop-color="#a0b6db"/><stop offset="1" stop-color="#f9c377"/></linearGradient>
  </defs>
  ${sky}
  <path d="M33 152H395 M${star[0]} 23V278" stroke="#64778f" stroke-dasharray="2 5" opacity=".53"/>
  ${e>0?`<path d="${reference}" fill="none" stroke="#748397" stroke-dasharray="2 5" opacity=".5"/>`:''}
  <path d="M${focus}${slice}Z" fill="#dfad69" fill-opacity=".23" stroke="#eabf78" stroke-opacity=".56"/>
  <path d="${draw(samples,projection)}" fill="none" stroke="url(#carina-f-track)" stroke-width="2"/>
  ${points.slice(0,8).map(a=>{
    const [x,y]=projection(a);return `<circle cx="${x}" cy="${y}" r="3" fill="#b0ddec" stroke="#0e1c2c" stroke-width="1.1"/>`;
  }).join('')}
  <path d="M${focus} L${encode([px,py])}" stroke="#ffd48e" stroke-width="2" opacity=".87"/>
  <circle cx="${star[0]}" cy="${star[1]}" r="22" fill="url(#carina-f-star)"/>
  <circle cx="${star[0]}" cy="${star[1]}" r="5.2" fill="#fff1c5"/>
  <circle cx="${px}" cy="${py}" r="11" fill="#25416a" stroke="#9cd4ff" stroke-width="1" opacity=".86"/>
  <circle cx="${px-1}" cy="${py-1}" r="6.3" fill="url(#carina-f-body)"/>
  <text x="${perix+13}" y="152" fill="#ffd48d" dominant-baseline="central">${e?'近星点':'起点'}</text>
  <text x="${apox-13}" y="152" fill="#a5d8ff" text-anchor="end" dominant-baseline="central">${e?'远星点':'半周'}</text>
  <text x="14" y="16" fill="#b8d3e6">${e?'轨道面俯视｜虚线：同 a 圆轨':'圆轨对照｜保持 a 和光度'}</text>`;
}
const chartCol={r:'#89caef',v:'#8be1c7',flux:'#f6c777'};
const chartAtX=t=>43+251*t;
const chartAtY=v=>213-(v-.45)*(174/1.70);
function graphMarkup(at,phase,e){
  const samples=sequence(100).map(t=>[t,sampleOrbit(t,e)]);
  const x=chartAtX(phase);
  return `<text x="15" y="18" fill="#b8d3e6">一周变化｜以 r=a 时的量为 1</text>
    ${[.5,1,1.5,2].map(v=>`<path d="M43 ${chartAtY(v)}H294" stroke="#71899f" opacity="${v===1?.5:.22}" stroke-dasharray="2 3"/><text x="37" y="${chartAtY(v)}" text-anchor="end" dominant-baseline="central" fill="#b3c8d7">${v.toFixed(1)}</text>`).join('')}
    ${[0,.25,.5,.75,1].map(v=>`<path d="M${chartAtX(v)} 44V217" stroke="#8194ac" opacity=".19"/><text x="${chartAtX(v)}" y="234" text-anchor="middle" fill="#a7bece">${v*100}%</text>`).join('')}
    ${Object.keys(chartCol).map((k,i)=>`<path d="${draw(samples,([t,a])=>[chartAtX(t),chartAtY(a[k])])}" fill="none" stroke="${chartCol[k]}" stroke-width="2.2" ${i===1?'stroke-dasharray="5 3"':i===0?'stroke-dasharray="1 3"':''}/>`).join('')}
    <path d="M${x} 36V217" stroke="#edf8fd" stroke-opacity=".85" stroke-width="1"/>
    ${Object.keys(chartCol).map(k=>`<circle cx="${x}" cy="${chartAtY(at[k])}" r="3.8" fill="${chartCol[k]}" stroke="#1a2432"/>`).join('')}
    <text x="43" y="260" fill="${chartCol.r}">··· 距离</text>
    <text x="122" y="260" fill="${chartCol.v}">– – 速度</text>
    <text x="212" y="260" fill="${chartCol.flux}">─ 入射通量</text>`;
}
function el(doc,tag,text='',attrs={}){
  const node=doc.createElement(tag);
  node.textContent=text;
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  return node;
}
function svg(doc,vb,label,data){
  const e=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  e.setAttribute('viewBox',vb);e.setAttribute('role','img');e.setAttribute('aria-label',label);
  e.setAttribute('data-carina-f-graphic',data);return e;
}

const css=`
[data-atlas-observation-panel=carina-f] .cf-scope{padding:7px 9px;color:#d3e8f7;background:#24384c85;border-left:2px solid #edc581;border-radius:2px;margin:9px 0;font-size:12px}
[data-atlas-observation-panel=carina-f] .cf-grid{display:grid;gap:7px;grid-template-columns:minmax(0,1.34fr) minmax(0,1fr);margin-bottom:8px}
[data-atlas-observation-panel=carina-f] .cf-grid svg{width:100%;height:auto;display:block;box-sizing:border-box;color:#d5eef7;font:11.5px system-ui,sans-serif;border-radius:9px;border:1px solid #365777;background:radial-gradient(ellipse at 54% 51%,#1d2d47,#0a1528 80%)}
[data-atlas-observation-panel=carina-f] .cf-read{display:flex;gap:3px 13px;flex-wrap:wrap;padding:6px 8px;border:1px solid #365777;border-radius:7px;font-size:12px;font-variant-numeric:tabular-nums;background:#101b2b}
[data-atlas-observation-panel=carina-f] .cf-read b{color:#f7cf8d}
[data-atlas-observation-panel=carina-f] .cf-controls{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin:7px 0}
[data-atlas-observation-panel=carina-f] .cf-controls button{font-size:12px;min-height:37px;padding:4px 7px}
[data-atlas-observation-panel=carina-f] .cf-duty{margin:8px 0 3px;background:#111f31;border:1px solid #365777;border-radius:7px;padding:7px 8px;color:#cfe3ef;font-size:12px}
[data-atlas-observation-panel=carina-f] .cf-bars{display:grid;grid-template-columns:auto 1fr;column-gap:10px;row-gap:3px;align-items:center}
[data-atlas-observation-panel=carina-f] .cf-bar{height:6px;width:100%;border-radius:5px;background:#263e51;overflow:hidden;margin-top:3px}
[data-atlas-observation-panel=carina-f] .cf-fill{display:block;height:100%;background:#91c9f6}
[data-atlas-observation-panel=carina-f] .cf-fill-energy{background:#f5c179}
[data-atlas-observation-panel=carina-f] .cf-range{display:grid;grid-template-columns:auto 1fr;gap:9px;align-items:center;font-size:12px}
[data-atlas-observation-panel=carina-f] .cf-range input{width:100%;min-width:0;margin:0}
[data-atlas-observation-panel=carina-f] footer{font-size:11px;color:#b0c9dc;margin-top:5px}
@media(max-width:620px){[data-atlas-observation-panel=carina-f] .cf-grid{grid-template-columns:1fr}[data-atlas-observation-panel=carina-f] .cf-grid svg{max-height:228px}}
`;
export const syncCarinaFObservation=createObservationShell({
  id:'carina-f',label:'Carina f · 等时轨道尺',
  matches:(systemId, targetId)=>systemId==='carina' && targetId==='carina-f',
  render({doc,dialog,body,heading,eyebrow}){
    eyebrow.textContent='CARINA F  /  ORBITAL DOSIMETER';
    heading.textContent='为什么近星不等于久晒？';
    dialog.style.setProperty('--observation-width','812px');
    dialog.style.setProperty('--observation-accent','#a5d6ee');
    const scope=el(doc,'p',boundary,{class:'cf-scope','data-carina-f-boundary':''});
    const duo=el(doc,'div','',{class:'cf-grid'});
    const map=svg(doc,'0 0 420 292','轨道面：等时间或等角度标点，以及当前行星和星光距离','orbit');
    const chart=svg(doc,'0 0 314 275','随公转时间变化的距离、速度、入射几何通量','phase');
    duo.append(map,chart);
    const read=el(doc,'output','',{role:'status',class:'cf-read','data-carina-f-read':''});
    const controls=el(doc,'div','',{class:'cf-controls',role:'group','aria-label':'轨道模型与标点'});
    const mk=(parent,label,type,value)=>{
      const b=el(doc,'button',label,{type:'button',['data-carina-f-'+type]:value});parent.append(b);return b;
    };
    const eccentric=mk(controls,'设定椭圆','shape','elliptic');
    const round=mk(controls,'同半长轴圆轨','shape','circle');
    const time=mk(controls,'等时点','markers','time');
    const angle=mk(controls,'等角点','markers','angle');
    const peri=mk(controls,'近星点','phase','near');
    const far=mk(controls,'远星点','phase','far');
    const range=el(doc,'input','',{type:'range',min:'0',max:'1000',value:'0',step:'1','data-carina-f-phase-range':''});
    const label=el(doc,'label','公转进度',{class:'cf-range'});
    label.append(range);
    const duty=el(doc,'div','',{class:'cf-duty','data-carina-f-duty':''});
    const explained=el(doc,'div'), bars=el(doc,'div','',{class:'cf-bars'});
    const addBar=(name,energy)=>{
      const text=el(doc,'span',name);const bar=el(doc,'div','',{class:'cf-bar'});
      const fill=el(doc,'span','',{class:'cf-fill'+(energy?' cf-fill-energy':'')});
      bar.append(fill);bars.append(text,bar);return [text,fill];
    };
    const timeBar=addBar('时间',false), energyBar=addBar('累计入射',true);
    duty.append(explained,bars);
    const foot=el(doc,'footer','固定光度。通量不含反照率、热惯性、自转轴倾角或气候。｜');
    [['NASA 开普勒',sources.kepler],['NASA 平方反比',sources.flux],['Webb 真实类比',sources.comparison]].forEach(([label,href],i)=>{
      if(i)foot.append(doc.createTextNode(' · '));
      foot.append(el(doc,'a',label,{href,rel:'noopener noreferrer',target:'_blank'}));
    });
    let shape='elliptic', markers='time';
    const redraw=()=>{
      const phase=Number(range.value)/1000, e=shape==='elliptic'?orbit.e:0;
      const p=sampleOrbit(phase,e), share=shares(e);
      map.innerHTML=orbitMarkup(p,e,markers);
      chart.innerHTML=graphMarkup(p,phase,e);
      read.replaceChildren(el(doc,'b','进度 '+percentage(phase)),el(doc,'span','星距 '+fixed(p.r)+' a · '+fixed(p.r*orbit.aKm/1e9)+' 十亿 km'),
        el(doc,'span','速度 '+fixed(p.v)+'×'),el(doc,'span','几何通量 '+fixed(p.flux)+'×'),el(doc,'span','e='+e.toFixed(2)));
      dialog.dataset.carinaFState=shape+':'+markers+':'+range.value;
      const explainMarks = markers==='time'?'相邻点各隔 1/8 周期，近星点之间拉得更开。':'相邻点固定差 45°，经过近星扇区更快。';
      explained.textContent=(e?'星距小于 a 的半轨段分配':'圆轨星距始终为 a；取相对两片半平面作等分')+'。'+(e?explainMarks:'');
      timeBar[0].textContent='时间 '+percentage(share.time);
      energyBar[0].textContent='累计入射 '+percentage(share.incident);
      timeBar[1].style.width=percentage(share.time);energyBar[1].style.width=percentage(share.incident);
      eccentric.setAttribute('aria-pressed',String(shape==='elliptic'));round.setAttribute('aria-pressed',String(shape==='circle'));
      time.setAttribute('aria-pressed',String(markers==='time'));angle.setAttribute('aria-pressed',String(markers==='angle'));
      peri.textContent=e?'近星点':'起点';far.textContent=e?'远星点':'半周';
      range.setAttribute('aria-valuetext','自近星点起 '+percentage(phase)+' 周期');
    };
    eccentric.addEventListener('click',()=>{shape='elliptic';redraw();});
    round.addEventListener('click',()=>{shape='circle';redraw();});
    time.addEventListener('click',()=>{markers='time';redraw();});
    angle.addEventListener('click',()=>{markers='angle';redraw();});
    peri.addEventListener('click',()=>{range.value='0';redraw();});
    far.addEventListener('click',()=>{range.value='500';redraw();});
    range.addEventListener('input',redraw);
    body.append(el(doc,'style',css),scope,duo,read,controls,label,duty,foot);
    redraw();
  },
});
