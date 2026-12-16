import {createObservationShell} from '../_shared/shell.js';
import {M2_ID,M2_SYSTEM,resolveNebulaM2Mother} from './globe.js';

const contexts=new WeakMap(), controls=new WeakMap();
const data={
 west:['西侧掠射','从左侧照亮冰筏陡缘。以冰块内的细条纹为参照，辨认不同时向的表面。'],
 east:['东侧掠射','更换灯光方向，同一条冰筏边缘的明暗互换。能翻转的明暗并非固有色斑。'],
 albedo:['反照率示意','关闭由高度引起的方向性阴影。较暗的填隙和较浅的冰筏仍在；颜色不是成分测量。'],
};
const bind=createObservationShell({ id:M2_ID,label:'Nebula M2 · 冰筏光照',matches:(s,id)=>s===M2_SYSTEM&&id===M2_ID,
 render({doc,dialog,body,heading,eyebrow}) {
  const context=contexts.get(doc);
  if(!context?.stage)return;
  heading.textContent='同一片冰筏：哪些暗纹会随灯光翻转？';
  eyebrow.textContent='Nebula M2 · 虚构固体冰卫星';
  dialog.classList.add('ct2-dock');
  body.innerHTML=`<div class="ct2-row" role="group" aria-label="冰筏照明方式">
    ${Object.entries(data).map(([k,v])=>`<button data-ct2-light="${k}" type="button" aria-pressed="false">${v[0]}</button>`).join('')}</div>
    <p data-ct2-readout role="status"></p>
    <p class="ct2-science">游戏内冰卫星，不是星云或梅西耶 M2。伽利略号拍到木卫二混沌区破碎并转向的冰板。本景仅借鉴形貌；无实测成分、尺寸或地下海洋。仅改变卫星的模拟照明。</p>
    <a href="https://science.nasa.gov/photojournal/pj-chaotic-terrain-on-europa-in-very-high-resolution/" target="_blank" rel="noopener noreferrer">NASA/JPL · 木卫二 Conamara Chaos</a>`;
  const buttons=[...body.querySelectorAll('[data-ct2-light]')];
  const set=key=>{
   context.stage.primary.userData.setNebulaM2(key);
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.ct2Light===key));
   body.querySelector('[data-ct2-readout]').textContent=data[key][1];
   context.wake?.();
  };
  for(const b of buttons)b.onclick=()=>set(b.dataset.ct2Light);
  dialog.addEventListener('close',()=>{
   context.stage.primary.userData.setNebulaM2('west');
   context.wake?.();
  },{once:true});
  set('west');
 },
});
function css(doc) {
 if(doc.getElementById('ct2-style'))return;
 const s=doc.createElement('style');s.id='ct2-style';
 s.textContent=`
  .atlas-observation-launch[data-atlas-observation="ctitan-ii"],[data-ct2-lens]{position:absolute;top:130px;left:max(72px,env(safe-area-inset-left));bottom:auto;max-width:calc(100% - 87px);min-height:44px;z-index:8;font:650 13px system-ui;pointer-events:auto}
  [data-ct2-lens]{top:180px;padding:7px 14px;color:#cfe0f1;background:#162939;border:1px solid #77b3be;border-radius:8px}
  [data-ct2-lens][aria-pressed=true]{background:#26566c;color:#fff}
  #app:is(.hud-hidden,.clean-view,.warp-active) [data-ct2-lens]{display:none}
  dialog.ct2-dock{position:fixed;inset:auto 0 max(12px,env(safe-area-inset-bottom));margin:0 auto;width:min(665px,calc(100vw - 20px));padding:8px 12px;background:#071525f2;border-color:#83b4c4}
  dialog.ct2-dock::backdrop{background:transparent}
  .ct2-dock .atlas-observation-header h2{font-size:clamp(14px,2.6vw,19px)}
  .ct2-dock .ct2-row{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}
  .ct2-dock .ct2-row button,.ct2-dock .atlas-observation-header button{min-height:36px;font-size:12px;white-space:nowrap}
  .ct2-dock p{margin:4px 0;font-size:11.5px}
  .ct2-dock p.ct2-science,.ct2-dock a{font-size:10.5px;color:#b9d3e1}
  @media(max-width:820px){.atlas-observation-launch[data-atlas-observation="ctitan-ii"],[data-ct2-lens]{top:195px;left:max(9px,env(safe-area-inset-left))}[data-ct2-lens]{top:243px}}
  @media(max-height:520px){.atlas-observation-launch[data-atlas-observation="ctitan-ii"],[data-ct2-lens]{top:109px;left:max(9px,env(safe-area-inset-left))}[data-ct2-lens]{top:157px}}
 `;
 doc.head.append(s);
}
export function syncNebulaM2(app,stage,system,body,reset,wake){
 const active=Boolean(stage?.nebulaM2Lens&&stage.primary.userData.nebulaM2&&resolveNebulaM2Mother(system,body));
 const old=controls.get(app);
 if(!active){
  if(old){old.button.remove();old.stage.nebulaM2Lens.near=false;controls.delete(app);contexts.delete(app.ownerDocument);}
  bind(app,null,null,reset);
  return;
 }
 if(!old||old.stage!==stage){
  old?.button.remove();
  const doc=app.ownerDocument;css(doc);
  contexts.set(doc,{stage,wake});
  const button=doc.createElement('button');
  button.type='button';button.dataset.ct2Lens='1';button.textContent='冰筏区 · 近察';
  button.setAttribute('aria-pressed','false');
  button.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key))e.stopPropagation();});
  button.onclick=()=>{
   reset?.();const v=stage.nebulaM2Lens;v.near=!v.near;
   button.setAttribute('aria-pressed',String(v.near));
   button.textContent=v.near?'冰筏区 · 返回广角':'冰筏区 · 近察';wake?.();
  };
  app.append(button);controls.set(app,{button,stage});
 }
 bind(app,M2_SYSTEM,M2_ID,reset);
}
