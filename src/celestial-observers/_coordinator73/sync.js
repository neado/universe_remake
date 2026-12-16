import {Raycaster,Vector2,Vector3,Quaternion} from 'three';
import {createObservationShell} from '../_shared/shell.js';
import {mountBoreas,isBoreasOrbit} from '../proxima-c-i/index.mjs';
import {mountProximaCiiObserver} from '../proxima-c-ii/observer.atlas.mjs';
import {ACEN_III_VIEWS,createAcenIIIObserver} from '../acen-iii/index.js';
import {ACEN_II_REGIONS,createTolimanIIObservation} from '../acen-ii/observer.mjs';
import {setCenMoonMode,updateCenMoonParentLight} from '../proxima-b-i/globe.mjs';
import {coordinatorMoon} from './identity.js';
import {BASIN as RIGIL_BASIN} from '../acen-i/rigil-i.mjs';

const labels={'proxima-b-i':'Cen-Moon I','proxima-c-i':'北风 Boreas','proxima-c-ii':'诺托斯 Notus','acen-i':'Rigil I','acen-ii':'Toliman II','acen-iii':'Toliman III'};
const science={
 'proxima-b-i':['NASA LRO · 撞击地貌类比','https://science.nasa.gov/moon/lunar-craters/'],
 'proxima-c-i':['NASA · 观测方向与月相','https://science.nasa.gov/moon/moon-phases/'],
 'proxima-c-ii':['NASA · 木卫二 Pwyll 撞击坑','https://science.nasa.gov/resource/pwyll-crater-on-europa/'],
 'acen-i':['LROC · 不对称喷出物观测','https://lroc.im-ldi.com/images/85'],
 'acen-ii':['NASA · 木卫二交错裂隙与双脊','https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/'],
 'acen-iii':['NASA · Galileo 木卫四色彩图','https://science.nasa.gov/resource/global-callisto-in-color/']
};
const details={
 'proxima-b-i':'虚构无气卫星；LRO 只作盆地、坑壁投影和次级坑链类比。母星反光为低亮度模拟；都不是系外实测。',
 'proxima-c-i':'虚构冰卫星。相位和掩光均为示意；母星和环系不作确证。',
 'proxima-c-ii':'虚构冰岩卫星。断崖、撞击射纹、环系和遮光是游戏推演，不是比邻星系实测。',
 'acen-i':'虚构卫星。盆地、台阶、翼状射纹及尺寸均为游戏推演；形态不能反推唯一撞击角。',
 'acen-ii':'虚构卫星。错移冰脊和伪色图均为示意，不是实测光谱或高程。',
 'acen-iii':'虚构卫星。尺寸、轨道和光源角度是构图用设定；不主张真实地貌或照度测量。'
};
const element=(doc,tag,text)=>{const x=doc.createElement(tag);if(text)x.textContent=text;return x;};
const addSources=(doc,parent,id)=>{
 const [name,url]=science[id], a=element(doc,'a',name), p=element(doc,'p',details[id]);
 p.dataset.candidateDisclosure=id; a.href=url;a.target='_blank';a.rel='noopener';parent.append(p,a);
 if(id==='proxima-b-i'){const extra=element(doc,'a','NASA · 月球地照');extra.href='https://science.nasa.gov/moon/moon-phases/';extra.target='_blank';extra.rel='noopener';parent.append(' · ',extra);}
 if(id==='acen-i'){
  const b=element(doc,'a','NASA · Copernicus 裸露岩层');b.href='https://science.nasa.gov/photojournal/central-peak-of-copernicus-crater/';
  b.target='_blank';b.rel='noopener';b.style.marginLeft='9px';parent.append(b);
 }
};
function plateLabel(id){
 return {approach:'外轨远望',basin:'多环撞击盆地',terminator:'低角度晨昏线',antipodes:'背面半球','companion-light':'伴星侧光',relief:'地貌伪彩',polar:'南极巡视',recession:'远离合相'}[id]??id;
}
const modals=['proxima-c-i','proxima-c-ii','acen-iii'].map(id=>createObservationShell({
 id,label:labels[id]+' · 近轨观测',matches:(sys,body)=>sys==='alpha-centauri'&&body===id,
 render({doc,dialog,body,heading,eyebrow,close}){
  eyebrow.textContent='ALPHA CENTAURI · 虚构卫星';
  heading.textContent=labels[id]+' · 近轨观测';
  dialog.style.setProperty('--observation-width',id==='proxima-c-ii'?'1136px':'955px');
  const scope=element(doc,'div');scope.style.cssText='margin:6px 0 8px;padding:5px 9px;border:1px solid #426473;border-radius:7px;font-size:12px';
  addSources(doc,scope,id);scope.querySelector('p').style.margin='0 0 3px';body.append(scope);
  const host=element(doc,'div');host.dataset.candidateHost=id;body.append(host);
  let instance;
  dialog.addEventListener('close',()=>instance?.dispose?.(),{once:true});
  if(id==='proxima-c-i'||id==='proxima-c-ii')return ()=>{
    if(id==='proxima-c-i')instance=mountBoreas(host,{onExit:()=>dialog.open&&dialog.close(),returnFocus:close});
    else instance=mountProximaCiiObserver(host,{route:'atlas-orbit:proxima-c-ii',onExit:()=>dialog.open&&dialog.close()});
  };
  instance=createAcenIIIObserver();
  const canvas=element(doc,'canvas');canvas.width=704;canvas.height=424;canvas.style.cssText='display:block;width:100%;height:auto;max-height:59vh;object-fit:contain;background:#091424';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','虚构 Toliman III 的地貌观测画板');canvas.dataset.acenIiiPlate='1';
  const row=element(doc,'div'),out=element(doc,'output');row.style.cssText='display:flex;flex-wrap:wrap;gap:5px;padding:7px 0';
  host.append(canvas,row,out);
  function draw(view){
   instance.render(canvas.getContext('2d'),{view});canvas.dataset.acenIiiCurrent=view;
   out.textContent=plateLabel(view)+' · 合成观测画板';
   for(const b of row.children)b.setAttribute('aria-pressed',String(b.dataset.acenIiiView===view));
  }
  for(const v of ACEN_III_VIEWS){const b=element(doc,'button',plateLabel(v.id));b.type='button';b.dataset.acenIiiView=v.id;b.onclick=()=>draw(v.id);row.append(b);}
  return ()=>draw('approach');
 }
}));
let inline;
const turns={front:0,east:0.64,west:-0.64,reverse:2.5,north:.33,south:-.37};
const turnName={front:'入场朝向',east:'东侧',west:'西侧',reverse:'背面',north:'北斜',south:'南斜'};
const picker=new Raycaster(),cursor=new Vector2();
function drop(){
 if(!inline)return;
 inline.session?.close?.();inline.panel.remove();inline=null;
}
// The flight input dispatcher asks the exact live stage for tap ownership.
// No independent canvas 'click' listener, so a tap gets at most one ray pick.
export function getTolimanIICanvasSampler(state,api,canvas){
 const stage=api?.data?.grandOrbit;
 if (!inline?.sample || inline.stage!==stage || inline.primary!==stage?.primary ||
     api.renderer.domElement!==canvas || !inline.panel.isConnected ||
     state.view!=='orbit' || state.paused || state.hudHidden || state.cleanView || state.warpMenuOpen ||
     api.transfer || coordinatorMoon(state.systemSpec,state.orbitBody)?.id!=='acen-ii') return null;
 return inline.sample;
}
function syncInline(app,match,api,stage,primary,wake,reset){
 const id=match?.id;
 const key=id==='proxima-b-i'&&primary?.userData?.celestialObserverId===id ||
     id==='acen-i'&&primary?.userData?.coordinatorCandidate===id ||
     id==='acen-ii'&&primary?.userData?.tolimanII===true;
 if(!key){drop();return;}
 if(inline?.primary===primary)return;
 drop();const doc=app.ownerDocument;
 const panel=element(doc,'aside');panel.dataset.candidateOrbit=id;
 panel.style.cssText='position:absolute;left:16px;bottom:max(102px,env(safe-area-inset-bottom));z-index:8;max-width:min(595px,calc(100% - 32px));padding:8px 10px;background:#0c1a2bed;color:#dceafb;border:1px solid #6a94ae;border-radius:9px;font:13px/1.4 system-ui;pointer-events:auto';
 if(id==='proxima-b-i'){panel.style.maxWidth='min(398px,calc(100% - 28px))';panel.style.fontSize='12px';}
 if(!doc.getElementById('coord73-style')){const c=element(doc,'style','#app:is(.hud-hidden,.clean-view,.warp-active) [data-candidate-orbit]{display:none!important}[data-candidate-orbit] button{color:inherit;background:#193750;border:1px solid #598aa1;border-radius:6px;min-height:35px;padding:4px 8px}[data-candidate-orbit] button[aria-pressed="true"]{background:#376274;border-color:#bfe5f5} @media(max-width:600px){[data-candidate-orbit]{bottom:148px!important;max-width:calc(100% - 24px)!important;left:12px!important}}');c.id='coord73-style';doc.head.append(c);}
 const title=element(doc,'strong',labels[id]+' · 原生近轨观察');panel.append(title);
 const row=element(doc,'div');row.style.cssText='display:flex;flex-wrap:wrap;gap:4px;margin:4px 0';
 const info=element(doc,'output','入场朝向');info.dataset.candidateReadout=id;info.setAttribute('aria-live','polite');
 panel.append(row,info);addSources(doc,panel,id);panel.querySelector('p').style.margin='3px 0';
 panel.addEventListener('keydown',e=>{if(e.target instanceof HTMLButtonElement && [' ','Enter'].includes(e.key))e.stopPropagation();});
 const origin=primary.rotation.clone(), session=id==='acen-ii'?createTolimanIIObservation():null;
 let current='front',mode='natural',reflect=false,recordNote='',rigilMode='natural',cenMode='natural';
 const cenNames={natural:'立体日照',grazing:'掠日长影',albedo:'反照率底图'};
 const say=()=>{info.textContent=turnName[current]+(session?' · '+({natural:'自然色',relief:'斜照',survey:'伪色'}[mode])+' · 本次记录 '+session.snapshot().records.length:'')+(id==='acen-i'?(rigilMode==='survey'?' · 伪彩：青=暗坑底、金=新鲜喷出层':' · 自然光：对比暗底、阶壁与翼状射纹'):'')+(id==='proxima-b-i'?' · '+cenNames[cenMode]+' · 模拟母星反光 '+(reflect?'开':'关'):'')+(recordNote?' · '+recordNote:'');};
 const button=(name,key,val,fn)=>{
  const b=element(doc,'button',name);b.type='button';b.setAttribute(key,val);b.onclick=()=>{reset?.();fn();say();wake?.();};row.append(b);return b;
 };
 function updateReflect(){
  const parent=stage.group.getObjectByName('grand-orbit-parent:proxima-b');
  const vec=parent?.getWorldPosition(new Vector3()).sub(primary.getWorldPosition(new Vector3()));
  updateCenMoonParentLight(primary,vec,reflect?.12:0);
 }
 for(const k of Object.keys(turns)){
  button(turnName[k],'data-candidate-turn',k,()=>{
   current=k;recordNote='';
   primary.rotation.copy(origin);
   if(k==='north'||k==='south')primary.rotation.x+=turns[k];else primary.rotation.y+=turns[k];
   row.querySelectorAll('[data-candidate-turn]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.candidateTurn===k)));
  });
 }
 if(id==='acen-i'){
  panel.style.maxWidth='min(535px,calc(100% - 32px))';
  const e=new Vector3(...RIGIL_BASIN).normalize();
  for(const [k,n] of Object.entries({natural:'自然光',survey:'地层伪彩'})){
   const b=button(n,'data-rigil-mode',k,()=>{
    primary.userData.setRigilGeology(k);rigilMode=k;
    row.querySelectorAll('[data-rigil-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.rigilMode===k)));
   });b.setAttribute('aria-pressed',String(k==='natural'));
  }
  button('盆地斜视','data-rigil-basin','1',()=>{
   primary.quaternion.copy(new Quaternion().setFromUnitVectors(e,new Vector3(-.50,.42,.76).normalize()));
   current='front';recordNote='前景主坑：不规则阶地与低处暗底';
   row.querySelectorAll('[data-candidate-turn]').forEach(b=>b.setAttribute('aria-pressed','false'));
  });
 }
 if(id==='proxima-b-i'){const b=button('模拟母星反光','data-candidate-reflect','1',()=>{
    reflect=!reflect;updateReflect();b.setAttribute('aria-pressed',String(reflect));
 });b.setAttribute('aria-pressed','false');
 for(const [k,label] of Object.entries(cenNames)){const modeButton=button(label,'data-cen-light',k,()=>{
  cenMode=k;setCenMoonMode(primary,k);
  row.querySelectorAll('[data-cen-light]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.cenLight===k)));
 });modeButton.setAttribute('aria-pressed',String(k==='natural'));}}
 if(session){
  for(const [k,name] of Object.entries({natural:'自然色',relief:'斜照',survey:'伪色'})){
   button(name,'data-acen-ii-mode',k,()=>{
    mode=k;session.setMode(k);primary.userData.setTolimanIIMode(k);
    row.querySelectorAll('[data-acen-ii-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.acenIiMode===k)));
   });
  }
  for(const region of ACEN_II_REGIONS)button(region.label+' 对准','data-acen-ii-region',region.id,()=>{
   const cameraWorld=api.camera.getWorldPosition(new Vector3());
   const center=primary.getWorldPosition(new Vector3());
   const toward=primary.parent.worldToLocal(cameraWorld).sub(primary.parent.worldToLocal(center)).normalize();
   primary.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(...region.normal),toward));
   recordNote='已对准 '+region.label+'，点击月面记录';
  });
  const c=api.renderer.domElement;
  const sample=(clientX,clientY)=>{
   const rect=c.getBoundingClientRect();
   if (!rect.width || !rect.height) return;
   const x=(clientX-rect.left)/rect.width, y=(clientY-rect.top)/rect.height;
   if (!(x>=0 && x<=1 && y>=0 && y<=1)) return;
   cursor.set(x*2-1,1-y*2);
   primary.updateWorldMatrix(true,false);api.camera.updateWorldMatrix(true,false);
   picker.setFromCamera(cursor,api.camera);
   const hit=picker.intersectObject(primary,false)[0], hitRecord=hit&&session.record(primary.worldToLocal(hit.point.clone()).normalize().toArray());
   recordNote=hitRecord?'记录 '+ACEN_II_REGIONS.find(x=>x.id===hitRecord.id).label:'未命中登记地貌';say();wake?.();
  };
  inline={primary,stage,panel,session,sample};
 }else inline={primary,panel};
 app.append(panel);say();
}
const geologyButton = new WeakMap();
function syncBasinLens(app,stage,visible,reset,wake){
 const old=geologyButton.get(app);
 if(!visible){
  if(old){old.button.remove();geologyButton.delete(app);}
  return;
 }
 if(old?.stage===stage)return;
 old?.button.remove();
 const doc=app.ownerDocument,b=element(doc,'button','多环盆地 · 近察');
 b.type='button';b.dataset.tolimanIiiGeology='1';b.setAttribute('aria-pressed','false');
 b.title='切换近察镜头 · 不改变地形与照明';
 b.style.cssText='position:absolute;top:131px;left:max(72px,env(safe-area-inset-left));z-index:7;min-height:44px;padding:7px 12px;border:1px solid #9eacb4;border-radius:8px;background:#101822e8;color:#e7dcce';
 if(!doc.getElementById('toliman-iii-lens-style')){
  const css=element(doc,'style','#app:is(.hud-hidden,.clean-view,.warp-active) [data-toliman-iii-geology]{display:none}[data-toliman-iii-geology][aria-pressed=true]{border-color:#d8bb89!important;background:#382712!important}@media(max-width:820px){[data-toliman-iii-geology]{top:195px!important;left:10px!important}}@media(max-height:520px){[data-toliman-iii-geology]{top:109px!important;left:10px!important}}');
  css.id='toliman-iii-lens-style';doc.head.append(css);
 }
 b.addEventListener('keydown',e=>{if([' ','Enter'].includes(e.key))e.stopPropagation();});
 b.onclick=()=>{
  reset?.();
  const zoom=stage.tolimanIIIComposition.mode!=='geology';
  stage.tolimanIIIComposition.mode=zoom?'geology':'wide';
  b.textContent=zoom?'多环盆地 · 返回广角':'多环盆地 · 近察';
  b.setAttribute('aria-pressed',String(zoom));
  wake?.();
 };
 app.append(b);geologyButton.set(app,{stage,button:b});
}
export function syncCoordinator73(app, state, api, active, reset, wake){
 const m=active&&state.view==='orbit'?coordinatorMoon(state.systemSpec,state.orbitBody):null;
 for(const sync of modals)sync(app,m?'alpha-centauri':null,m?.id??null,reset);
 const stage=api?.data?.grandOrbit;
 syncBasinLens(app,stage,m?.id==='acen-iii'&&stage?.tolimanIIIComposition,reset,wake);
 syncInline(app,m,api,stage,active,wake,reset);
}
