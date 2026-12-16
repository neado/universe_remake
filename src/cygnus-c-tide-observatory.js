// Teaching model for the fictional ocean world; not real Cygnus X-1, an ocean solver, or a clock.
const DEG = Math.PI / 180;
export const CYGNUS_C_TIDE = Object.freeze({
  systemId: 'cygnus-binary', bodyId: 'cygnus-c',
  starA: Object.freeze({mass: 1, distance: 1, angleDeg: -8}),
  starB: Object.freeze({mass: .6, distance: 1, angleDeg: 8}),
  moon: Object.freeze({mass: 2.7e-9, referenceDistance: .0015}),
});
const C = CYGNUS_C_TIDE;
const clamp = (x,min,max) => Math.min(max,Math.max(min,x));
const wrap = (angle,limit=360)=>((angle%limit)+limit)%limit;
export function isCygnusCTideOrbit(systemId,bodyId){
  return systemId===C.systemId && bodyId===C.bodyId;
}
export function tideWeight(mass,distance){
  return Number.isFinite(mass)&&mass>=0&&Number.isFinite(distance)&&distance>0 ? mass/(distance**3) : 0;
}
// Constant offset in the equatorial slice is removed: <P₂(cos λ)>λ = 1/4.
export function quadrupoleLongitude(lon,axis,weight){
  return .75*weight*Math.cos(2*(lon-axis)*DEG);
}
export function cygnusCTideState({angleDeg=0,distanceMultiplier=1,includeMoon=true}={}){
  const angle=clamp(Number.isFinite(angleDeg)?angleDeg:0,0,180);
  const distance=clamp(Number.isFinite(distanceMultiplier)?distanceMultiplier:1,.8,2);
  const a={axis:C.starA.angleDeg,weight:tideWeight(C.starA.mass,C.starA.distance)};
  const b={axis:C.starB.angleDeg,weight:tideWeight(C.starB.mass,C.starB.distance)};
  const vector=({axis,weight})=>[weight*Math.cos(axis*2*DEG),weight*Math.sin(axis*2*DEG)];
  const [ax,ay]=vector(a),[bx,by]=vector(b);
  const sx=ax+bx,sy=ay+by;
  const starAxis=Math.atan2(sy,sx)/(2*DEG);
  const moon={axis:starAxis+angle,weight:tideWeight(C.moon.mass,C.moon.referenceDistance*distance)};
  const [mx,my]=vector(moon),x=sx+(includeMoon?mx:0),y=sy+(includeMoon?my:0);
  const amplitude=Math.hypot(x,y);
  const pair=lon=>quadrupoleLongitude(lon,a.axis,a.weight)+quadrupoleLongitude(lon,b.axis,b.weight);
  const lunar=lon=>quadrupoleLongitude(lon,moon.axis,moon.weight);
  return {angle,distance,includeMoon:Boolean(includeMoon),a,b,moon,starAxis,amplitude,
    mainAxis:amplitude<1e-10?null:wrap(Math.atan2(y,x)/(2*DEG),180),
    starContrast:1.5*Math.hypot(sx,sy),contrast:1.5*amplitude,
    pair,lunar,total:lon=>pair(lon)+(includeMoon?lunar(lon):0)};
}

const palette={ocean:'#165575',wave:'#8cf2fd',starA:'#ffc987',starB:'#a1caef',moon:'#c0b4f2',text:'#e3f5ff',dim:'#9eb8ca',line:'#345c73',crest:'#ffe2a1'};
const LABEL='Cygnus c · 双日潮汐实验';
const BASIS='虚构海星的教学实验；没有观测到这颗行星、海洋或宜居环境。本实验不是 Cygnus X-1 的数据。';
const REF=[
 ['NOAA 地球潮汐','https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html'],
 ['NOAA 大潮与小潮','https://oceanservice.noaa.gov/education/tutorial_tides/tides06_variations.html'],
 ['NASA/JPL 双星轨道类比','https://www.jpl.nasa.gov/news/nasas-kepler-discovery-confirms-first-planet-orbiting-two-stars/'],
 ['Doyle 等 · Kepler-16 b','https://doi.org/10.1126/science.1210923'],
];
const mounts=new WeakMap();
let count=0;
const css=`
.cyg-c-tide-launch{position:fixed;z-index:25;top:105px;left:max(61px,env(safe-area-inset-left));max-width:calc(100vw - 79px);min-height:41px;padding:6px 13px;border:1px solid #69afbc;border-radius:10px;background:#092735ed;color:#e0faff;font:650 13px system-ui;cursor:pointer}
.cyg-c-tide{box-sizing:border-box;width:min(858px,95vw);max-width:95vw;max-height:93dvh;padding:clamp(13px,2.4vw,22px);margin:auto;overflow:auto;overscroll-behavior:contain;border:1px solid #497e99;border-radius:17px;background:#0b1c2a;color:#eaf8ff;box-shadow:0 16px 70px #000b;font:14px/1.45 system-ui}
.cyg-c-tide::backdrop{background:#030d17cc}
.cyg-c-tide header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.cyg-c-tide h2{font-size:clamp(17px,4vw,25px);margin:2px 0}
.cyg-c-tide small,.cyg-c-tide footer{color:#aed0e1}
.cyg-c-tide button{min-height:38px;padding:4px 9px;border-radius:7px;border:1px solid #4b748d;background:#123245;color:#e7f7ff;cursor:pointer}
.cyg-c-tide button[aria-pressed=true]{background:#273645;border-color:#f5ca89;color:#ffe4ae}
.cyg-c-tide :is(button,input,a):focus-visible,.cyg-c-tide-launch:focus-visible{outline:2px solid #ffdfa5;outline-offset:2px}
.cyg-c-boundary{padding:6px 10px;background:#142e43;border-inline-start:2px solid #85c4e5;border-radius:4px}
.cyg-c-tide p{margin:6px 0}
.cyg-c-controls,.cyg-c-views{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px}
.cyg-c-control{display:grid;gap:5px;grid-template-columns:1fr auto;align-items:center;padding:5px 8px;background:#0d2537;border-radius:8px}
.cyg-c-control input{grid-column:1/-1;width:100%;min-width:0;max-width:100%;margin:0;accent-color:#89ecf4}
.cyg-c-tide section{padding:7px 0 0}
.cyg-c-picks{display:flex;flex-wrap:wrap;gap:6px;margin:7px 0}
.cyg-c-tide output{color:#ffe6ab;font-variant-numeric:tabular-nums}
.cyg-c-tide svg{box-sizing:border-box;display:block;width:100%;height:auto;background:#061622;border:1px solid #2d5368;border-radius:10px}
.cyg-c-tide svg text{font-family:system-ui,sans-serif}
.cyg-c-tide footer{margin-top:7px;border-top:1px solid #35576d;padding-top:6px;font-size:12px}
.cyg-c-tide a{color:#abeeff}
@media(max-width:600px){.cyg-c-tide-launch{top:113px;left:max(57px,env(safe-area-inset-left))}.cyg-c-tide-launch,.cyg-c-tide button{min-height:44px}.cyg-c-tide{max-height:91dvh;font-size:13px}.cyg-c-views{grid-template-columns:minmax(0,1fr)}}
`;
function el(doc,tag,words,attrs={}){
  const n=doc.createElement(tag);
  if(tag==='button') n.type='button';
  if(words) n.textContent=words;
  for(const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
  return n;
}
function svg(root,tag,attrs={},words){
  const n=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs)) n.setAttribute(k,typeof v==='number'?v.toFixed(3):v);
  if(words) n.textContent=words;
  root.append(n);
  return n;
}
const txt=(r,x,y,n,col=palette.text,size=12,align='start')=>svg(r,'text',{x,y,fill:col,'font-size':size,'text-anchor':align},n);
const path=(r,d,stroke,extras={})=>svg(r,'path',{d,stroke,fill:'none','stroke-linecap':'round',...extras});
const circ=(r,cx,cy,radius,fill,extras={})=>svg(r,'circle',{cx,cy,r:radius,fill,...extras});
const ll=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
function drawLine(r,pts,stroke,extras={}){
  return path(r,pts.map((p,i)=>(i?'L':'M')+ll(...p)).join(' '),stroke,extras);
}
function drawGlobe(root,state,key){
  root.replaceChildren();
  root.setAttribute('aria-label','虚构赤道海球的潮势双隆起，方向和振幅随设置改变');
  const p=palette,cx=182,cy=126,R=60;
  txt(root,15,23,'01 / 双侧隆起 · 赤道剖面',p.text,15);
  const radial=(a,r)=>[cx+Math.cos(a*DEG)*r,cy-Math.sin(a*DEG)*r];
  const actual=Array.from({length:145},(_,i)=>{const a=i*2.5;return radial(a,R+state.total(a)*12.2);});
  const d=actual.map((q,i)=>(i?'L':'M')+ll(...q)).join(' ')+' Z';
  const defs=svg(root,'defs');
  const g=svg(defs,'radialGradient',{id:key+'-water',cx:'37%',cy:'31%',r:'69%'});
  for(const [offset,fill] of [['0%','#4793aa'],['51%','#225d79'],['87%','#133b56'],['100%','#0a293d']])
    svg(g,'stop',{offset,'stop-color':fill});
  const clip=svg(defs,'clipPath',{id:key+'-clip'});
  path(clip,d,'none',{fill:'black'});
  path(root,d,p.wave,{fill:`url(#${key}-water)`,'stroke-width':2.3});
  const inner=svg(root,'g',{'clip-path':`url(#${key}-clip)`,opacity:.34});
  for(const rr of [17,34,51])
    circ(inner,cx,cy,rr,'none',{stroke:'#9edbe2','stroke-dasharray':'3 4','stroke-width':.8});
  for(let a=0;a<360;a+=30) drawLine(inner,[[cx,cy],radial(a,102)],'#90bcce',{'stroke-width':.7,'stroke-dasharray':'4 5'});
  circ(root,cx,cy,R,'none',{stroke:'#c1d8db','stroke-dasharray':'4 4',opacity:.68});
  if(state.mainAxis!=null){
    const end1=radial(state.mainAxis,R+state.total(state.mainAxis)*12.2);
    const end2=radial(state.mainAxis+180,R+state.total(state.mainAxis+180)*12.2);
    drawLine(root,[end1,end2],p.crest,{'stroke-width':1.1,'stroke-dasharray':'3 6',opacity:.67});
    circ(root,...end1,3.7,p.crest,{stroke:'#1d3345','stroke-width':1});
    circ(root,...end2,3.7,p.crest,{stroke:'#1d3345','stroke-width':1});
  }
  for(const [axis,color,r,active] of [[state.a.axis,p.starA,114,true],[state.b.axis,p.starB,113,true],[state.moon.axis,p.moon,102,state.includeMoon]]){
    const point=radial(axis,r), inside=radial(axis,r-21);
    drawLine(root,[inside,point],color,{'stroke-width':1.2,opacity:active?.76:.30});
    circ(root,...point,5,active?color:'#172738',{stroke:color,'stroke-width':1.1,opacity:active?1:.45});
  }
  const angleInfo=state.mainAxis==null?'赤道隆起轴不明显':`合成隆起轴 ${state.mainAxis.toFixed(1)}° / ${(state.mainAxis+180).toFixed(1)}°`;
  txt(root,15,217,angleInfo,p.crest,13);
  txt(root,15,239,'● A 星',p.starA,12);
  txt(root,89,239,'● B 星',p.starB,12);
  txt(root,165,239,state.includeMoon?'● Swan I':'○ Swan I 已关闭',p.moon,12);
  txt(root,347,239,'┈ 未扰动轮廓',p.dim,11,'end');
}
function drawGraph(root,state){
  root.replaceChildren();
  root.setAttribute('aria-label','赤道相对潮势曲线：双日基线、卫星成分和叠加结果');
  const p=palette,x=39,y=120,w=310,s=24;
  txt(root,15,23,'02 / 赤道相对潮势 · 随经度',p.text,15);
  for(const i of [-2,-1,0,1,2]){
    const yy=y-i*s;
    path(root,`M${x} ${yy}H${x+w}`,p.line,{'stroke-dasharray':i?'3 5':'0'});
    txt(root,x-7,yy+3,(i>0?'+':'')+i,p.dim,10,'end');
  }
  for(const a of [0,90,180,270,360]){
    const xx=x+w*a/360;
    path(root,`M${xx} 61V181`,p.line,{'stroke-dasharray':'2 5'});
    txt(root,xx,194,a+'°',p.dim,10,'middle');
  }
  const plot=(fn,col,extras)=>drawLine(root,Array.from({length:145},(_,i)=>[x+w*i/144,y-s*fn(i*2.5)]),col,extras);
  if(state.includeMoon){
    plot(state.pair,p.starA,{'stroke-width':1.5,'stroke-dasharray':'5 4',opacity:.84});
    plot(state.lunar,p.moon,{'stroke-width':1.4,'stroke-dasharray':'2 4',opacity:.88});
  }
  plot(state.total,p.wave,{'stroke-width':2.5});
  txt(root,15,217,'━ '+(state.includeMoon?'双日 + 卫星':'仅双日'),p.wave,12);
  if(state.includeMoon){
    txt(root,140,217,'┄ 仅双日',p.starA,12);
    txt(root,250,217,'┈ 卫星分量',p.moon,12);
  }
  txt(root,15,239,'去掉赤道平均值之后的模型量 · 不用米',p.dim,11);
}

function addStyle(doc){
  if(!doc.querySelector('style[data-cyg-c-tide]')) doc.head.append(el(doc,'style',css,{'data-cyg-c-tide':''}));
}
function openTide(launcher,resetInput,onClose){
  const doc=launcher.ownerDocument,key='cygtide-'+(++count);
  addStyle(doc);
  resetInput?.();
  const d=el(doc,'dialog','',{class:'cyg-c-tide','aria-labelledby':key+'-label'});
  const header=el(doc,'header'), label=el(doc,'div'), close=el(doc,'button','关闭');
  label.append(el(doc,'small','虚构世界 · 重力潮势实验台'),el(doc,'h2',LABEL,{id:key+'-label'}));
  header.append(label,close);
  const boundary=el(doc,'p',BASIS,{class:'cyg-c-boundary','data-cygtide-boundary':''});
  const controls=el(doc,'div','',{class:'cyg-c-controls'});
  const slider=(n,desc,min,max,step,value)=>{
    const control=el(doc,'div','',{class:'cyg-c-control'});
    const id=key+'-'+n;
    const input=el(doc,'input','',{id,type:'range',min,max,step,value,'data-cygtide-control':n});
    const out=el(doc,'output','',{for:id});
    control.append(el(doc,'label',desc,{for:id}),out,input);
    controls.append(control);
    return {input,out};
  };
  const angle=slider('angle','卫星与双日合成轴夹角',0,180,1,0);
  const dist=slider('distance','卫星距离 / 基准距离',.8,2,.01,1);
  const picks=el(doc,'div','',{class:'cyg-c-picks',role:'group','aria-label':'预设与对照'});
  const phaseBtns=[['同侧 0°',0],['直角 90°',90],['对侧 180°',180]].map(([copy,n])=>{
    const b=el(doc,'button',copy,{'data-cygtide-angle':n});
    picks.append(b);
    return [b,n];
  });
  const far=el(doc,'button','卫星距离加倍',{'data-cygtide-double':''});
  const moon=el(doc,'button','叠加 Swan I',{'data-cygtide-moon':'','aria-pressed':'true'});
  picks.append(far,moon);
  const views=el(doc,'div','',{class:'cyg-c-views'});
  const globe=svg(views,'svg',{viewBox:'0 0 364 252',role:'img'});
  const graph=svg(views,'svg',{viewBox:'0 0 364 252',role:'img'});
  const result=el(doc,'p','',{role:'status','data-cygtide-result':''});
  const inputs=el(doc,'p','设定：质量以 M₀、距离以 d₀ 为单位。A 星 1 / 1，B 星 0.60 / 1；Swan I 为 2.7×10⁻⁹ M₀，基准距离为 0.0015 d₀。贡献 ∝ 质量 ÷ 距离³。',{class:'cyg-c-inputs'});
  const footer=el(doc,'footer');
  footer.append(doc.createTextNode('剖面变形已放大；只比较平衡潮势，不预测潮高、沿岸水流或宜居性。没有海盆、地形、旋转或共振。Kepler-16 b 仅证明行星可环绕两颗星，并不是这颗海星。 · '));
  for(const [title,href] of REF){
    if(footer.lastElementChild) footer.append(doc.createTextNode(' · '));
    footer.append(el(doc,'a',title,{href,target:'_blank',rel:'noopener noreferrer'}));
  }
  let includeMoon=true;
  const render=()=>{
    const state=cygnusCTideState({angleDeg:Number(angle.input.value),distanceMultiplier:Number(dist.input.value),includeMoon});
    angle.out.textContent=state.angle.toFixed(0)+'°';
    dist.out.textContent=state.distance.toFixed(2)+' 倍';
    phaseBtns.forEach(([b,n])=>b.setAttribute('aria-pressed',String(n===state.angle)));
    far.setAttribute('aria-pressed',String(state.distance===2));
    moon.setAttribute('aria-pressed',String(includeMoon));
    drawGlobe(globe,state,key);
    drawGraph(graph,state);
    const ratio=state.contrast/state.starContrast;
    const contribution=1/state.distance**3;
    const relative=state.distance===2?'1/8':contribution.toFixed(3)+' 倍';
    const hint=!includeMoon?'仅双日基线，卫星贡献未计。':state.angle===90?'直角：两组隆起部分抵消，不代表无潮。':
      (state.angle===0||state.angle===180)?'同轴会加强；卫星在背面也会加强另一侧。':'非同轴：隆起的方向与强度一起改变。';
    result.textContent=`峰谷差 ${state.contrast.toFixed(2)}（仅双日 ${state.starContrast.toFixed(2)}；${ratio.toFixed(2)} 倍）。卫星潮势为自身基准的 ${relative}。 ${hint}`;
  };
  angle.input.addEventListener('input',render);
  dist.input.addEventListener('input',render);
  phaseBtns.forEach(([b,n])=>b.addEventListener('click',()=>{angle.input.value=String(n);render();}));
  far.addEventListener('click',()=>{dist.input.value=dist.input.value==='2'?'1':'2';render();});
  moon.addEventListener('click',()=>{includeMoon=!includeMoon;render();});
  close.addEventListener('click',()=>d.close());
  d.addEventListener('keydown',evt=>{
    if(evt.key==='Escape'){
      evt.stopPropagation();
      evt.preventDefault();
      d.close();
    }else if(evt.key!=='Tab')evt.stopPropagation();
  });
  d.addEventListener('keyup',evt=>evt.stopPropagation());
  const observer=doc.defaultView?.MutationObserver?new doc.defaultView.MutationObserver(()=>{
    if(!launcher.isConnected && d.open) d.close();
  }):null;
  d.addEventListener('close',()=>{
    observer?.disconnect();
    d.remove();
    if(launcher.isConnected&&!doc.querySelector('dialog[open]'))launcher.focus({preventScroll:true});
    onClose(d);
  },{once:true});
  d.append(header,boundary,controls,picks,result,views,inputs,footer);
  render();
  doc.body.append(d);
  d.showModal();
  observer?.observe(doc.body,{childList:true,subtree:true});
  return d;
}
export function syncCygnusCTideObservation(app,systemId,bodyId,resetInput){
  if(!app) return;
  const active=isCygnusCTideOrbit(systemId,bodyId);
  const existing=mounts.get(app);
  if(existing){
    if(active) return;
    existing.panel?.close();
    existing.button.remove();
    mounts.delete(app);
  }
  if(!active) return;
  const doc=app.ownerDocument;
  addStyle(doc);
  const button=el(doc,'button','双日潮汐实验',{
    class:'cyg-c-tide-launch','data-cygnus-c-tide':C.bodyId,'aria-haspopup':'dialog',
  });
  const instance={button,panel:null};
  button.addEventListener('keydown',event=>{
    if(event.key===' '||event.key==='Enter')event.stopPropagation();
  });
  button.addEventListener('click',()=>{
    if(!instance.panel?.open) instance.panel=openTide(button,resetInput,closed=>{
      if(instance.panel===closed)instance.panel=null;
    });
  });
  app.append(button);
  mounts.set(app,instance);
}
