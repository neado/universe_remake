import { createObservationShell } from '../_shared/shell.js';
import { ID, SYSTEM, SOURCES, HELIOS_M2_PRESETS, getHeliosM2 } from './model.js';
import { setHeliosM2Preset } from './globe.js';

const stateFor=new WeakMap();
const css=`
#app [data-atlas-observation="dshep-ii"]{position:fixed;left:clamp(16px,6.8vw,84px);top:max(133px,calc(128px + env(safe-area-inset-top)));bottom:auto;z-index:24;min-height:44px;border-color:#acd4df;color:#e4f4ef;background:#122734}
#app [data-helios-m2-readout]{position:fixed;left:clamp(16px,6.8vw,84px);top:max(182px,calc(177px + env(safe-area-inset-top)));z-index:23;background:#101b25dd;color:#c9e8e3;border-inline-start:2px solid #89c0c6;padding:5px 8px;font:12px/1.3 system-ui,sans-serif;pointer-events:none}
#app:is(.hud-hidden,.clean-view,.warp-active,.warp-cinema) :is([data-helios-m2-readout],[data-atlas-observation="dshep-ii"]){display:none!important}
.atlas-observation-shell[data-atlas-observation-panel="dshep-ii"]{--observation-bg:#132430;--observation-width:686px;--observation-accent:#add9d5;text-align:left}
.hm-intro{margin:5px 0 9px;color:#d6e8e9}
.hm-views{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.hm-views button{text-align:left;font-weight:650}
.hm-detail{margin:9px 0 0;padding:8px;background:#203846;border-inline-start:2px solid #83b3c4;color:#d8e7e6}
.hm-detail p{margin:1px 0 7px}
.hm-detail p:last-child{margin-bottom:0}
.hm-actual{margin:7px 0;font-size:12px;color:#cde2d9}
@media(max-width:650px){#app [data-atlas-observation="dshep-ii"]{left:12px;top:146px}#app [data-helios-m2-readout]{left:12px;top:196px}}
`;
function render({doc,dialog,body,eyebrow}) {
  const state=stateFor.get(doc);
  eyebrow.textContent='外环牧羊巨星的虚构外卫星 · 同一原生飞行视图';
  body.innerHTML=`<p class="hm-intro">暗带是影子，还是地表本身较暗？用相反的斜光看同一座盆地，再在同一左侧光照下移走假定的暗覆盖。</p>
  <div class="hm-views" role="group" aria-label="真实近轨镜头和模型对照"></div>
  <p class="hm-actual">选择后回到飞行画面；相机不移动飞船。斜光、均匀光和彩度都不是测量值。</p>
  <footer class="hm-detail">
   <p><b>实测类比 · 卡西尼观察土卫八。</b> 实拍过渡带的部分坑底与朝赤道的斜坡有较暗物质；换角度比较时，不应把所有暗处归为阴影。<br><a href="${SOURCES.slopes}" target="_blank" rel="noopener noreferrer">NASA · 土卫八过渡带</a> · <a href="${SOURCES.shadows}" target="_blank" rel="noopener noreferrer">NASA · 暗物质与阴影</a></p>
   <p><b>虚构 · 并未在戴森阵列发现卫星。</b> 扇形暗覆盖、冰岩、地形、比例与斜射光均为游戏示意。未测量成分、坡度、真实反照率或尘埃迁移，图形不代表曾观察到物质滑落。</p>
  </footer>`;
  for(const [key,preset] of Object.entries(HELIOS_M2_PRESETS)){
    const b=doc.createElement('button');b.type='button';b.dataset.heliosM2Mode=key;
    b.textContent=preset.label;b.setAttribute('aria-pressed',String(state?.stage.heliosM2.key===key));
    b.addEventListener('click',()=>{
      if (stateFor.get(doc)!==state||!setHeliosM2Preset(state.stage,key)) return;
      state.note.textContent='合成近轨 · '+preset.status;
      state.note.dataset.heliosM2Readout=key;
      state.reset?.();state.request?.();dialog.close();
    });
    body.querySelector('.hm-views').append(b);
  }
}
const shell=createObservationShell({id:ID,label:'Helios M2 · 冰盆地与暗覆盖',
  matches:(system,id)=>system===SYSTEM&&id===ID,render});
export function syncHeliosM2Observation(app,primary,system,raw,stage,reset,request) {
  const doc=app?.ownerDocument;
  if(!doc)return;
  const active=stage?.primary===primary&&stage?.heliosM2&&primary.name==='grand-orbit-primary:'+ID&&getHeliosM2(system,raw);
  const previous=stateFor.get(doc);
  if(!active || previous?.stage!==stage){
    previous?.note.remove();stateFor.delete(doc);
    if(previous) shell(app,null,null,reset);
  }
  if(active){
    if (!doc.getElementById('helios-m2-style')){
      const style=doc.createElement('style');style.id='helios-m2-style';style.textContent=css;doc.head.append(style);
    }
    let state=stateFor.get(doc);
    if(!state){
      const note=doc.createElement('output');note.dataset.heliosM2Readout=stage.heliosM2.key;
      note.textContent='合成近轨 · '+HELIOS_M2_PRESETS[stage.heliosM2.key].status;
      note.setAttribute('aria-live','polite');app.append(note);
      state={stage,note};stateFor.set(doc,state);
    }
    state.reset=reset;state.request=request;
  }
  shell(app,active?SYSTEM:null,active?ID:null,reset);
}
