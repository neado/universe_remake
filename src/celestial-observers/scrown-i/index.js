import {createObservationShell} from '../_shared/shell.js';
import {ID,SYSTEM,ROUTE,SOURCES,VIEWS,getSanctumIHost} from './model.js';
import {setSanctumIView} from './globe.js';

const mounted=new WeakMap();
const css=`
#app [data-atlas-observation="scrown-i"]{position:fixed;bottom:105px;left:clamp(16px,5.8vw,86px);z-index:24;min-height:44px;border-color:#d2b88a;background:#28251f;color:#fff1d8}
#app [data-scrown-i-readout]{position:fixed;bottom:150px;left:clamp(16px,5.8vw,86px);z-index:24;background:#171d28e8;color:#f1ddba;border-inline-start:2px solid #c7a36f;font:12px/1.25 system-ui,sans-serif;padding:5px 7px;pointer-events:none}
#app:is(.hud-hidden,.clean-view,.warp-active,.warp-cinema) :is([data-scrown-i-readout],[data-atlas-observation="scrown-i"]){display:none!important}
.atlas-observation-shell[data-atlas-observation-panel="scrown-i"]{--observation-width:716px;--observation-bg:#242931;--observation-accent:#e7cca3;text-align:left}
.si-intro{margin:5px 0 9px;color:#e1e3da}
.si-step{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:4px 0 8px}
.si-step button{background:#33373d;color:#f1eedf;border-color:#a19482;min-height:46px}
.si-cameras{display:flex;flex-wrap:wrap;gap:6px}
.si-cameras button{min-height:44px}
.si-cite{margin-top:8px;padding:8px 9px;background:#32383e;border-inline-start:2px solid #c7a36f;color:#ebe7dc}
.si-cite p{margin:0 0 7px}
.si-cite p:last-child{margin:0}
.si-hint{font-size:12px;color:#d4ded8;margin:7px 0 0}
@media(max-width:580px){#app [data-atlas-observation="scrown-i"]{bottom:150px;left:12px}#app [data-scrown-i-readout]{bottom:197px;left:12px}.si-step{grid-template-columns:1fr}.si-step button{text-align:left}}
`;
function draw({doc,body,dialog,eyebrow}) {
  const m=mounted.get(doc);
  eyebrow.textContent='金环冠冕巨星的虚构卫星 · 原生近轨地貌对照';
  body.innerHTML=`<p class="si-intro">同一个近景，依次看旧坑、后来把旧坑缘截断的新坑，以及叠到两者之上的浅色喷出物。不要只凭亮色判断先后。</p>
   <div class="si-step" aria-label="同机位撞击叠压对照" role="group"></div>
   <div class="si-cameras" aria-label="原生镜头" role="group"></div>
   <p class="si-hint">按钮调整真实飞行视图里的镜头和模型，未移动飞船。旧坑重建和隐藏射纹均是对照，不是发现的历史影像。</p>
   <footer class="si-cite">
    <p><b>实测类比 · 月球。</b> LRO 拍到哥白尼坑的浅色射纹覆盖邻区较老物质，也拍到喷出物留下的次级坑和刮痕。<br><a href="${SOURCES.overlap}" target="_blank" rel="noopener noreferrer">NASA · 哥白尼坑喷出物</a> · <a href="${SOURCES.secondaries}" target="_blank" rel="noopener noreferrer">NASA · 次级坑及刮痕</a> · <a href="${SOURCES.peaks}" target="_blank" rel="noopener noreferrer">LROC · 中央峰斜光</a></p>
    <p><b>虚构 · 无 Sanctum I 实测。</b> 两次撞击、岩石颜色、深度、尺度与照明均为模型。接触关系只是解释相对先后，不能推出绝对年龄、撞击方向或物质组成。</p>
   </footer>`;
  for(const [row,keys] of [['.si-step',['before','relief','overlap']],['.si-cameras',['home','peak','secondaries','limb']]]){
    for(const id of keys){
      const view=VIEWS[id],b=doc.createElement('button');
      b.type='button';b.dataset.scrownIView=id;b.textContent=view.menu;
      b.setAttribute('aria-pressed',String(m?.stage.sanctumI.key===id));
      b.addEventListener('click',()=>{
        if(mounted.get(doc)!==m||!setSanctumIView(m.stage,id))return;
        m.note.textContent='模型 · '+view.status;m.note.dataset.scrownIReadout=id;
        m.reset?.();m.wake?.();dialog.close();
      });
      body.querySelector(row).append(b);
    }
  }
}
const syncShell=createObservationShell({id:ID,label:'Sanctum I · 撞击先后',
  matches:(system,id)=>system===SYSTEM&&id===ID,render:draw});
export function syncSanctumI(app,primary,system,raw,stage,reset,wake) {
  const doc=app?.ownerDocument;if(!doc)return;
  const active=primary&&stage?.primary===primary&&stage.sanctumI&&
    primary.name==='grand-orbit-primary:'+ID&&primary.userData.sanctumI===ID&&getSanctumIHost(system,raw);
  const old=mounted.get(doc);
  if(!active||old?.stage!==stage){
    if(old){old.note.remove();mounted.delete(doc);syncShell(app,null,null,reset);}
  }
  if(active){
    if(!doc.getElementById('scrown-i-observation-style')){
      const style=doc.createElement('style');style.id='scrown-i-observation-style';style.textContent=css;doc.head.append(style);
    }
    let m=mounted.get(doc);
    if(!m){
      const note=doc.createElement('output');note.dataset.scrownIReadout=stage.sanctumI.key;
      note.textContent='模型 · '+VIEWS[stage.sanctumI.key].status;note.setAttribute('aria-live','polite');
      app.append(note);m={stage,note,route:ROUTE};mounted.set(doc,m);
    }
    m.reset=reset;m.wake=wake;
  }
  syncShell(app,active?SYSTEM:null,active?ID:null,reset);
}
