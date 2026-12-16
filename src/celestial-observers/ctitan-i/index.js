import {createObservationShell} from '../_shared/shell.js';
import {NEBULA_I_ID,NEBULA_I_SYSTEM,NEBULA_I_BOUNDARY,NEBULA_I_SOURCES,NEBULA_I_VIEWS,DEFAULT_NEBULA_I} from './model.js';
const scenes=new WeakMap();
const isNebulaI=(sys,id)=>sys===NEBULA_I_SYSTEM&&id===NEBULA_I_ID;
const sunlight=[[7,'低角光 7°'],[26,'中角光 26°'],[49,'高角光 49°']];
const buttons=(options,key)=>options.map(([id,label])=>'<button type="button" data-nebula-i-'+key+'="'+id+'">'+label+'</button>').join('');
const shell=createObservationShell({
 id:NEBULA_I_ID, label:'Nebula M1 · 赤道脊', matches:isNebulaI,
 render({doc,dialog,body,heading,eyebrow,close}){
  const binding=scenes.get(doc);
  if(!binding)return;
  const {stage,wake}=binding,s=stage.nebulaIRidge;
  heading.textContent='沿着赤道脊追光';
  eyebrow.textContent='NEBULA M1 / 虚构固体卫星';
  close.setAttribute('aria-label','退出观测，恢复入场画面');
  body.innerHTML=
   '<div class="nebi-tools"><div role="group" aria-label="观察方向">'+buttons(Object.entries(NEBULA_I_VIEWS).map(([id,o])=>[id,o.name]),'view')+'</div>'+
   '<div role="group" aria-label="模型照明">'+buttons(sunlight,'sun')+
   '<button type="button" data-nebula-i-albedo>无照明底色</button></div>'+
   '<label>光源相对模型赤道仰角 <input type="range" data-nebula-i-angle min="4" max="54" step="1" value="26"></label>'+
   '<output data-nebula-i-readout aria-live="polite"></output></div>'+
   '<p data-nebula-i-boundary>'+NEBULA_I_BOUNDARY+'</p>'+
   '<details><summary>图像依据与推论</summary>'+
   '<p><b>观测：</b>卡西尼拍到土卫十八 Pan 的固体赤道脊与粗糙核心；不同卫星的脊厚与轮廓并不相同。<b>推论：</b>环粒堆积可以解释部分实拍形貌，不证明虚构卫星在环隙内形成。无尘雾或大气实测，画面中的母星距离为构图。</p>'+
   '<div class="nebi-links"><a href="'+NEBULA_I_SOURCES.pan+'" target="_blank" rel="noopener noreferrer">NASA / Cassini 观察 Pan</a>'+
   '<a href="'+NEBULA_I_SOURCES.compare+'" target="_blank" rel="noopener noreferrer">NASA / 三颗环卫星对照</a>'+
   '<a href="'+NEBULA_I_SOURCES.accretion+'" target="_blank" rel="noopener noreferrer">Charnoz 等 / 形成假说</a></div></details>'+
   '<button type="button" data-nebula-i-hide>收起面板，查看近轨</button>';
  const restore=doc.createElement('button');
  restore.type='button';restore.dataset.nebulaIRestoreView='1';restore.textContent='显示赤道脊控制';restore.hidden=true;dialog.append(restore);
  const angle=body.querySelector('[data-nebula-i-angle]');
  const show=(current)=>{
   for(const b of body.querySelectorAll('[data-nebula-i-view]'))b.setAttribute('aria-pressed',String(current.view===b.dataset.nebulaIView));
   for(const b of body.querySelectorAll('[data-nebula-i-sun]'))b.setAttribute('aria-pressed',String(!current.albedo&&current.sun===+b.dataset.nebulaISun));
   body.querySelector('[data-nebula-i-albedo]').setAttribute('aria-pressed',String(current.albedo));
   angle.value=current.sun;angle.setAttribute('aria-valuetext',current.sun+' 度');
   body.querySelector('[data-nebula-i-readout]').textContent=
    NEBULA_I_VIEWS[current.view].name+' · '+(current.albedo?'模型底色（非标定反照率）':current.sun+'° 模拟光源 · 观察脊对核心投影')+
    ' · 同一地形';
  };
  const set=o=>{show(s.set(o));wake?.();};
  body.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-nebula-i-view'))set({view:b.dataset.nebulaIView});
   else if(b.hasAttribute('data-nebula-i-sun'))set({sun:+b.dataset.nebulaISun,albedo:false});
   else if(b.hasAttribute('data-nebula-i-albedo'))set({albedo:!s.settings().albedo});
   else if(b.hasAttribute('data-nebula-i-hide')){dialog.dataset.nebulaICompact='yes';restore.hidden=false;restore.focus({preventScroll:true});}
  });
  restore.addEventListener('click',()=>{
   delete dialog.dataset.nebulaICompact;restore.hidden=true;
   body.querySelector('[data-nebula-i-hide]').focus({preventScroll:true});
  });
  angle.addEventListener('input',()=>set({sun:+angle.value,albedo:false}));
  dialog.addEventListener('close',()=>{s.reset();wake?.();},{once:true});
  return ()=>show(s.settings());
 },
});
export function syncNebulaIRidge(app,systemId,body,stage,reset,wake){
 const exact=isNebulaI(systemId,body?.id)&&stage?.primary?.userData.nebulaIRidge===true&&stage.nebulaIRidge;
 const doc=app.ownerDocument,prior=scenes.get(doc);
 if(!exact){
  if(prior)scenes.delete(doc);
  return shell(app,null,null,reset);
 }
 if(prior&&prior.stage!==stage){shell(app,null,null,reset);stage.nebulaIRidge.set(DEFAULT_NEBULA_I);}
 if(prior?.stage!==stage)scenes.set(doc,{stage,wake});
 return shell(app,systemId,body.id,reset);
}
