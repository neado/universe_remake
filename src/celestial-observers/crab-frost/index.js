// Fictional ice-ring laboratory, motivated by Cassini observations of the real Saturn E ring.
export const FROST=Object.freeze({
  system:'crab-nebula',id:'crab-frost', lambdaBlue:.45, lambdaRed:.65,
  minPhase:156, maxPhase:180, minRadius:1, maxRadius:5, firstRoot:3.8317059702075125,
});
const C=FROST, DEG=Math.PI/180;
const R='https://doi.org/10.1016/j.icarus.2011.09.018';
const NASA='https://science.nasa.gov/resource/in-saturns-shadow/';
const M1='https://science.nasa.gov/missions/webb/the-crab-nebula-seen-in-new-light-by-nasas-webb/';
const TITLE='星云冰晶环星 · 冰环衍射实验';
const BOUND='星云冰晶环星是游戏虚构天体，不是蟹状星云 M1 的已知行星。冰粒、光源、环形与色彩均为示意；曲线不是卡西尼照片或实测。';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function isFrostOrbit(system,id){return system===C.system&&id===C.id;}
const N=96;
const integrand=Array.from({length:N+1},(_,i)=>{
  const t=i*Math.PI/N;
  return [t,Math.sin(t),i===0||i===N?1:i%2?4:2];
});
// J1(x) = (1/pi) * integral_0^pi cos(t - x sin(t)) dt; Simpson weights precomputed.
export function besselJ1(x){
  let sum=0;
  for(const [t,st,w] of integrand)sum+=w*Math.cos(t-x*st);
  return sum/(3*N);
}
export function firstDarkAngle(radius,lambda){
  return Math.asin(clamp(C.firstRoot*lambda/(2*Math.PI*radius),0,1))/DEG;
}
export function frostIntensity(scatterAngle,radius,lambda){
  const x=2*Math.PI*radius/lambda*Math.sin(scatterAngle*DEG);
  return Math.abs(x)<1e-7?1:clamp((2*besselJ1(x)/x)**2,0,1);
}
export function frostState(phase=173,radius=2){
  const a=clamp(Number.isFinite(phase)?phase:173,C.minPhase,C.maxPhase);
  const r=clamp(Number.isFinite(radius)?radius:2,C.minRadius,C.maxRadius);
  const theta=180-a;
  return {phase:a,radius:r,theta,blue:frostIntensity(theta,r,C.lambdaBlue),red:frostIntensity(theta,r,C.lambdaRed),
    darkBlue:firstDarkAngle(r,C.lambdaBlue),darkRed:firstDarkAngle(r,C.lambdaRed)};
}
const P={blue:'#8ddaef',red:'#ffc19c',text:'#e7f9ff',faint:'#9ab4ca',grid:'#365168', gold:'#f5e1b0'};
const css=`
.frost-launch{position:fixed;z-index:25;top:105px;left:max(61px,env(safe-area-inset-left));max-width:calc(100vw - 79px);min-height:42px;padding:6px 12px;border:1px solid #62c5c7;border-radius:10px;background:#0b2834ea;color:#dbfbff;font:650 13px system-ui;cursor:pointer}
.frost-observer{box-sizing:border-box;width:min(870px,95vw);max-width:95vw;max-height:93dvh;padding:clamp(13px,2.5vw,21px);margin:auto;overflow:auto;overscroll-behavior:contain;color:#eafaff;background:#0c1c2c;border:1px solid #578e9d;border-radius:16px;box-shadow:0 0 65px #000b;font:14px/1.45 system-ui}
.frost-observer::backdrop{background:#06121bc9}
.frost-observer header{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
.frost-observer h2{font-size:clamp(17px,4vw,25px);margin:2px 0}
.frost-observer small,.frost-observer footer{color:#b0cdd8}
.frost-boundary{background:#18394b;border-inline-start:2px solid #8fe7e5;padding:6px 10px;border-radius:4px}
.frost-observer p{margin:7px 0}
.frost-picks{display:flex;gap:7px;flex-wrap:wrap;margin:7px 0}
.frost-observer button{min-height:39px;padding:4px 9px;background:#143449;border:1px solid #628497;color:#e3f9ff;border-radius:8px;cursor:pointer}
.frost-observer button[aria-pressed=true]{border-color:#f7d4a1;color:#ffe6b9;background:#3a3944}
.frost-observer :is(button,input,a):focus-visible,.frost-launch:focus-visible{outline:2px solid #ffdfa5;outline-offset:2px}
.frost-controls,.frost-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 10px}
.frost-slider{display:grid;grid-template-columns:1fr auto;align-items:center;gap:5px;background:#132b3e;border-radius:8px;padding:5px 8px}
.frost-slider input{grid-column:1/-1;width:100%;min-width:0;max-width:100%;margin:0;accent-color:#a0f4f5}
.frost-observer output,.frost-observer [role=status]{color:#ffdfaf;font-variant-numeric:tabular-nums}
.frost-observer svg{box-sizing:border-box;width:100%;height:auto;display:block;background:#071522;border:1px solid #345c70;border-radius:10px}
.frost-observer svg text{font-family:system-ui,sans-serif}
.frost-observer a{color:#a7e9f4}
.frost-observer footer{margin-top:6px;padding-top:6px;border-top:1px solid #35586b;font-size:12px}
@media(max-width:620px){.frost-launch{top:113px;left:max(57px,env(safe-area-inset-left))}.frost-observer{max-height:91dvh;font-size:13px}.frost-charts{grid-template-columns:minmax(0,1fr)}.frost-observer button,.frost-launch{min-height:44px}}
`;
function el(doc,tag,msg,attrs={}){
  const n=doc.createElement(tag);if(tag==='button')n.type='button';
  if(msg)n.textContent=msg;
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;
}
function sv(root,tag,attrs={},msg){
  const a=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))a.setAttribute(k,typeof v==='number'?v.toFixed(4):v);
  if(msg)a.textContent=msg;root.append(a);return a;
}
const tx=(a,x,y,m,c=P.text,n=12,t='start')=>sv(a,'text',{x,y,fill:c,'font-size':n,'text-anchor':t},m);
const ln=(r,x,y,x2,y2,stroke,w=1)=>sv(r,'line',{x1:x,y1:y,x2,y2,stroke,'stroke-width':w});
const path=(r,d,stroke,a={})=>sv(r,'path',{d,stroke,fill:'none','stroke-linecap':'round',...a});
function radial(r,key,arr,cx='28%',cy='25%'){
  const grad=sv(sv(r,'defs'),'radialGradient',{id:key,cx,cy,r:'73%'});
  for(const [offset,color,opacity] of arr)sv(grad,'stop',{offset,'stop-color':color,'stop-opacity':opacity});
  return `url(#${key})`;
}
function scene(svg,s,mode,key){
  svg.replaceChildren();svg.setAttribute('aria-label','冰环的示意图，亮度随衍射模型监看波段改变');
  tx(svg,16,23,'01 / 冰环逆光 · 合成示意',P.text,15);
  const cx=182,cy=126;
  // Separate display transfer from the scientific graph: floors and square root are not photometric.
  const gain=(mode==='blue'?s.blue:mode==='red'?s.red:.5*(s.blue+s.red))**.41;
  const tint=mode==='blue'?'#75dbff':mode==='red'?'#ffc6a3':'#9ce6f0';
  const sky=radial(svg,key+'-sky',[['0%','#3c7b8f',.29],['100%','#05141f',0]],'50%','50%');
  sv(svg,'ellipse',{cx,cy,rx:159,ry:86,fill:sky});
  for(let k=0;k<46;k++){
    const x=17+((k*103.17+3)%326), y=39+((k*71.24+19)%168);
    sv(svg,'circle',{cx:x,cy:y,r:k%9===0?1.12:.55,fill:k%4?'#8baec2':'#aacde7',opacity:.18+(k%3)*.10});
  }
  const group=sv(svg,'g',{transform:`rotate(-12 ${cx} ${cy})`});
  const ring=(rx,ry,stroke,weight,op,a=group)=>sv(a,'ellipse',{cx,cy,rx,ry,stroke,'stroke-width':weight,fill:'none',opacity:op});
  for(let i=0;i<22;i++){
    const rr=70+i*3.2;
    ring(rr,rr*.252,tint,i%5===0?2.1:1.1,.018+(0.07+0.22*(1-i/26))*gain);
  }
  for(let i=0;i<15;i++){
    const rr=62.5+i*.87;
    ring(rr,rr*.252,i%4===0?'#b8f7f0':'#719eb2',.62,.13+gain*.4);
  }
  const sphere=radial(svg,key+'-planet',[['0%','#255872',1],['54%','#163447',1],['88%','#0d2331',1],['100%','#2c5063',1]]);
  sv(group,'circle',{cx,cy,r:51,fill:sphere,stroke:tint,'stroke-width':.8,'stroke-opacity':.33+.34*gain});
  const clip=sv(sv(svg,'defs'),'clipPath',{id:key+'-planetclip'});
  sv(clip,'circle',{cx,cy,r:51});
  const stripes=sv(group,'g',{'clip-path':`url(#${key}-planetclip)`});
  for(let i=0;i<15;i++){
    const y=cy-46+i*7;
    path(stripes,`M124 ${y} Q179 ${y+9+3*Math.sin(i)} 239 ${y-3}`,i%3?'#477b86':'#77b4ba',
      {'stroke-width':i%3?1.1:2.4,opacity:.17+i*.010});
  }
  const show=mode==='both'? [['#8be8ff',s.blue],['#ffbf96',s.red]]:[[tint,mode==='blue'?s.blue:s.red]];
  for(let k=0;k<show.length;k++){
    const [color,b]=show[k], v=b**.45;
    for(let i=0;i<12;i++){
      const rr=64+i*4.85+k*2.3, ry=rr*.252;
      path(group,`M${cx+rr} ${cy} A${rr} ${ry} 0 0 1 ${cx-rr} ${cy}`,color,
          {'stroke-width':i%5===0?2.1:1.05,opacity:.09+v*(.64-i*.032)});
    }
  }
  tx(svg,16,225,'相角 α '+s.phase.toFixed(1)+'°',P.gold,13);
  tx(svg,346,225,'散射角 θ '+s.theta.toFixed(1)+'°',P.gold,13,'end');
  tx(svg,16,247,'α 从冰粒量起：光源 — 冰粒 — 观察者',P.faint,11);
}
function graph(svg,s,mode){
  svg.replaceChildren();svg.setAttribute('aria-label','两波段单粒子衍射模型的峰值归一曲线和当前位置');
  tx(svg,16,23,'02 / 前向衍射峰 · 归一强度',P.text,15);
  const x=42,y=192,w=298,h=137, X=a=>x+w*(a-156)/24, Y=t=>y-h*t;
  for(const v of [0,.25,.5,.75,1]){
    const b=Y(v);ln(svg,x,b,x+w,b,P.grid,.78);
    tx(svg,x-6,b+3,v.toFixed(2),P.faint,9,'end');
  }
  for(const a of [156,164,172,180]){
    const t=X(a);ln(svg,t,y-3,t,y+4,P.faint,.8);tx(svg,t,y+17,a+'°',P.faint,10,'middle');
  }
  path(svg,`M${X(s.phase)} 48 V${y}`,P.gold,{'stroke-dasharray':'4 5','stroke-width':1.2,opacity:.84});
  const bands=[['blue',C.lambdaBlue,s.blue,s.darkBlue,P.blue],['red',C.lambdaRed,s.red,s.darkRed,P.red]];
  for(const [band,lambda,now,zero,col] of bands){
    const active=mode==='both'||mode===band;
    const d=Array.from({length:145},(_,i)=>{
      const phase=156+i/6;
      return (i?'L':'M')+X(phase).toFixed(2)+' '+Y(frostIntensity(180-phase,s.radius,lambda)).toFixed(2);
    }).join(' ');
    path(svg,d,col,{'stroke-width':active?2.35:1.0,opacity:active?1:.24});
    if(active){
      sv(svg,'circle',{cx:X(s.phase),cy:Y(now),r:4.0,fill:col,stroke:'#0b2133','stroke-width':1.1});
      if(zero<=24)sv(svg,'path',{d:`M${X(180-zero)-3} ${y-7} h6 l-3 5 Z`,fill:col});
    }
  }
  tx(svg,16,229,'━ 0.45 μm',P.blue,12);
  tx(svg,122,229,'━ 0.65 μm',P.red,12);
  tx(svg,345,229,'▽ 第一暗纹',P.faint,11,'end');
  tx(svg,345,249,'相角 α（°） · 每条曲线各自以峰值为 1',P.faint,11,'end');
}
const W=new WeakMap();let serial=0;
function install(doc){
  if(!doc.querySelector('style[data-crab-frost-diffraction]'))doc.head.append(el(doc,'style',css,{'data-crab-frost-diffraction':''}));
}
function start(launch,reset,ended){
  const doc=launch.ownerDocument,key='frost-'+(++serial);
  reset?.();
  const d=el(doc,'dialog','',{class:'frost-observer','aria-labelledby':key+'-title'});
  const head=el(doc,'header'), text=el(doc,'div'), close=el(doc,'button','关闭');
  text.append(el(doc,'small','裂光台 / 卡西尼观测类比'),el(doc,'h2',TITLE,{id:key+'-title'}));head.append(text,close);
  const notice=el(doc,'p',BOUND,{class:'frost-boundary','data-frost-boundary':''});
  const controls=el(doc,'div','',{class:'frost-controls'});
  function slider(name,label,min,max,step,v){
    const id=key+'-'+name, w=el(doc,'div','',{class:'frost-slider'});
    const ball=el(doc,'input','',{id,type:'range',min,max,step,value:v,'data-frost-slider':name});
    const status=el(doc,'output','',{for:id});
    w.append(el(doc,'label',label,{for:id}),status,ball);controls.append(w);return {ball,status};
  }
  const angle=slider('phase','相角 α',156,180,.5,173);
  const particle=slider('radius','假设有效粒子半径',1,5,.1,2);
  const picks=el(doc,'div','',{class:'frost-picks',role:'group','aria-label':'相角和显示波段'});
  const presets=[[164,'164° 较离轴'],[173,'173° 背光'],[179,'179° 近轴']].map(([a,name])=>{
    const b=el(doc,'button',name,{'data-frost-phase':a});picks.append(b);return [a,b];
  });
  const waves=[['both','双波段'],['blue','蓝光'],['red','红光']].map(([id,name])=>{
    const b=el(doc,'button',name,{'data-frost-band':id});picks.append(b);return [id,b];
  });
  const status=el(doc,'p','',{role:'status','data-frost-status':''});
  const charts=el(doc,'div','',{class:'frost-charts'});
  const gl=sv(charts,'svg',{viewBox:'0 0 362 260',role:'img'}), gr=sv(charts,'svg',{viewBox:'0 0 362 260',role:'img'});
  const caption=el(doc,'p','红光在同一粒径下的主峰更宽；粒径增大时，两种波长的主峰都变窄。副峰不用于判定含冰量。');
  const footer=el(doc,'footer','',{ 'data-frost-source':''});
  footer.append(doc.createTextNode('卡西尼从高相角观察土星 E 环，173°–179° 的数据可检验真实的前向散射。这里仅用理想圆盘衍射近似，忽略粒径分布、反射、折射和多重散射；不反推成分或尺寸。 · '));
  for(const [name,href] of [['NASA 179° 逆光图',NASA],['卡西尼观测论文',R],['NASA 真实蟹状星云',M1]]){
    if(footer.lastElementChild)footer.append(doc.createTextNode(' · '));
    footer.append(el(doc,'a',name,{href,rel:'noopener noreferrer',target:'_blank'}));
  }
  let mode='both';
  function update(){
    const s=frostState(Number(angle.ball.value),Number(particle.ball.value));
    angle.status.textContent=s.phase.toFixed(1)+'°';
    particle.status.textContent=s.radius.toFixed(1)+' μm';
    presets.forEach(([a,x])=>x.setAttribute('aria-pressed',String(a===s.phase)));
    waves.forEach(([w,x])=>x.setAttribute('aria-pressed',String(w===mode)));
    scene(gl,s,mode,key);graph(gr,s,mode);
    const fmt=x=>x<.001?'＜0.001':x.toFixed(3);
    status.textContent=`θ ${s.theta.toFixed(1)}° ｜ 归一强度：蓝 ${fmt(s.blue)}，红 ${fmt(s.red)} ｜ 第一暗纹离轴角：蓝 ${s.darkBlue.toFixed(2)}°，红 ${s.darkRed.toFixed(2)}°。`;
  }
  for(const a of [angle,particle])a.ball.addEventListener('input',update);
  presets.forEach(([a,b])=>b.addEventListener('click',()=>{angle.ball.value=String(a);update();}));
  waves.forEach(([w,b])=>b.addEventListener('click',()=>{mode=w;update();}));
  close.addEventListener('click',()=>d.close());
  d.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();d.close();}
    else if(e.key!=='Tab')e.stopPropagation();
  });
  d.addEventListener('keyup',e=>e.stopPropagation());
  const watch=doc.defaultView?.MutationObserver?new doc.defaultView.MutationObserver(()=>{
    if(!launch.isConnected&&d.open)d.close();
  }):null;
  d.addEventListener('close',()=>{
    watch?.disconnect();d.remove();
    if(launch.isConnected&&!doc.querySelector('dialog[open]'))launch.focus({preventScroll:true});
    ended(d);
  },{once:true});
  d.append(head,notice,controls,picks,status,charts,caption,footer);
  update();doc.body.append(d);d.showModal();
  watch?.observe(doc.body,{childList:true,subtree:true});return d;
}
export function syncCrabFrostObservation(app,system,id,reset){
  if(!app)return;
  const active=isFrostOrbit(system,id), old=W.get(app);
  if(old){
    if(active)return;
    old.panel?.close();old.button.remove();W.delete(app);
  }
  if(!active)return;
  const doc=app.ownerDocument;install(doc);
  const button=el(doc,'button','冰环衍射实验',{
    class:'frost-launch','data-crab-frost-observation':C.id,'aria-haspopup':'dialog',
  });
  const instance={button,panel:null};
  button.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  button.addEventListener('click',()=>{
    if(!instance.panel?.open)instance.panel=start(button,reset,z=>{if(instance.panel===z)instance.panel=null;});
  });
  app.append(button);W.set(app,instance);
}
