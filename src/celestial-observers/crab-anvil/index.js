// Iron Anvil is a fictional planet. The Lunar Prospector analogue and Crab/ Webb data are distinct.
export const ANVIL={system:'crab-nebula',id:'crab-anvil',K:1.46,Th:2.61};
export const SITES=Object.freeze([
  {id:'ridge',name:'余烬高地',x:.25,y:.33},
  {id:'rift',name:'铁辉裂谷',x:.74,y:.62},
  {id:'basin',name:'暗壳盆地',x:.48,y:.76},
]);
export const WEBB=Object.freeze([
  {id:'p1b',name:'位置 1 · 蓝移', Fe:[61.3,1.5],Ni:[39.4,.9]},
  {id:'p1r',name:'位置 1 · 红移', Fe:[14.6,1.1],Ni:[7.3,.6]},
  {id:'p2a',name:'位置 2 · 红移 1', Fe:[33,4],Ni:[20.4,1.3]},
  {id:'p2b',name:'位置 2 · 红移 2', Fe:[214,5],Ni:[104,2]},
]);
const TITLE='铁砧星 · 轨道伽马测绘';
const FIC='铁砧星是游戏虚构的岩星，未在真实蟹状星云中发现。下图的地貌、强度和足迹都为合成；不测金、铂或矿脉。';
const REAL='真实蟹状星云的丝状喷出气体，不是铁砧星表面。图为 Webb/MIRI 论文表 2 的红外线积分通量，不是重绘实测光谱。';
const refs=[
  ['NASA 月球勘探者仪器','https://pds.nasa.gov/ds-view/pds/viewContext.jsp?identifier=urn%3Anasa%3Apds%3Acontext%3Ainstrument%3Alp.grs&version=1.0'],
  ['月球全球元素图','https://doi.org/10.1126/science.281.5382.1484'],
  ['NASA Webb 蟹状星云','https://science.nasa.gov/missions/webb/investigating-the-origins-of-the-crab-nebula-with-nasas-webb/'],
  ['Webb 论文 · 表 2','https://doi.org/10.3847/2041-8213/ad50d1'],
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const g=(x,m,s)=>Math.exp(-.5*((x-m)/s)**2);
export function isAnvilOrbit(system,id){return system===ANVIL.system&&id===ANVIL.id;}
export function anvilField(x,y){
  return {
    K:.12+.84*g(x,.25,.115)*g(y,.32,.15)+.15*g(x,.8,.20)*g(y,.21,.17),
    Th:.10+.85*g(x,.75,.13)*g(y,.62,.12)+.19*g(x,.19,.16)*g(y,.8,.18),
  };
}
export function anvilSweep(id='ridge',width=10){
  const site=SITES.find(s=>s.id===id)??SITES[0];
  const half=clamp(Number.isFinite(width)?width:10,8,40);
  const sigma=half/100;
  let K=0,Th=0,sum=0;
  for(let i=0;i<44;i++) for(let j=0;j<32;j++){
    const x=(i+.5)/44,y=(j+.5)/32;
    const w=g(x,site.x,sigma)*g(y,site.y,sigma);
    const f=anvilField(x,y);
    K+=f.K*w;Th+=f.Th*w;sum+=w;
  }
  return {site,half,K:K/sum,Th:Th/sum};
}
export function anvilSpectrum(e,s){
  return .055+.095*Math.exp(-1.3*(e-.9))+s.K*g(e,ANVIL.K,.057)+s.Th*g(e,ANVIL.Th,.064);
}

const css=`
.anvil-orbit-launch{position:fixed;z-index:25;top:105px;left:max(61px,env(safe-area-inset-left));max-width:calc(100vw - 79px);min-height:41px;padding:6px 12px;border:1px solid #d88561;border-radius:9px;background:#30202aed;color:#fff0d8;font:650 13px system-ui;cursor:pointer}
.anvil-spec{box-sizing:border-box;width:min(870px,95vw);max-width:95vw;max-height:93dvh;padding:clamp(13px,2.5vw,21px);margin:auto;overflow:auto;overscroll-behavior:contain;color:#f9f1e9;background:#171d2b;border:1px solid #a27167;border-radius:16px;box-shadow:0 0 56px #000b;font:14px/1.46 system-ui}
.anvil-spec::backdrop{background:#0b0a16c9}
.anvil-spec header{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.anvil-spec h2{margin:2px 0;font-size:clamp(17px,4vw,25px)}
.anvil-spec small,.anvil-spec footer{color:#cabcce}
.anvil-spec p{margin:7px 0}
.anvil-boundary{background:#352635;border-inline-start:2px solid #f7a87f;padding:6px 10px;border-radius:4px}
.anvil-spec nav,.anvil-picks{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0}
.anvil-spec button{min-height:39px;padding:4px 9px;color:#f8e9e0;background:#2d2b3e;border:1px solid #9b757d;border-radius:8px;cursor:pointer}
.anvil-spec button[aria-pressed=true]{border-color:#ffc088;color:#ffdbb3;background:#48333f}
.anvil-spec :is(button,input,a):focus-visible,.anvil-orbit-launch:focus-visible{outline:2px solid #ffd294;outline-offset:2px}
.anvil-slider{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.anvil-slider[hidden]{display:none}
.anvil-slider input{min-width:95px;flex:1;accent-color:#ffbd84}
.anvil-slider output,.anvil-spec [role=status]{color:#ffdcaf;font-variant-numeric:tabular-nums}
.anvil-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.anvil-charts svg{box-sizing:border-box;width:100%;height:auto;display:block;background:#101423;border:1px solid #473746;border-radius:10px}
.anvil-charts svg text{font-family:system-ui,sans-serif}
.anvil-spec footer{border-top:1px solid #594658;padding-top:6px;font-size:12px}
.anvil-spec a{color:#ffc39d}
@media(max-width:620px){.anvil-orbit-launch{top:113px;left:max(57px,env(safe-area-inset-left))}.anvil-spec{max-height:91dvh;font-size:13px}.anvil-charts{grid-template-columns:minmax(0,1fr)}.anvil-spec button,.anvil-orbit-launch{min-height:44px}}
`;
const p={K:'#ffd38d',Th:'#a9dbff',base:'#b9a6b9',text:'#f8eae2',grid:'#62495f',fe:'#ffac82',ni:'#a6e7e3'};
function el(doc,tag,copy,set={}){
  const n=doc.createElement(tag);
  if(tag==='button')n.type='button';
  if(copy)n.textContent=copy;
  for(const [k,v] of Object.entries(set))n.setAttribute(k,String(v));
  return n;
}
function sv(root,n,set={},copy){
  const node=root.ownerDocument.createElementNS('http://www.w3.org/2000/svg',n);
  for(const [k,v] of Object.entries(set))node.setAttribute(k,typeof v==='number'?v.toFixed(3):v);
  if(copy)node.textContent=copy;
  root.append(node);return node;
}
const text=(r,x,y,t,c=p.text,s=12,anchor='start')=>sv(r,'text',{x,y,fill:c,'font-size':s,'text-anchor':anchor},t);
const line=(r,x,y,x2,y2,stroke,w=1)=>sv(r,'line',{x1:x,y1:y,x2,y2,stroke,'stroke-width':w});
const path=(r,d,stroke,set={})=>sv(r,'path',{d,stroke,fill:'none',...set});
function initialize(n,a){n.replaceChildren();n.setAttribute('aria-label',a);}
function map(root,s,key){
  initialize(root,'虚构地表多元素颜色混合图，描出当前测量足迹');
  text(root,16,23,'01 / 虚构地表 · 观测足迹',p.text,15);
  const x=16,y=41,w=330,h=151;
  const clip=sv(sv(root,'defs'),'clipPath',{id:key+'-map'});
  sv(clip,'rect',{x,y,width:w,height:h,rx:8});
  const target=sv(root,'g',{'clip-path':`url(#${key}-map)`});
  for(let i=0;i<32;i++)for(let j=0;j<16;j++){
    const u=(i+.5)/32,v=(j+.5)/16, f=anvilField(u,v);
    const n=(Math.sin(u*54+v*27)*Math.sin(v*67-u*26)+1)*.5;
    const red=Math.round(38+133*f.K+25*n), green=Math.round(17+64*f.K+49*f.Th+12*n), blue=Math.round(31+88*f.Th+14*n);
    sv(target,'rect',{x:x+w*i/32,y:y+h*j/16,width:w/32+.5,height:h/16+.5,fill:`rgb(${red},${green},${blue})`});
  }
  for(let j=0;j<7;j++){
    const d=Array.from({length:18},(_,i)=>{
      const u=i/17;
      return (i?'L':'M')+(x+u*w).toFixed(2)+' '+(y+16+j*22+Math.sin(u*12+j*.71)*7+Math.cos(u*35+j)*3).toFixed(2);
    }).join(' ');
    path(target,d,j%3===0?'#ffad79':'#d7acba',{'stroke-width':j%3===0?1.2:.56,opacity:j%3===0?.38:.3});
  }
  const sx=x+w*s.site.x, sy=y+h*s.site.y, r=s.half/100;
  sv(target,'ellipse',{cx:sx,cy:sy,rx:w*r,ry:h*r,fill:'#fff4da','fill-opacity':.08,
    stroke:'#fff0c9','stroke-width':1.8,'stroke-dasharray':'4 4'});
  line(target,sx-8,sy,sx+8,sy,'#fff3d8',1.5);line(target,sx,sy-8,sx,sy+8,'#fff3d8',1.5);
  sv(root,'rect',{x,y,width:w,height:h,rx:8,fill:'none',stroke:'#9e6f75'});
  text(root,17,218,s.site.name+' · 椭圆显示 1σ 足迹',p.text,13);
  text(root,17,240,'● 钾线示意',p.K,12);
  text(root,128,240,'● 钍系线示意',p.Th,12);
  text(root,344,240,'不是地形实拍',p.base,11,'end');
}
function gamma(root,s){
  initialize(root,'合成伽马谱中的钾线和钍系线；纵轴为任意单位');
  text(root,16,23,'02 / 合成伽马谱 · 无量纲强度',p.text,15);
  const x=38, y=189, w=305,h=139;
  for(let i=0;i<=4;i++){
    const yy=y-h*i/4;
    line(root,x,yy,x+w,yy,p.grid,.8);
    text(root,x-5,yy+3,(i/4).toFixed(2),p.base,9,'end');
  }
  const X=e=>x+(e-.9)/2.2*w;
  for(const e of [1,1.5,2,2.5,3]){
    const xx=X(e); line(root,xx,y-3,xx,y+5,p.base,.8);text(root,xx,207,e.toFixed(1),p.base,10,'middle');
  }
  for(const [e,c] of [[ANVIL.K,p.K],[ANVIL.Th,p.Th]])
    path(root,`M${X(e)} 43 V${y}`,c,{'stroke-dasharray':'4 5',opacity:.65});
  const pp=Array.from({length:150},(_,i)=>{
    const e=.9+i/149*2.2;return (i?'L':'M')+X(e).toFixed(2)+' '+(y-h*anvilSpectrum(e,s)).toFixed(2);
  }).join(' ');
  path(root,pp+' L343 189 L38 189 Z','none',{fill:'#ffb09d','fill-opacity':.10});
  path(root,pp,'#ffdcc7',{'stroke-width':2.3});
  text(root,16,231,'K · 1.46 MeV',p.K,12);
  text(root,165,231,'Th 系 · 2.61 MeV',p.Th,12);
  text(root,343,249,'光子能量（MeV）',p.base,11,'end');
}
function irScene(root,rec){
  initialize(root,'Webb 实际检出铁和镍禁线的静止波长，标记不是观测线形');
  text(root,16,23,'01 / Webb 真实中红外 · 线位置',p.text,15);
  const x=31,w=301,y=134, X=z=>x+w*(z-4.5)/3;
  for(let i=0;i<8;i++){
    const yy=47+i*18;
    path(root,`M24 ${yy} Q102 ${yy-21} 181 ${yy+4} T339 ${yy-13}`,i%2===0?'#ffa887':'#86d4d2',
      {opacity:.13+.03*i,'stroke-width':i%3===0?2:1});
  }
  sv(root,'rect',{x:18,y:96,width:325,height:75,rx:8,fill:'#101423','fill-opacity':.93,stroke:p.grid});
  line(root,x,y,x+w,y,p.base);
  for(const t of [4.5,5,6,7,7.5]){line(root,X(t),y-3,X(t),y+4,p.base);text(root,X(t),y+20,String(t),p.base,10,'middle');}
  for(const [nm,c,t] of [[5.3403,p.fe,'[Fe II]'],[6.636,p.ni,'[Ni II]']]){
    line(root,X(nm),103,X(nm),y,c,2.4);text(root,X(nm),92,t+' '+nm+' μm',c,12,'middle');
  }
  text(root,16,203,'观测的是气体发射，不是岩石矿脉。',p.text,13);
  text(root,16,229,rec.name+' · 背景丝线为示意，非天区图',p.base,12);
}
function flux(root,rec){
  initialize(root,'论文表2的真实地球接收通量及所列误差，铁和镍使用相同比例');
  text(root,16,23,'02 / 谱线积分通量 · 论文表 2',p.text,15);
  const x=34,w=305, X=n=>x+w*n/225;
  text(root,16,44,'地球接收 · 10⁻¹⁵ erg cm⁻² s⁻¹',p.base,12);
  for(const [tag,c,yy,s] of [['[Fe II]',p.fe,86,rec.Fe],['[Ni II]',p.ni,151,rec.Ni]]){
    text(root,16,yy-6,tag+'　'+s[0]+' ± '+s[1],c,13);
    sv(root,'rect',{x,y:yy+5,width:w,height:16,rx:3,fill:'#302839'});
    sv(root,'rect',{x,y:yy+5,width:w*s[0]/225,height:16,rx:3,fill:c,'fill-opacity':.75});
    for(const n of [s[0]-s[1],s[0]+s[1]])line(root,X(n),yy+7,X(n),yy+19,'#fff5e3',1.2);
    line(root,X(s[0]-s[1]),yy+13,X(s[0]+s[1]),yy+13,'#fff5e3',1.2);
  }
  for(const n of [0,50,100,150,200]){line(root,X(n),194,X(n),199,p.base);text(root,X(n),212,String(n),p.base,10,'middle');}
  text(root,16,239,'通量比不等于元素丰度比 · 不外推给铁砧星',p.base,11);
}
const mounts=new WeakMap();
let count=0;
function initStyle(doc){
  if(!doc.querySelector('style[data-anvil-spectrometry]'))doc.head.append(el(doc,'style',css,{'data-anvil-spectrometry':''}));
}
function open(launch,clear,onClose){
  const doc=launch.ownerDocument,key='anvil-'+(++count);
  clear?.();
  const d=el(doc,'dialog','',{class:'anvil-spec','aria-labelledby':key+'-title'});
  const head=el(doc,'header'), h=el(doc,'div'), close=el(doc,'button','关闭');
  h.append(el(doc,'small','地表遥测 / 星际光谱证据'),el(doc,'h2',TITLE,{id:key+'-title'}));head.append(h,close);
  const notice=el(doc,'p',FIC,{class:'anvil-boundary','data-anvil-boundary':''});
  const nav=el(doc,'nav','',{'aria-label':'光谱对象'});
  const planet=el(doc,'button','虚构地表 · 伽马',{ 'data-anvil-mode':'gamma'});
  const crab=el(doc,'button','真实蟹状星云 · 红外',{ 'data-anvil-mode':'webb'});
  nav.append(planet,crab);
  const sites=el(doc,'div','',{class:'anvil-picks',role:'group','aria-label':'测区 / 观测分量'});
  const slide=el(doc,'div','',{class:'anvil-slider'});
  const range=el(doc,'input','',{id:key+'-foot',type:'range',min:8,max:40,step:1,value:10,'data-anvil-footprint':''});
  const wide=el(doc,'button','宽足迹',{ 'data-anvil-wide':''});
  const read=el(doc,'output','',{for:key+'-foot'});
  slide.append(el(doc,'label','足迹相对宽度',{for:key+'-foot'}),range,read,wide);
  const charts=el(doc,'div','',{class:'anvil-charts'});
  const l=sv(charts,'svg',{viewBox:'0 0 362 260',role:'img'}),r=sv(charts,'svg',{viewBox:'0 0 362 260',role:'img'});
  const status=el(doc,'p','',{role:'status','data-anvil-status':''});
  const footer=el(doc,'footer','',{'data-anvil-source':''});
  let mode='gamma',site='ridge',sample='p1b';
  let choices=[];
  function render(){
    const ir=mode==='webb';
    notice.textContent=ir?REAL:FIC;
    slide.hidden=ir;
    planet.setAttribute('aria-pressed',String(!ir));
    crab.setAttribute('aria-pressed',String(ir));
    choices.forEach(([button,id])=>button.setAttribute('aria-pressed',String(id===(ir?sample:site))));
    if(ir){
      const t=WEBB.find(rec=>rec.id===sample);
      irScene(l,t);flux(r,t);
      status.textContent=`${t.name}：[Fe II] ${t.Fe[0]} ± ${t.Fe[1]}；[Ni II] ${t.Ni[0]} ± ${t.Ni[1]}。通量比不是 Ni/Fe 丰度比；不能由这些线断定金铂产量或矿脉。`;
    }else{
      const s=anvilSweep(site,Number(range.value));
      map(l,s,key);gamma(r,s);
      read.textContent=s.half+'%';
      wide.setAttribute('aria-pressed',String(s.half===36));
      status.textContent=`${s.site.name} · 钾线 ${s.K.toFixed(3)} / 钍系线 ${s.Th.toFixed(3)}（合成相对强度）。足迹变宽时，邻近地表的贡献更容易混入。`;
    }
  }
  function select(next){
    mode=next;
    sites.replaceChildren();
    choices=(mode==='webb'?WEBB:SITES).map(s=>{
      const b=el(doc,'button',s.name,{'data-anvil-sample':s.id});
      b.addEventListener('click',()=>{if(mode==='webb')sample=s.id;else site=s.id;render();});
      sites.append(b);return [b,s.id];
    });
    footer.replaceChildren(doc.createTextNode(mode==='webb'
      ? 'Webb/MIRI 的气体红外谱来自真实遗迹；研究用多条线和电离校正推断丰度，爆发机制仍有不确定性。'
      : '真实月球勘探者曾用伽马线比较月面成分；本实验仅借用两条真实线的能量，平面高斯权重与线宽均为教学设定，未校准丰度。'));
    for(const [name,href] of (mode==='webb'?refs.slice(2):refs.slice(0,2))){
      footer.append(doc.createTextNode(' · '),el(doc,'a',name,{href,target:'_blank',rel:'noopener noreferrer'}));
    }
    render();
  }
  planet.addEventListener('click',()=>select('gamma'));crab.addEventListener('click',()=>select('webb'));
  range.addEventListener('input',render);
  wide.addEventListener('click',()=>{range.value=range.value==='36'?'10':'36';render();});
  close.addEventListener('click',()=>d.close());
  d.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();d.close();}
    else if(e.key!=='Tab')e.stopPropagation();
  });
  d.addEventListener('keyup',e=>e.stopPropagation());
  const observer=doc.defaultView?.MutationObserver?new doc.defaultView.MutationObserver(()=>{
    if(!launch.isConnected&&d.open)d.close();
  }):null;
  d.addEventListener('close',()=>{
    observer?.disconnect();d.remove();
    if(launch.isConnected&&!doc.querySelector('dialog[open]'))launch.focus({preventScroll:true});
    onClose(d);
  },{once:true});
  d.append(head,notice,nav,sites,slide,charts,status,footer);
  select('gamma');doc.body.append(d);d.showModal();
  observer?.observe(doc.body,{childList:true,subtree:true});
  return d;
}
export function syncCrabAnvilObservation(app,system,id,reset){
  if(!app)return;
  const active=isAnvilOrbit(system,id), prior=mounts.get(app);
  if(prior){
    if(active)return;
    prior.panel?.close();prior.launch.remove();mounts.delete(app);
  }
  if(!active)return;
  const doc=app.ownerDocument;initStyle(doc);
  const launch=el(doc,'button','轨道伽马测绘',{class:'anvil-orbit-launch','data-crab-anvil-observation':ANVIL.id,'aria-haspopup':'dialog'});
  const item={launch,panel:null};
  launch.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  launch.addEventListener('click',()=>{
    if(!item.panel?.open)item.panel=open(launch,reset,closed=>{if(item.panel===closed)item.panel=null;});
  });
  app.append(launch);mounts.set(app,item);
}
