import { skyFamily,skyLabel } from './sky-pass.js';
import { endPass,passCue,togglePassGuide } from './sky-navigation.js';

const $=id=>document.getElementById('sky-'+id);
const put=(el,value)=>{if(el.textContent!==value) el.textContent=value;};

export function bindSkyPanel(scene,{beforeJump,photo}) {
  const panel=$('pass'), pick=$('pick'), cue=$('cue'), caption=cue.querySelector('span');
  const guide=$('guide'), start=$('start'), log=$('log'), legs=$('legs'), info=$('info');
  let systemId, lastLock, lastPass;

  function launch(id) {
    if (!scene.wonderMeshes.some(w=>w.spec.id===id&&skyFamily(w.spec))) return false;
    beforeJump();
    return scene.warpToWonder(id,{ passage:true });
  }
  pick.onchange=()=>{ pick.blur(); launch(pick.value); };
  start.onclick=()=> {
    if (scene.skyPass) endPass(scene);
    else launch(pick.value);
  };
  $('photo').onclick=photo;
  guide.onclick=()=>{
    if(scene.skyPass?.done) launch(scene.skyPass.id);
    else togglePassGuide(scene);
  };
  function hide() { panel.hidden=cue.hidden=true; }
  function sync(st,blocked) {
    if (blocked || !st || st.openingActive || st.intraWarp || st.warpState!=='idle' ||
        st.activeDiveActive || st.ringRailTour?.active || st.shipCloseInspect ||
        !['chase','system','cruise','bridge','flyby'].includes(st.cameraMode)) return hide();
    const pass=st.skyPass;
    if (systemId!==st.systemId) {
      systemId=st.systemId;
      lastLock=null;
      const all=scene.wonderMeshes.map(w=>w.spec).filter(skyFamily);
      pick.replaceChildren(...all.map(spec=>new Option(spec.name+' · '+skyLabel(spec),spec.id)));
      const preferred=all.find(s=>s.id==='imp-gas'||s.id==='car-gas'||s.id==='tr1-f');
      if (preferred) pick.value=preferred.id;
    }
    if(lastLock!==scene.lockedWonderId) {
      lastLock=scene.lockedWonderId;
      if([...pick.options].some(o=>o.value===lastLock)) pick.value=lastLock;
    }
    panel.hidden=!pick.options.length;
    log.hidden=!pass;
    put(start,pass?'结束穿行':'天象穿行');
    if (!pass) { lastPass=null;cue.hidden=true;return; }
    if (scene.skyPass!==lastPass) {
      lastPass=scene.skyPass;
      pick.value=pass.id;
      legs.replaceChildren(...pass.names.map(name=>{const el=document.createElement('span');el.textContent=name;return el;}));
    }
    for (const [i,el] of [...legs.children].entries()) {
      el.className=pass.seen&(1<<i)?'seen':pass.index===i?'next':pass.mask&(1<<i)?'saved':'';
    }
    put(guide,pass.done?'再飞一次':pass.assist?'接管':'领航');
    const target=passCue(scene);
    cue.hidden=!target;
    const name=pass.names[pass.index];
    put(info,pass.done?'已穿行 3 / 3 · 自由飞行':(pass.assist?'领航中':'手动飞行')+' · '+pass.distance+' km');
    if(target) {
      cue.style.left=(50+50*target.x)+'%';
      cue.style.top=(50-50*target.y)+'%';
      const direction=Math.abs(target.y)>Math.abs(target.x) ? (target.y>0?'向上':'向下') : (target.x<0?'向左':'向右');
      put(caption,target.offscreen?direction+' '+target.angle+'°':name);
      cue.classList.toggle('outside',target.offscreen);
    }
  }
  return {launch,sync,hide};
}
