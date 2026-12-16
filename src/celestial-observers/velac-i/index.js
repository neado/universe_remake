import { createObservationShell } from '../_shared/shell.js';

export const BEACON=Object.freeze({system:'vela-pulsar',id:'velac-i',maxHeight:5,minScale:.01,maxScale:.1});
const C=BEACON, TITLE='Beacon I · 边缘柱量实验';
const BOUND='Beacon I 是游戏虚构卫星。本实验假设稀薄指数外逸层，未探测到该卫星或气体；不是 Vela c 磁场，也不是船帆座遗迹观测。';
const REF=[
 ['NASA LADEE 仪器','https://science.nasa.gov/mission/ladee/ladee-science-and-instruments/'],
 ['UVS 原始归档','https://doi.org/10.17189/1518945'],
 ['LADEE 月球观测论文','https://doi.org/10.1126/science.aad2380'],
 ['月球边缘柱量几何','https://doi.org/10.1002/2014JE004628'],
];
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
export function isBeaconLimbOrbit(system,id){return system===C.system&&id===C.id;}
const Q=120,L=12;
const nodes=Array.from({length:Q+1},(_,i)=>[(L*i/Q)**2,i===0||i===Q?1:i%2?4:2]);
// Scaled coordinate u=s/sqrt(bH) avoids subtracting two nearly equal radii.
export function limbFactor(q){
  let sum=0;
  for(const [u2,w] of nodes)sum+=w*Math.exp(-u2/(Math.sqrt(1+u2/q)+1));
  return 2*Math.sqrt(q)*(L/(3*Q))*sum;
}
export function beaconColumns(hOverH=.8,hOverR=.04){
  const height=clamp(Number.isFinite(hOverH)?hOverH:.8,0,C.maxHeight);
  const scale=clamp(Number.isFinite(hOverR)?hOverR:.04,C.minScale,C.maxScale);
  const q=1/scale+height, radial=Math.exp(-height),factor=limbFactor(q);
  return {height,scale,q,radial,tangent:radial*factor,factor,altitudeRatio:height*scale};
}
const P={cyan:'#9beff3',warm:'#ffd196',ink:'#edf9ff',muted:'#a0b9d0',grid:'#37506a'};
const css=`
.dialog-beacon-i{--observation-width:876px;--observation-accent:#9de1f0;--observation-bg:#101d30}
.dialog-beacon-i p{margin:6px 0}
.beacon-i-boundary{padding:6px 9px;background:#1c3250;border-inline-start:2px solid #80c3e5;border-radius:6px}
.beacon-i-controls,.beacon-i-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 10px}
.beacon-i-control{display:grid;grid-template-columns:1fr auto;gap:4px 7px;align-items:center;padding:5px 8px;border-radius:8px;background:#192b45}
.beacon-i-control input{grid-column:1/-1;width:100%;min-width:0;max-width:100%;margin:0}
.beacon-i-control output,.beacon-i-values{font-variant-numeric:tabular-nums;color:#ffdfb2}
.beacon-i-buttons{display:flex;gap:6px;flex-wrap:wrap;margin:7px 0}
.beacon-i-pair svg{box-sizing:border-box;display:block;width:100%;height:auto;border:1px solid #45617b;border-radius:9px;background:#081629}
.beacon-i-pair svg text{font-family:system-ui,sans-serif}
.dialog-beacon-i footer{padding-top:6px;margin-top:6px;border-top:1px solid #365876;color:#b4c9db;font-size:12px}
@media(max-width:590px){.dialog-beacon-i{font-size:13px}.beacon-i-pair{grid-template-columns:minmax(0,1fr)}.dialog-beacon-i button{min-height:44px}}
`;
function el(doc,tag,word,attrs={}){
  const n=doc.createElement(tag);if(tag==='button')n.type='button';
  if(word)n.textContent=word;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;
}
function sv(r,tag,attrs={},word){
  const n=r.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,typeof v==='number'?v.toFixed(4):v);
  if(word)n.textContent=word;r.append(n);return n;
}
const tx=(r,x,y,word,c=P.ink,s=12,an='start')=>sv(r,'text',{x,y,fill:c,'font-size':s,'text-anchor':an},word);
const ln=(r,x,y,X,Y,c,w=1,attrs={})=>sv(r,'line',{x1:x,y1:y,x2:X,y2:Y,stroke:c,'stroke-width':w,...attrs});
const circ=(r,cx,cy,rad,fill,attrs={})=>sv(r,'circle',{cx,cy,r:rad,fill,...attrs});
const path=(r,d,col,attrs={})=>sv(r,'path',{d,stroke:col,fill:'none','stroke-linecap':'round',...attrs});
const xy=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
const fract=(j,k)=>{const x=Math.sin((j+1)*29.77+k*41.3)*36783.472;return x-Math.floor(x);};
function arrow(r,x,y,X,Y,color,w=1.4){
  ln(r,x,y,X,Y,color,w);
  const a=Math.atan2(Y-y,X-x);
  for(const b of [-.55,.55])ln(r,X,Y,X-6*Math.cos(a+b),Y-6*Math.sin(a+b),color,w);
}
function gradient(r,id,stops,cx,cy){
  const g=sv(sv(r,'defs'),'radialGradient',{id,cx,cy,r:'75%'});
  for(const [offset,fill,alpha] of stops)sv(g,'stop',{offset,'stop-color':fill,'stop-opacity':alpha});
  return `url(#${id})`;
}
function scene(g,s){
  g.replaceChildren();g.setAttribute('aria-label','冰月外逸层的合成剖面和两条不同观测路径，不表示亮度');
  tx(g,15,23,'01 / 两条路径 · 同一点高度',P.ink,15);
  const cx=186,cy=171,R=74,h=R*s.altitudeRatio,y=cy-R-h;
  const haze=gradient(g,'beacon-i-halo',[['0%','#0a174b',0],['47%','#4c93bf',0],['66%','#73c7eb',.25],['85%','#2b6897',.09],['100%','#123052',0]],'50%','50%');
  circ(g,cx,cy,R*(1+s.scale*8),haze);
  for(let j=0;j<39;j++){
    const x=17+336*fract(j,1),y=36+226*fract(j,2);
    if(Math.hypot(x-cx,y-cy)>R+2)circ(g,x,y,.5+.75*fract(j,7),'#9cbdda',{opacity:.2+.3*fract(j,4)});
  }
  for(let i=1;i<=5;i++){
    const a=R*(1+i*s.scale);
    circ(g,cx,cy,a,'none',{stroke:'#75b4db','stroke-width':.77,'stroke-opacity':.45*Math.exp(-i*.29),'stroke-dasharray':'4 5'});
  }
  const ice=gradient(g,'beacon-i-ice',[['0%','#c9edf5',1],['43%','#6388b6',1],['75%','#2c4672',1],['100%','#182742',1]],'28%','22%');
  circ(g,cx,cy,R,ice,{stroke:'#93c9df','stroke-width':.8,opacity:.96});
  const def=sv(sv(g,'defs'),'clipPath',{id:'beacon-i-disc'});circ(def,cx,cy,R,'#fff');
  const moon=sv(g,'g',{'clip-path':'url(#beacon-i-disc)'});
  for(let j=0;j<44;j++){
    const a=fract(j,11)*Math.PI*2,dist=R*Math.sqrt(fract(j,13)), rr=1.9+8.7*fract(j,15);
    const x=cx+Math.cos(a)*dist,y=cy+Math.sin(a)*dist;
    sv(moon,'ellipse',{cx:x,cy:y,rx:rr,ry:rr*.65,fill:'#2b4462',opacity:.14+.21*fract(j,18),stroke:'#acc8d7','stroke-width':.42});
  }
  ln(g,25,y,346,y,P.cyan,1.25,{'stroke-dasharray':'6 4',opacity:.72});
  ln(g,cx-100,y,cx+100,y,P.cyan,2.05,{opacity:.55});
  arrow(g,301,y,345,y,P.cyan);
  arrow(g,cx,y-1,cx,39,P.warm,1.75);
  circ(g,cx,y,4,P.warm,{stroke:'#163450','stroke-width':1.2});
  tx(g,16,y-7,'切向双侧',P.cyan,11);
  tx(g,cx+8,48,'径向单侧',P.warm,11);
  tx(g,16,269,'层厚示意；不预测气体发光或可见性',P.muted,11);
  tx(g,353,269,'h/R '+(s.altitudeRatio*100).toFixed(1)+'%',P.muted,11,'end');
}
function chart(r,s,log){
  r.replaceChildren();r.setAttribute('aria-label','相同高度的切向、径向归一柱量，不是亮度曲线');
  tx(r,15,23,'02 / 归一柱量 N/(n₀H)',P.ink,15);
  const x=51,y=211,w=291,h=157;
  const X=v=>x+w*v/C.maxHeight;
  const Y=log?v=>y-h*(Math.log10(Math.max(v,.003))+2.6)/4.2:v=>y-h*v/27;
  const marks=log?[[.003,'0.003'],[.01,'0.01'],[.1,'0.1'],[1,'1'],[10,'10'],[30,'30']]:[[0,'0'],[5,'5'],[10,'10'],[15,'15'],[20,'20'],[25,'25']];
  for(const [v,title] of marks){
    const y=Y(v);ln(r,x,y,x+w,y,P.grid,.77);tx(r,x-7,y+3,title,P.muted,9,'end');
  }
  ln(r,X(s.height),50,X(s.height),y,P.warm,1,{'stroke-dasharray':'3 5',opacity:.84});
  for(const [kind,color,dash] of [['tangent',P.cyan,'0'],['radial',P.warm,'5 4']]){
    const pathData=Array.from({length:81},(_,i)=>{
      const a=i*C.maxHeight/80,q=beaconColumns(a,s.scale);
      return (i?'L':'M')+xy(X(a),Y(q[kind]));
    }).join(' ');
    path(r,pathData,color,{'stroke-width':2.02,'stroke-dasharray':dash});
    circ(r,X(s.height),Y(s[kind]),3.7,color,{stroke:'#13243d','stroke-width':1.1});
  }
  for(let i=0;i<=5;i++){ln(r,X(i),y-2,X(i),y+4,P.muted,.8);tx(r,X(i),y+18,String(i),P.muted,10,'middle');}
  tx(r,15,248,'━ 切向',P.cyan,11);tx(r,98,248,'┄ 径向',P.warm,11);
  tx(r,347,248,'相同切点高度 h/H',P.muted,11,'end');
  tx(r,347,269,log?'对数纵轴：看清稀薄尾部':'线性纵轴：突出真正的柱量差',P.muted,11,'end');
}
function render({doc,dialog,body,heading,eyebrow}){
  dialog.classList.add('dialog-beacon-i');heading.textContent=TITLE;eyebrow.textContent='月缘遥测 / LADEE 方法类比';
  body.append(el(doc,'style',css));
  const boundary=el(doc,'p',BOUND,{class:'beacon-i-boundary','data-beacon-boundary':''});
  const ctrl=el(doc,'div','',{class:'beacon-i-controls'});
  const slider=(type,caption,min,max,step,initial)=>{
    const row=el(doc,'div','',{class:'beacon-i-control'});
    const id='beacon-i-'+type;
    const input=el(doc,'input','',{id,type:'range',min,max,step,value:initial,'data-beacon-slider':type});
    const value=el(doc,'output','',{for:id});
    row.append(el(doc,'label',caption,{for:id}),value,input);ctrl.append(row);return {input,value};
  };
  const alt=slider('height','切点高度 h/H',0,5,.1,.8);
  const H=slider('scale','假设层厚 H/R（%）',1,10,.1,4);
  const buttons=el(doc,'div','',{class:'beacon-i-buttons',role:'group','aria-label':'高度预设和纵轴'});
  const picks=[
    ['edge','贴近月缘',.1,4],['high','高处 · 4 H',4,4],['thin','薄层 · 1% R',.8,1],['broad','宽层 · 10% R',.8,10],
  ].map(([id,t,h,s])=>{
    const b=el(doc,'button',t,{'data-beacon-preset':id});buttons.append(b);return [b,h,s];
  });
  const logButton=el(doc,'button','对数图',{'data-beacon-plot':'log'});
  const linearButton=el(doc,'button','线性图',{'data-beacon-plot':'linear'});
  buttons.append(logButton,linearButton);
  const status=el(doc,'p','',{role:'status',class:'beacon-i-values','data-beacon-status':''});
  const figures=el(doc,'div','',{class:'beacon-i-pair'});
  const view=sv(figures,'svg',{viewBox:'0 0 370 279',role:'img'});
  const plot=sv(figures,'svg',{viewBox:'0 0 370 279',role:'img'});
  const takeaway=el(doc,'p','同高度横看时，视线沿着稀薄层走得更长。把切点抬高，两条柱量都会变小，即使切向/径向之比略有增大。');
  const footer=el(doc,'footer','',{'data-beacon-source':''});
  footer.append(doc.createTextNode('NASA LADEE 的紫外和可见光谱仪实际观测了月球边缘。这里以球对称指数密度积分，柱量只代表沿路径的粒子数；不计算谱线、亮度、温度、化学或逸散。归一基准 n₀H 随假设 H 改变。'));
  for(const [name,href] of REF)footer.append(doc.createTextNode(' · '),el(doc,'a',name,{href,target:'_blank',rel:'noopener noreferrer'}));
  let log=true;
  function update(){
    const s=beaconColumns(Number(alt.input.value),Number(H.input.value)/100);
    alt.value.textContent=s.height.toFixed(1)+' H';
    H.value.textContent=(100*s.scale).toFixed(1)+'% R';
    for(const [button,h,a] of picks)button.setAttribute('aria-pressed',String(s.height===h&&Math.abs(s.scale*100-a)<1e-7));
    logButton.setAttribute('aria-pressed',String(log));linearButton.setAttribute('aria-pressed',String(!log));
    status.textContent=`切向 ${s.tangent.toFixed(3)} ｜ 径向 ${s.radial.toFixed(3)} ｜ 同高度增益 ${s.factor.toFixed(2)}×`;
    scene(view,s);chart(plot,s,log);
  }
  alt.input.addEventListener('input',update);H.input.addEventListener('input',update);
  for(const [b,h,a] of picks)b.addEventListener('click',()=>{alt.input.value=String(h);H.input.value=String(a);update();});
  logButton.addEventListener('click',()=>{log=true;update();});
  linearButton.addEventListener('click',()=>{log=false;update();});
  body.append(boundary,ctrl,buttons,status,figures,takeaway,footer);update();
}
export const syncBeaconLimbObservation=createObservationShell({
  id:'velac-i',label:'边缘柱量实验',matches:isBeaconLimbOrbit,render,
});
