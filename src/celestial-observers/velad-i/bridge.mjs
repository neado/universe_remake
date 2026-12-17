import { atlas6Identity } from '../_coordinatorAtlas6/identity.mjs';
import { REMNANT_I, REMNANT_BANDS } from './model.mjs';
import { createRemnantIObserver, bindRemnantStageLight } from './globe.mjs';
import { bindRemnantIControls } from './controls.mjs';

const observers = new WeakMap(), mounts = new WeakMap();
const views = [
  ['rift', '断崖', .06, .18, -.12],
  ['basin', '撞击盆地', -.14, .85, .18],
  ['far', '背面', .32, -2.55, .09],
];

// The coordinator checks the catalog and parent before admitting the primary.
// Keep the same mesh for warp prewarming, flight and all three comparisons.
export function makeRemnantGlobe(THREE, radius, quality) {
  const observer = createRemnantIObserver(THREE, {
    scope: {...REMNANT_I, isMoon:true}, radius, quality, lightOnlyRelief:true,
  });
  observers.set(observer.mesh, { observer, view:views[0] });
  return observer.mesh;
}

function pose(entry, view) {
  entry.view = view;
  const [, , x, y, z] = view;
  entry.observer.mesh.rotation.set(x, y, z, 'YXZ');
}

export function frameRemnantOrbit(THREE, stage, {originX=0, originZ=0, aspect=1.6}={}) {
  const globe = stage?.primary, entry = observers.get(globe), R = stage?.scale?.radius;
  if (!entry || entry.framed || !(R>0)) return false;
  const parent = stage.group.getObjectByName('grand-orbit-parent:' + REMNANT_I.parentId);
  if (!parent) return false;
  entry.framed = true;
  pose(entry, views[0]);
  // Keep the parent's native material, range and illumination. Frame the pair
  // from the arrival point, not the moving ship. Do not scale the moon.
  const range = parent.position.distanceTo(new THREE.Vector3(originX, 0, originZ));
  stage.frameParent = ratio => {
    const w = THREE.MathUtils.smoothstep(ratio, .54, 1.58);
    const a = .26 + .36*w, elevation = .32 - .16*w;
    const depth = Math.cos(elevation)*range;
    parent.position.set(originX - Math.sin(a)*depth, Math.sin(elevation)*range, originZ - Math.cos(a)*depth);
    globe.position.set(originX + (.04+.41*w)*R, (-.20+.09*w)*R, originZ - Math.max(2.56, 2.05/Math.max(.34,ratio))*R);
  };
  stage.frameParent(aspect);
  const towardArrivalEye=new THREE.Vector3(originX,0,originZ).sub(globe.position);
  const unbindLighting=bindRemnantStageLight(entry.observer,towardArrivalEye);
  const {update, dispose} = stage;
  stage.update = (time, dt, ship, reduce) => {
    // Stop only this moon's slow spin so toggling relief never loses registration.
    const yaw = globe.rotation.y;
    update(time, dt, ship, reduce);
    globe.rotation.y = yaw;
  };
  stage.dispose = retireMaterial => {
    if (entry.observer.disposed) return;
    entry.detach?.();
    unbindLighting();
    entry.observer.dispose({releaseMesh:false});
    observers.delete(globe);
    dispose(retireMaterial);
  };
  return true;
}

const css = `
#app [data-remnant-orbit]{position:fixed;z-index:24;bottom:102px;left:clamp(16px,5.8vw,86px);width:min(294px,88vw);padding:10px 12px;background:#101c2dea;color:#dcebf8;border:1px solid #7891aa80;border-radius:12px;box-sizing:border-box;text-align:left;pointer-events:auto;font:12px/1.4 system-ui,sans-serif}
#app [data-remnant-orbit] strong{color:#efc598;letter-spacing:.04em}
#app [data-remnant-orbit] div{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:6px}
#app [data-remnant-orbit] button{padding:3px 1px;min-height:37px;border-radius:6px;font:inherit;background:#21324a;border:1px solid #617d95;color:#dcebf8;cursor:pointer}
#app [data-remnant-orbit] button[aria-pressed=true]{color:#14263b;background:#bad8ed;border-color:#b7e1ff}
#app [data-remnant-orbit] button:focus-visible{outline:2px solid #efc598}
#app [data-remnant-orbit] p{grid-column:1/-1;padding:0;margin:2px 0;color:#c5d6e6;font:11px/1.4 system-ui,sans-serif}
#app:is(.hud-hidden,.clean-view,.warp-active,.warp-cinema) [data-remnant-orbit]{display:none!important}
@media(max-width:580px){#app [data-remnant-orbit]{bottom:136px;left:12px}#app [data-remnant-orbit] button{min-height:42px}}
`;

export function syncRemnantOrbit(app, primary, system, raw, reset, wake) {
  const doc = app?.ownerDocument;
  if (!doc) return;
  const entry = observers.get(primary);
  const active = entry?.framed && !entry.observer.disposed &&
    primary.name === 'grand-orbit-primary:' + REMNANT_I.id &&
    atlas6Identity(system, raw)?.route === REMNANT_I.route;
  const old = mounts.get(app);
  if (old && (!active || old !== entry)) old.detach();
  if (!active || old === entry) return;
  mounts.set(app, entry);
  const root = doc.createElement('section');
  root.dataset.remnantOrbit = REMNANT_I.id;
  root.setAttribute('aria-label', 'Remnant I · 模拟观测');
  root.innerHTML = '<style>' + css + '</style><strong>REMNANT I</strong> · 姿态模拟 / 聚焦模式按 M' +
    '<div role="group" aria-label="模型朝向"></div>';
  const poses = root.querySelector('div'), observer = entry.observer;
  const refresh = () => {
    root.dataset.band = observer.band.id;
    root.dataset.pose = entry.view[0];
    for (const b of poses.children) b.setAttribute('aria-pressed', String(b.dataset.remnantView === entry.view[0]));
    wake?.();
  };
  for (const view of views) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.dataset.remnantView = view[0];
    b.textContent = view[1];
    poses.append(b);
  }
  const select = event => {
    const view = views.find(v => v[0] === event.target.dataset.remnantView);
    if (view) { pose(entry, view); refresh(); }
  };
  const isolate = event => {
    event.stopPropagation();
    reset?.();
  };
  poses.addEventListener('click', select);
  root.addEventListener('pointerdown', isolate);
  const unbind = bindRemnantIControls({root, observer, labels:{
    relief:{title:'掠射照明', description:'同一地形与自然色材质，模拟近水平的主光方向'},
    strata:{description:'恢复入场主光；程序生成色带，不代表实测光谱'},
  }});
  root.querySelectorAll('.remnant-i-modes button').forEach((b,i) => b.dataset.remnantBand = REMNANT_BANDS[i].id);
  const unsubscribe = observer.subscribe(refresh);
  entry.detach = () => {
    unsubscribe();
    unbind();
    poses.removeEventListener('click', select);
    root.removeEventListener('pointerdown', isolate);
    root.remove();
    mounts.delete(app);
    entry.detach = null;
  };
  app.append(root);
  refresh();
}
