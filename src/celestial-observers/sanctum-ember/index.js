import { createObservationShell } from '../_shared/shell.js';
import { ID,SYSTEM,SITES,LIGHTS,BOUNDARY,CANYON_SOURCE,DUNE_SOURCE,emberTarget,setEmberLens } from './model.mjs';
import { setEmberView } from './globe.mjs';

function renderAtlas({doc,body,dialog,heading,eyebrow}){
  heading.textContent='琥珀遗迹沙星 · 怎样判读暗色？';
  eyebrow.textContent='地貌档案 / SURFACE RELIEF';
  dialog.style.setProperty('--observation-accent','#edbf8e');
  dialog.style.setProperty('--observation-bg','#1d1c26');
  dialog.style.setProperty('--observation-width','680px');
  const p=doc.createElement('p');p.textContent=BOUNDARY;p.dataset.emberBoundary='';
  const dl=doc.createElement('dl');
  for(const [name,desc] of [
    ['断谷','固定机位，分别从左、右用低角度模拟光照亮同一条断谷。如果暗线随光向移到另一侧，优先把它读成地形阴影。'],
    ['暗沙','在同一片沙海换成模型反照率：不再用阴影渲染，仍偏暗的沙区是模型赋予的反射差异，不构成矿物鉴定。'],
    ['真实的火星','HiRISE 记录了 Nili Patera 的沙纹变化；这里没有模拟时间、风速或沙丘移动。裂谷、沙海及其相对尺寸都是原创示意。'],
  ]){
    const dt=doc.createElement('dt'),dd=doc.createElement('dd');
    dt.textContent=name;dt.style.color='#edbf8e';dt.style.fontWeight='600';dd.textContent=desc;dd.style.margin='3px 0 12px';dl.append(dt,dd);
  }
  const links=doc.createElement('div');links.style.display='flex';links.style.gap='15px';links.style.flexWrap='wrap';
  for(const [href,label] of [[CANYON_SOURCE,'NASA · 火星浅色岩层和峡谷壁'],[DUNE_SOURCE,'NASA · HiRISE 暗沙和沙纹原图']]){
    const a=doc.createElement('a');a.href=href;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
  }
  body.append(p,dl,links);
}
const syncAtlas=createObservationShell({id:ID,label:'判读暗色',matches:(sys,id)=>sys===SYSTEM&&id===ID,render:renderAtlas});
const controls=new WeakMap();
export function syncEmberObservation(app,system,dest,primary,camera,resetInput,requestFrame){
  if(!app)return;
  const on=primary?.userData?.emberOrbit===ID&&Boolean(emberTarget(system,dest))&&camera?.isPerspectiveCamera;
  syncAtlas(app,on?system.id:null,on?dest.id:null,resetInput);
  let entry=controls.get(app);
  if(entry&&(!on||entry.primary!==primary||entry.camera!==camera)){
    if(entry.camera.zoom===entry.baseline*SITES[entry.site].zoom)setEmberLens(entry.camera,entry.baseline,'global');
    entry.section.remove();controls.delete(app);entry=null;
  }
  if(!on)return;
  const ready=String(primary.material.uniforms.uEmberReady.value===1);
  if(entry){
    if(entry.section.dataset.emberReady!==ready)entry.section.dataset.emberReady=ready;
    return;
  }
  const doc=app.ownerDocument,section=doc.createElement('section'),style=doc.createElement('style');
  section.dataset.emberOrbit='';section.dataset.emberReady=ready;
  section.setAttribute('aria-label','琥珀遗迹沙星地貌巡查');
  style.textContent=`
    [data-ember-orbit]{position:absolute;z-index:6;left:16px;bottom:155px;width:max-content;max-width:min(575px,calc(100vw - 30px));border:1px solid #8e6a55;border-radius:8px;background:#181923e9;color:#fbe8cd;padding:6px 8px;font:12px/1.4 system-ui}
    [data-ember-orbit] button{background:#241f26;color:#fff0e2;border:1px solid #8f715d;border-radius:5px;min-height:34px;padding:3px 7px;touch-action:manipulation}
    [data-ember-orbit] button[aria-pressed=true]{background:#644b38;border-color:#edbc87}
    [data-ember-orbit] .ember-rows{display:flex;gap:4px;flex-wrap:wrap;margin:3px 0}
    [data-ember-orbit] small{display:block;color:#e1b188;max-width:41em}
    #app:is(.hud-hidden,.clean-view,.warp-active) [data-ember-orbit]{display:none}
    @media(max-width:600px){[data-ember-orbit]{left:10px;bottom:calc(209px + env(safe-area-inset-bottom));max-width:calc(100% - 22px)}[data-ember-orbit] button{min-height:44px}}
  `;
  const tools=(map,key)=>{
    const row=doc.createElement('div');row.className='ember-rows';
    for(const [value,text] of map){
      const b=doc.createElement('button');b.type='button';b.textContent=text;b.dataset[key]=value;row.append(b);
    }
    return row;
  };
  const sites=tools([['global','全盘'],['canyon','断谷近看'],['dunes','暗沙近看'],['upland','另一半球']],'emberSite');
  const lights=tools(LIGHTS.map((x,i)=>[x,['自然光','左掠日光','右掠日光','反照率'][i]]),'emberLight');
  const caption=doc.createElement('small');caption.dataset.emberReadout='';
  entry={primary,camera,section,baseline:camera.zoom,site:'global',light:'natural'};
  const draw=()=>{
    setEmberLens(camera,entry.baseline,entry.site);setEmberView(primary,entry.site,entry.light);
    for(const x of sites.children)x.setAttribute('aria-pressed',String(x.dataset.emberSite===entry.site));
    for(const x of lights.children)x.setAttribute('aria-pressed',String(x.dataset.emberLight===entry.light));
    caption.textContent='虚构地形｜'+SITES[entry.site].description+(entry.light==='reflectance'?'｜无地形阴影，非实测':'');
    section.dataset.emberState=entry.site+':'+entry.light;
    requestFrame?.();
  };
  for(const b of sites.children)b.addEventListener('click',()=>{entry.site=b.dataset.emberSite;draw();});
  for(const b of lights.children)b.addEventListener('click',()=>{entry.light=b.dataset.emberLight;draw();});
  section.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  section.append(style,sites,lights,caption);app.append(section);controls.set(app,entry);draw();
}
