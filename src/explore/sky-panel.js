import { skyFamily,skyLabel } from './sky-pass.js';
import { passCue,togglePassGuide } from './sky-navigation.js';
import { echoReceiver,readBearing } from './echo-bearing.js';
import { leaveCourse } from './free-drift.js';

const $=id=>document.getElementById('sky-'+id);
const put=(el,value)=>{if(el.textContent!==value) el.textContent=value;};

export function bindSkyPanel(scene,{beforeJump,photo,audio,thrust}) {
  const panel=$('pass'), pick=$('pick'), cue=$('cue'), caption=cue.querySelector('span');
  const guide=$('guide'), start=$('start'), log=$('log'), legs=$('legs'), info=$('info');
  const bearing=$('bearing'), probe=$('ping'), hint=$('hint'), drive=$('thrust');
  const receiver=echoReceiver(scene,audio);
  const touch=matchMedia('(pointer:coarse)');
  const km=new Intl.NumberFormat('zh-CN');
  // Measure the panel on layout changes, never after every flight HUD write.
  let panelBounds;
  const measure=()=>{panelBounds=panel.hidden?null:panel.getBoundingClientRect();};
  new ResizeObserver(measure).observe(panel);
  window.addEventListener('resize',measure);
  const defaultHint=hint.textContent;
  function ping() {
    if (!panel.hidden && !probe.hidden) receiver.ping();
  }
  probe.onclick=ping;
  drive.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    e.preventDefault();
    drive.setPointerCapture(e.pointerId);
    thrust(true);
  };
  drive.onlostpointercapture=drive.onpointercancel=drive.onpointerup=()=>thrust(false);
  let systemId, lastLock, lastPass;

  function launch(id, resumeSeen = 0) {
    if (!scene.wonderMeshes.some(w=>w.spec.id===id&&skyFamily(w.spec))) return false;
    beforeJump();
    return scene.warpToWonder(id,{ passage:true, resumeSeen });
  }
  pick.onchange=()=>{ pick.blur(); launch(pick.value); };
  start.onclick=()=> {
    if (scene.skyPass) leaveCourse(scene);
    else launch(pick.value);
  };
  $('photo').onclick=photo;
  guide.onclick=()=>{
    if(scene.skyPass?.done) launch(scene.skyPass.id);
    else togglePassGuide(scene);
  };
  function hide() {
    panel.hidden=cue.hidden=true;
    receiver.hide();
    thrust(false);
  }
  function sync(st,blocked,unidentified = false) {
    if (blocked || !st || st.openingActive || st.intraWarp || st.warpState!=='idle' ||
        st.activeDiveActive || st.ringRailTour?.active || st.shipCloseInspect ||
        !['chase','system','cruise','bridge','flyby'].includes(st.cameraMode)) return hide();
    const pass=st.skyPass;
    if (pass && st.cameraMode === 'system') return hide();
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
    put(start,pass ? '自由探索' : '天象穿行');
    if (!pass) {
      lastPass=null;
      cue.hidden=true;
      receiver.hide();
      thrust(false);
      return;
    }
    if (scene.skyPass!==lastPass) {
      lastPass=scene.skyPass;
      pick.value=pass.id;
      legs.replaceChildren(...pass.names.map(name=>{const el=document.createElement('span');el.textContent=name;return el;}));
    }
    for (const [i,el] of [...legs.children].entries()) {
      el.className=pass.seen&(1<<i)?'seen':pass.index===i?'next':pass.mask&(1<<i)?'saved':'';
    }
    put(guide,pass.done?'再飞一次':pass.assist?'接管':'领航');
    // The echo dial is for identifying a source. Known destinations already
    // have a projected waypoint and a direct steering instruction.
    const reading=unidentified ? receiver.update() : receiver.hide();
    bearing.hidden=probe.hidden=!reading;
    drive.hidden=!touch.matches || pass.assist || pass.done;
    if (drive.hidden) thrust(false);
    hint.hidden=pass.done;
    put(hint,pass.assist ? '拖动画面即可接管飞船' : reading ?
      (touch.matches ? '拖动转向，让青色光点靠近中线' : '拖动转向，让青色光点靠近中线 · E 探测 · W 推进')
      : touch.matches ? '拖动画面转向 · 按住推进或选择领航' : defaultHint);
    if (reading) {
      bearing.classList.toggle('aligned',reading.aligned);
      bearing.style.setProperty('--offset',Math.max(2,Math.min(98,50+reading.yaw*1.85))+'%');
      if (!reading.aligned) {
        cue.hidden=true;
        put(info,reading.direction+' '+Math.max(1,Math.round(Math.abs(reading.correction)))+'°');
        return;
      }
    }
    const distance=km.format(pass.distance)+' km';
    if (pass.done || pass.assist) {
      cue.hidden=true;
      put(info,pass.done?'已完成 3 / 3 航点':unidentified?'追踪回波':'领航中 · '+distance);
      return;
    }
    const aim=reading || readBearing(scene.skyPass,scene.shipPos,scene.shipForward);
    put(info,aim.aligned?'已对准 · 推进':aim.direction+' '+Math.max(1,Math.round(Math.abs(aim.correction)))+'°');
    const target=passCue(scene,{width:innerWidth,height:innerHeight,panel:panelBounds,touch:touch.matches});
    cue.hidden=!target;
    if (!target) return;
    cue.style.setProperty('--cue-x',(50+50*target.x)+'vw');
    cue.style.top=(50-50*target.y)+'%';
    cue.classList.toggle('outside',target.offscreen);
    if (target.offscreen) cue.style.setProperty('--direction',target.arrow+'rad');
    cue.classList.toggle('locked',aim.aligned);
    // An anonymous return must not identify its body or range before contact.
    if (unidentified) {
      const range = pass.distance / (scene.skyPass.radius * 10);
      const period = Math.min(2.4,.45 + .85*range + target.angle*.015);
      cue.style.setProperty('--beat',period.toFixed(2)+'s');
    }
    put(caption,unidentified ? (aim.aligned?'沿回波前进':'寻找回波') : pass.names[pass.index]+' · '+distance);
  }
  return {launch,sync,hide,ping};
}
