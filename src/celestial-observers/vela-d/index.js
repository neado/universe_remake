import { createObservationShell } from '../_shared/shell.js';

// A neutral attenuation experiment for a fictional foreground sightline, not a fit to Vela.
export const VELA_D=Object.freeze({system:'vela-pulsar',id:'vela-d',visibleUm:.55,nearIRUm:2.16,Rv:3.1,maxTau:6});
const D=VELA_D;
const CCM='https://doi.org/10.1086/167900';
const ESO='https://www.eso.org/public/images/eso9934b/';
const HUBBLE='https://science.nasa.gov/asset/hubble/a-view-of-the-pillars-of-creation-in-visible-and-in-near-infrared-light/';
const REAL='https://www.nasa.gov/missions/chandra/vela-pulsar/';
const TITLE='Vela d · 尘幕双波段实验';
const BOUND='Vela d 是游戏虚构的气体巨星，不是真实船帆座脉冲星或遗迹中的已知行星。尘幕和星场均为合成；这里模拟独立的前景尘幕，不测行星大气。';
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export function isVelaDDustOrbit(system,id){return system===D.system&&id===D.id;}
export function ccmNearIRRatio(waveUm,rv=D.Rv){
  const x=1/waveUm;
  return (.574-.527/rv)*x**1.61;
}
export const kScale=ccmNearIRRatio(D.nearIRUm);
export function dustTransmission(tau,cover){
  return (1-cover)+cover*Math.exp(-tau);
}
export function dustState(tau=2,cover=.7){
  const t=clamp(Number.isFinite(tau)?tau:2,0,D.maxTau);
  const f=clamp(Number.isFinite(cover)?cover:.7,0,1);
  const V=dustTransmission(t,f),Ks=dustTransmission(t*kScale,f);
  return {tau:t,cover:f,V,Ks,nearTau:t*kScale,colorExcess:2.5*Math.log10(Ks/V),leak:1-f};
}
const p={v:'#a4efeb',k:'#ffc38f',text:'#ecf5ff',muted:'#adc2d3',line:'#334d6a',gold:'#fff0c2'};
const theme=`
.dialog-vela-d{--observation-width:920px;--observation-accent:#addcfa;--observation-bg:#101b31}
.dialog-vela-d .atlas-observation-body>p{margin:6px 0}
.velad-boundary{padding:6px 9px;background:#252b4b;border-inline-start:2px solid #b3cafa;border-radius:5px}
.velad-controls,.velad-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 10px}
.velad-control{display:grid;grid-template-columns:1fr auto;align-items:center;gap:3px 7px;padding:5px 8px;border-radius:7px;background:#182845}
.velad-control input{grid-column:1/-1;width:100%;min-width:0;max-width:100%;margin:0}
.velad-control output{color:#ffe4ba;font-variant-numeric:tabular-nums}
.velad-presets{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.velad-numbers{font-variant-numeric:tabular-nums;color:#ffe4ba}
.velad-dust-field svg,.velad-curve svg{box-sizing:border-box;width:100%;height:auto;display:block;border:1px solid #3d5977;background:#081526;border-radius:8px}
.velad-curve{margin-top:7px}
.velad-dust-field svg text,.velad-curve svg text{font-family:system-ui,sans-serif}
.dialog-vela-d footer{margin-top:7px;padding-top:6px;border-top:1px solid #405876;color:#b0c6d8;font-size:12px}
@media(max-width:560px){.dialog-vela-d{font-size:13px}.velad-pair{grid-template-columns:minmax(0,1fr)}.velad-curve svg{min-height:180px}.dialog-vela-d button{min-height:44px}}
`;
function el(doc,tag,copy,attrs={}){
  const n=doc.createElement(tag);if(tag==='button')n.type='button';if(copy)n.textContent=copy;
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;
}
function sv(r,tag,attr={},words){
  const a=r.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attr))a.setAttribute(k,typeof v==='number'?v.toFixed(4):v);
  if(words)a.textContent=words;r.append(a);return a;
}
const tx=(r,x,y,t,c=p.text,s=12,an='start')=>sv(r,'text',{x,y,fill:c,'font-size':s,'text-anchor':an},t);
const ln=(r,x,y,X,Y,stroke,w=1,attr={})=>sv(r,'line',{x1:x,y1:y,x2:X,y2:Y,stroke,'stroke-width':w,...attr});
const pp=(r,d,col,attr={})=>sv(r,'path',{d,fill:'none',stroke:col,'stroke-linecap':'round',...attr});
const coord=(a,b)=>a.toFixed(2)+' '+b.toFixed(2);
const pct=x=>(100*x).toFixed(1)+'%';
const deterministic=(k,n)=>(Math.sin((k+1)*78.233+n*12.9898)*43758.5453123)%1;
const fract=(k,n)=>(deterministic(k,n)+1)%1;
const stars=Array.from({length:72},(_,i)=>({x:.025+.95*fract(i,1),y:.035+.93*fract(i,2),b:.3+.7*fract(i,4),r:i%8===0?1.55:.56+.43*fract(i,5)}));
const anchors=[{x:.15,y:.26,b:1,r:2.2},{x:.39,y:.53,b:.95,r:2.25},{x:.68,y:.43,b:1,r:2.4},{x:.86,y:.18,b:.88,r:1.95}];
const edge=(cover,v)=>cover+Math.min(cover,1-cover)*(.18*Math.sin(v*2*Math.PI)+.08*Math.sin(v*6*Math.PI));
function skies(svg,s,band){
  const isV=band==='v',c=isV?p.v:p.k;
  const x=12,y=39,w=372,h=135;
  const T=Math.exp(-s.tau*(isV?1:kScale));
  svg.replaceChildren();svg.setAttribute('aria-label',isV?'可见光合成星场':'伪色近红外合成星场');
  tx(svg,12,23,isV?'V 可见光 · 0.55 μm':'Ks 近红外伪色 · 2.16 μm',c,14);
  tx(svg,382,23,pct(isV?s.V:s.Ks),p.gold,14,'end');
  sv(svg,'rect',{x,y,width:w,height:h,fill:isV?'#102440':'#201d36',rx:8});
  const boundary=Array.from({length:37},(_,i)=>[x+w*edge(s.cover,i/36),y+h*i/36]);
  const slope=boundary.map(([i,j],k)=>(k?'L':'M')+coord(i,j)).join(' ');
  const cell=sv(svg,'g');
  for(let j=0;j<14;j++){
    const ly=y+5+j*9;
    pp(cell,`M${x+1} ${ly} Q94 ${ly+6*Math.cos(j)} 168 ${ly+12} T382 ${ly-4}`,
      isV?'#6382ac':'#967a9a',{opacity:.10+fract(j,8)*.07,'stroke-width':j%3===0?1.7:.8});
  }
  if(s.cover>0&&s.tau>0){
    pp(svg,slope+` L${x} ${y+h} L${x} ${y} Z`,s.cover<1?'#7e94b8':'none',
      {fill:'#060b17','fill-opacity':.64*(1-T),'stroke-opacity':s.cover<1?.44*(1-T):0,'stroke-width':1.15});
  }
  for(const a of [...stars,...anchors]){
    const trans=a.x<edge(s.cover,a.y)?T:1;
    const spot=a.b*trans**.71;
    if(spot<.02)continue;
    const cx=x+w*a.x,cy=y+h*a.y;
    if(a.r>1.2){
      sv(svg,'circle',{cx,cy,r:a.r*2.9,fill:c,opacity:spot*.12});
      ln(svg,cx-a.r*2.7,cy,cx+a.r*2.7,cy,c,.8,{opacity:spot*.72});
      ln(svg,cx,cy-a.r*2.7,cx,cy+a.r*2.7,c,.8,{opacity:spot*.72});
    }
    sv(svg,'circle',{cx,cy,r:a.r,fill:a.r>1.2?'#f6f0e5':c,opacity:spot});
  }
  tx(svg,12,193,'同一星点位置 · 图像采用固定显示增益',p.muted,11);
  tx(svg,383,193,'非望远镜照片',p.muted,11,'end');
}
function plot(svg,s,narrow){
  svg.replaceChildren();svg.setAttribute('aria-label','可见和近红外相对透射率随可见光深变化的模型曲线');
  svg.setAttribute('viewBox',narrow?'0 0 362 195':'0 0 756 184');
  const x=42,y=139,w=narrow?302:695,h=96,X=t=>x+w*t/D.maxTau,Y=t=>y-h*t;
  tx(svg,15,22,'未分辨双路径 · 透射率 vs 可见光深 τᵥ',p.text,14);
  for (const t of [0,.25,.5,.75,1]){
    ln(svg,x,Y(t),x+w,Y(t),p.line,.8);
    tx(svg,x-6,Y(t)+4,String(t*100),p.muted,10,'end');
  }
  if(s.cover<1){
    ln(svg,x,Y(s.leak),x+w,Y(s.leak),'#a7abc1',1,{'stroke-dasharray':'2 4'});
    const lY=s.leak>.86?Y(s.leak)+16:Y(s.leak)-5;
    tx(svg,x+w-6,lY,'未遮挡漏光基线',p.muted,11,'end');
  }
  for(const [a,col,at] of [[1,p.v,s.V],[kScale,p.k,s.Ks]]){
    const curve=Array.from({length:101},(_,i)=>{const t=D.maxTau*i/100;return (i?'L':'M')+coord(X(t),Y(dustTransmission(t*a,s.cover)));}).join(' ');
    pp(svg,curve,col,{'stroke-width':2.35,opacity:.96});
    sv(svg,'circle',{cx:X(s.tau),cy:Y(at),r:4.1,fill:col,stroke:'#182638','stroke-width':1.05});
  }
  ln(svg,X(s.tau),37,X(s.tau),y,p.gold,1.1,{'stroke-dasharray':'4 4'});
  for(let i=0;i<=6;i++){
    ln(svg,X(i),y-2,X(i),y+5,p.muted,.85);
    tx(svg,X(i),y+17,String(i),p.muted,10,'middle');
  }
  tx(svg,15,174,'━ V 相对透射率 (%)',p.v,11);
  tx(svg,narrow?139:161,174,'━ Ks 相对透射率 (%)',p.k,11);
  tx(svg,narrow?344:741,narrow?189:174,'τᵥ 无量纲 · 遮挡比例固定',p.muted,11,'end');
}
function render({doc,dialog,body,heading,eyebrow}){
  dialog.classList.add('dialog-vela-d');
  heading.textContent=TITLE;
  eyebrow.textContent='遥测 / 尘幕与漏光';
  body.append(el(doc,'style',theme));
  const boundary=el(doc,'p',BOUND,{class:'velad-boundary','data-velad-boundary':''});
  const controls=el(doc,'div','',{class:'velad-controls'});
  function control(key,label,max,step,value){
    const wrap=el(doc,'div','',{class:'velad-control'});
    const id='velad-'+key;
    const inpt=el(doc,'input','',{type:'range',id,min:0,max,step,value,'data-velad-slider':key});
    const read=el(doc,'output','',{for:id});
    wrap.append(el(doc,'label',label,{for:id}),read,inpt);controls.append(wrap);
    return {input:inpt,read};
  }
  const tau=control('tau','可见光深 τᵥ',6,.1,2);
  const cover=control('cover','遮挡的源光比例 f',100,1,70);
  const buttons=el(doc,'div','',{class:'velad-presets',role:'group','aria-label':'尘幕实验预设'});
  const options=[
    ['clear','无尘',0,100],['full','全遮挡 · τ=2',2,100],
    ['thick','厚尘幕 · τ=6',6,100],['leak','厚尘但漏光',6,55],
  ].map(([id,name,t,f])=>{
    const b=el(doc,'button',name,{'data-velad-preset':id});buttons.append(b);return {b,t,f};
  });
  const readout=el(doc,'p','',{role:'status',class:'velad-numbers','data-velad-status':''});
  const panel=el(doc,'div','',{class:'velad-pair'});
  const sky=(name)=>{
    const g=el(doc,'div','',{class:'velad-dust-field'});panel.append(g);
    return sv(g,'svg',{viewBox:'0 0 396 201',role:'img','data-velad-sky':name});
  };
  const V=sky('v'),Ks=sky('ks');
  const graph=el(doc,'div','',{class:'velad-curve'});
  const chart=sv(graph,'svg',{viewBox:'0 0 756 184',role:'img'});
  const caption=el(doc,'p','两条路径：未遮挡光 1−f + 尘幕后的光 f·exp(−τλ)。部分遮挡时，尘再厚也会留下漏光；仅凭亮度不能判断尘柱。');
  const footer=el(doc,'footer','',{'data-velad-source':''});
  footer.append(doc.createTextNode('CCM 银河系常用示例 Rᵥ=3.1；A(Ks)/A(V)≈'+kScale.toFixed(3)+'。图中仅直接透射，未加尘自发热辐射、散入光或真实光源谱；不是船帆座遗迹消光测量。'));
  for(const [name,href] of [['ESO 暗云 B68',ESO],['NASA/ESA 哈勃波段对照',HUBBLE],['CCM 消光律',CCM],['NASA 真实船帆座脉冲星',REAL]]){
    footer.append(doc.createTextNode(' · '),el(doc,'a',name,{href,target:'_blank',rel:'noopener noreferrer'}));
  }
  function update(){
    const s=dustState(Number(tau.input.value),Number(cover.input.value)/100);
    tau.read.textContent=s.tau.toFixed(1);
    cover.read.textContent=Math.round(100*s.cover)+'%';
    for(const {b,t,f} of options)b.setAttribute('aria-pressed',String(s.tau===t&&Math.abs(s.cover*100-f)<.01));
    readout.textContent=`透射 V ${pct(s.V)} ｜ Ks ${pct(s.Ks)} ｜ 模型色余 E(V−Ks) ${s.colorExcess.toFixed(2)} mag ｜ 漏光下限 ${pct(s.leak)}`;
    skies(V,s,'v');skies(Ks,s,'ks');
    plot(chart,s,dialog.clientWidth>0&&dialog.clientWidth<560);
  }
  tau.input.addEventListener('input',update);cover.input.addEventListener('input',update);
  for(const {b,t,f} of options)b.addEventListener('click',()=>{tau.input.value=String(t);cover.input.value=String(f);update();});
  body.append(boundary,controls,buttons,readout,panel,graph,caption,footer);
  update();
  return ()=>{
    update();
    if(doc.defaultView?.ResizeObserver){
      let w=dialog.clientWidth;
      // Only width changes affect the chart; avoid height-only redraw cycles.
      const onSize=new doc.defaultView.ResizeObserver(()=>{
        if(dialog.clientWidth!==w){w=dialog.clientWidth;update();}
      });
      onSize.observe(dialog);
      dialog.addEventListener('close',()=>onSize.disconnect(),{once:true});
    }
  };
}
export const syncVelaDDustObservation=createObservationShell({
  id:'vela-d',label:'尘幕双波段实验',matches:isVelaDDustOrbit,render,
});
