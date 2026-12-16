import { createObservationShell } from '../_shared/shell.js';
import { ID,SYSTEM,BOUNDARY,SOURCES,VIEWS,GAP_POINT,RING_POINT,opticalDepth,verticalTransmission } from './model.mjs';
const slots=new WeakMap();
const matches=(system,body)=>system===SYSTEM&&body===ID;
const button=(sel,id,label)=>'<button type="button" data-shepherd-'+sel+'="'+id+'">'+label+'</button>';
const shell=createObservationShell({
 id:ID,label:'外环牧羊巨星 · 环缝与影子',matches,
 render({doc,dialog,body,heading,eyebrow,close}){
  const binding=slots.get(doc);if(!binding)return;
  const {stage,wake,app}=binding;
  const controls=stage.shepherdDivision;
  heading.textContent='影子会走，环缝不走';
  eyebrow.textContent='OUTER-RING SHEPHERD / 虚构自然气态行星';
  close.setAttribute('aria-label','退出观测并还原初始机位');
  const low=opticalDepth(GAP_POINT), high=opticalDepth(RING_POINT);
  body.innerHTML=
   '<div class="shep-tools"><div role="group" aria-label="原生近轨机位">'+Object.entries(VIEWS).map(([key,v])=>button('view',key,v.text)).join('')+'</div>'+
   '<div role="group" aria-label="光源与光深对照">'+button('az',-65,'左侧来光')+button('az',65,'右侧来光')+
   '<button type="button" data-shepherd-density>模型光深伪色</button></div>'+
   '<label>模拟太阳方位角 <input type="range" data-shepherd-slider min="-115" max="115" step="1" value="-65"></label>'+
   '<output data-shepherd-readout aria-live="polite"></output></div>'+
   '<p data-shepherd-boundary>'+BOUNDARY+'</p>'+
   '<details><summary>实拍依据与模型读数</summary>'+
   '<p><strong>实拍：</strong>卡西尼看见背景能通过某些窄缝，也看见土星投影横过环带。暗处不一定缺少环粒；环缝也不必完全空。</p>'+
   '<p><strong>模型：</strong>局部只算一层环的光深及理想平行光遮挡。模型缝内 τ≈'+low.toFixed(2)+'，稠密带 τ≈'+high.toFixed(2)+
   '；正入射透过率分别约 '+Math.round(100*verticalTransmission(GAP_POINT))+'% / '+Math.round(100*verticalTransmission(RING_POINT))+
   '%。伪色中青低、金高；不是校准影像、粒径或厚度测量。</p>'+
   '<div class="shep-links"><a href="'+SOURCES.gap+'" target="_blank" rel="noopener noreferrer">NASA / 星环透光缝</a>'+
   '<a href="'+SOURCES.shadow+'" target="_blank" rel="noopener noreferrer">NASA / 行星投影穿过星环</a>'+
   '<a href="'+SOURCES.occultation+'" target="_blank" rel="noopener noreferrer">Cassini UVIS / 掩星光深论文</a></div></details>'+
   '<button type="button" data-shepherd-compact>收起控制，查看全景</button>';
  const actor=doc.createElement('button');actor.type='button';actor.dataset.shepherdRestore='1';actor.hidden=true;actor.textContent='显示环缝控制';dialog.append(actor);
  const slider=body.querySelector('[data-shepherd-slider]');
  const show=o=>{
   for(const b of body.querySelectorAll('[data-shepherd-view]'))b.setAttribute('aria-pressed',String(o.view===b.dataset.shepherdView));
   for(const b of body.querySelectorAll('[data-shepherd-az]'))b.setAttribute('aria-pressed',String(!o.density&&o.az===+b.dataset.shepherdAz));
   body.querySelector('[data-shepherd-density]').setAttribute('aria-pressed',String(o.density));
   slider.value=o.az;slider.setAttribute('aria-valuetext',o.az+' 度');
   body.querySelector('output').textContent=VIEWS[o.view].text+' · '+(o.density?'青低金高 · 仅模型光深':'来光 '+o.az+'° · 暗影移动，环缝位置固定');
  };
  const draw=partial=>{show(controls.set(partial));wake?.();};
  body.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-shepherd-view'))draw({view:b.dataset.shepherdView});
   else if(b.hasAttribute('data-shepherd-az'))draw({az:+b.dataset.shepherdAz,density:false});
   else if(b.hasAttribute('data-shepherd-density'))draw({density:!controls.settings().density});
   else if(b.hasAttribute('data-shepherd-compact')){dialog.dataset.shepherdCompact='yes';app.dataset.shepherdClean='yes';actor.hidden=false;actor.focus({preventScroll:true});}
  });
  actor.addEventListener('click',()=>{
   delete dialog.dataset.shepherdCompact;delete app.dataset.shepherdClean;actor.hidden=true;
   body.querySelector('[data-shepherd-compact]').focus({preventScroll:true});
  });
  slider.addEventListener('input',()=>draw({az:+slider.value,density:false}));
  dialog.addEventListener('close',()=>{delete app.dataset.shepherdClean;controls.reset();wake?.();},{once:true});
  return ()=>show(controls.settings());
 },
});
export function syncShepherdObservation(app,system,body,stage,reset,wake){
 const doc=app.ownerDocument,prior=slots.get(doc);
 const qualified=matches(system,body)&&stage?.shepherdDivision&&stage.primary.userData.shepherdGlobe===true;
 if(!qualified){
  if(prior)slots.delete(doc);
  return shell(app,null,null,reset);
 }
 if(prior&&prior.stage!==stage) shell(app,null,null,reset);
 if(prior?.stage!==stage)slots.set(doc,{stage,wake,app});
 return shell(app,system,body,reset);
}
