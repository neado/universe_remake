import { Raycaster, Vector2, Sphere, Vector3 } from 'three';

const $ = id => document.getElementById(id);

export function bindDriftHelm({scene, input, ledger, session}) {
  const thrust=$('drift-thrust'), brake=$('drift-brake'), note=$('drift-note');
  const atlas=$('btn-atlas-session');
  const coarse=matchMedia('(any-pointer:coarse)');
  const hold=(button,key)=>{
    button.onpointerdown=e=>{
      if (e.button!==0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      input[key]=true;
    };
    button.onlostpointercapture=button.onpointerup=button.onpointercancel=()=>{input[key]=false;};
  };
  hold(thrust,'driftForward');
  hold(brake,'driftBrake');
  let last=null, timer=0;
  function message(text) {
    clearTimeout(timer);
    note.hidden=false;
    note.textContent=text;
    timer=setTimeout(()=>{note.hidden=true;},5200);
  }
  const ray=new Raycaster(), center=new Vector3(), point=new Vector3();
  function pick(x,y) {
    if (!scene.skyPass?.free || !scene.canSteerShip()) return false;
    ray.setFromCamera(new Vector2(2*x/innerWidth-1,1-2*y/innerHeight),scene.camera);
    let selected, best=Infinity;
    for (const {mesh,spec} of scene.wonderMeshes) {
      if(!spec.planetType) continue;
      mesh.getWorldPosition(center);
      if (!ray.ray.intersectSphere(new Sphere(center,spec.radius),point)) continue;
      const d=point.distanceTo(scene.camera.position);
      if (d<best) { selected=spec.id; best=d; }
    }
    if (!selected) return false;
    session.openBody(selected);
    return true;
  }
  function sync(st) {
    const p=scene.skyPass;
    const drifting=st.freeDrift && scene.canSteerShip();
    document.body.classList.toggle('free-drift',!!drifting);
    atlas.disabled=!!(st.intraWarp||st.homeportArrival||st.warpState!=='idle'||scene.undockState?.active);
    const label=drifting && p.item.spec.planetType ? '近轨与地表' : '深空远征';
    if(atlas.textContent!==label) atlas.textContent=label;
    thrust.hidden=brake.hidden=!drifting || !coarse.matches;
    if (thrust.hidden) input.driftForward=input.driftBrake=false;
    if (!drifting) {
      note.hidden=true;
      if (!st.freeDrift) last=null;
      return;
    }
    if (p!==last) {
      last=p;
      message(p.item.spec.planetType ? '点选眼前的星球，进入近轨与地表' : '自由驾驶　·　拖动转向，W 推进，K 刹停');
    }
    if (p.newNote) {
      message((ledger.persistent?'远征记录':'本次记录')+'　·　'+p.newNote);
      p.newNote=null;
    }
  }
  return {pick,sync};
}
