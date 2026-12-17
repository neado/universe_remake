import { Raycaster, Vector2, Vector3 } from 'three';
import {
  DG_DISCLOSURE, DG_ID, DG_PARENT, DG_SYSTEM, DG_SITES, DG_VIEWS, createAureliaDGlobe,
  createAureliaDObservation, isAureliaDTarget,
} from './observer.mjs';
export { prewarmAureliaD } from './observer.mjs';

const modes = { natural: '自然色', relief: '斜照', ejecta: '喷出物伪色' };
const goals = ['bright-crown:natural', 'bright-crown:relief', 'south-terrace:relief', 'rayed-blanket:ejecta'];
const copperCrescent = DG_VIEWS.find(view => view.id === '09-copper-crescent');
const site = id => DG_SITES.find(s => s.id === id);
const route = 'atlas-orbit:' + DG_ID;
const visible = (system, body) =>
  system?.id === DG_SYSTEM && system.isCatalogPreset === true && !system.procedural &&
  body?.id === DG_ID && body.isMoon === true && body.parentId === DG_PARENT &&
  (body.route ?? route) === route && (body.body?.route ?? route) === route &&
  isAureliaDTarget({ ...body, systemId: body.systemId ?? system.id }) &&
  system.planets?.some(host => host.id === DG_PARENT && !host.procedural && !host.isStar &&
    host.moons?.some(moon => moon.id === DG_ID && !moon.isStar && !moon.procedural));

export function makeAureliaDNativeGlobe(THREE, radius) {
  return createAureliaDGlobe(THREE, radius);
}

// Reframe the actual stage, not a second canvas. Keep a constant orbit range
// across viewport sizes; only the bearings change to leave space for the HUD.
export function frameAureliaDOrbit(THREE, stage, { originX, originZ, aspect }) {
  const { primary, group, frameParent } = stage;
  if (!primary?.userData.aureliaD) return;
  const origin = new THREE.Vector3(originX, 0, originZ);
  const parent = group.getObjectByName('grand-orbit-parent:' + DG_PARENT);
  parent?.scale.setScalar(.37);
  stage.frameParent = ratio => {
    frameParent?.(ratio);
    const wide = THREE.MathUtils.smoothstep(ratio, .67, 1.42);
    primary.position.set(.016 + .237 * wide, .119 - .158 * wide, -1)
      .setLength(stage.scale.radius * Math.hypot(...copperCrescent.position)).add(origin);
    if (parent) {
      const d = parent.position.distanceTo(origin);
      parent.position.x -= d * (.108 + .14 * wide);
      parent.position.y += d * (.393 - .145 * wide);
    }
  };
  stage.frameParent(aspect);
  const towardPilot = origin.clone().sub(primary.position).normalize();
  primary.quaternion.setFromUnitVectors(
    new THREE.Vector3(...copperCrescent.position).normalize(), towardPilot);
  primary.material.uniforms.uLight.value.fromArray(copperCrescent.light)
    .applyQuaternion(primary.quaternion).normalize();
  // A light-only comparison uses the same side of the same physical surface.
  const sun = primary.material.uniforms.uLight.value;
  const tangent = sun.clone().addScaledVector(towardPilot, -sun.dot(towardPilot)).normalize();
  primary.userData.aureliaComparisonLight = sun.clone();
  sun.copy(tangent.multiplyScalar(Math.sqrt(1 - .36 ** 2))
    .addScaledVector(towardPilot, -.36));
  primary.material.uniforms.uIlluminant.value.set(1, .72, .47);
  // Hold the native body's own bearing between user site selections. Flight,
  // parent/body hierarchy and other stage animation still update normally.
  const update = stage.update;
  const bearing = primary.quaternion.clone();
  stage.update = (...args) => {
    bearing.copy(primary.quaternion);
    update.apply(stage, args);
    primary.quaternion.copy(bearing);
  };

}

let active;

export function getAureliaDCanvasSampler(state, scene, canvas) {
  if (!active || active.primary !== scene?.data?.grandOrbit?.primary || scene.renderer.domElement !== canvas ||
      !active.panel.isConnected || state.view !== 'orbit' || state.paused || state.hudHidden ||
      state.cleanView || state.warpMenuOpen || scene.transfer || state.selectedSystemId !== DG_SYSTEM ||
      state.selectedSystemPlanet !== DG_PARENT || state.selectedMoon !== DG_ID ||
      !visible(state.systemSpec, state.orbitBody)) return null;
  return active.sample;
}

const styles = `
#app:is(.hud-hidden,.clean-view,.warp-active) :is([data-dg-orbit],[data-dg-reticle]){display:none!important}
[data-dg-orbit]{position:absolute;z-index:8;left:16px;bottom:max(102px,env(safe-area-inset-bottom));width:min(300px,calc(100% - 32px));box-sizing:border-box;padding:12px 14px;pointer-events:auto;background:#091523ee;color:#c1cfdd;border:1px solid #456277;border-radius:11px;font:12px/1.46 system-ui}
[data-dg-orbit] strong{color:#f8ddaf;font-size:14px}
[data-dg-orbit] div{display:flex;gap:5px;margin:6px 0}
[data-dg-orbit] button{flex:1;color:#c9dfef;background:#152e42;border:1px solid #3d5667;border-radius:6px;padding:3px;min-height:36px;font-size:12px;white-space:nowrap}
[data-dg-orbit] button[aria-pressed=true]{color:#ffe4b2;background:#493620;border-color:#c59455}
[data-dg-orbit] output{display:block;color:#ffdf9f;margin:4px 0}
[data-dg-orbit] small{display:block;color:#9eb4c9;font-size:11px}
[data-dg-reticle]{position:absolute;pointer-events:none;z-index:7;width:20px;height:20px;box-shadow:0 0 0 1px #080b1099;border:1px dashed #ffdf9f;border-radius:50%;transform:translate(-50%,-50%)}
@media(max-width:760px),(max-height:600px){
 [data-dg-orbit]{left:8px;bottom:78px;width:min(300px,calc(100% - 16px));max-height:38vh;padding:7px 9px;overflow:auto}
 [data-dg-orbit] div{margin:3px 0}
}
`;

export function syncAureliaDOrbit(app, primary, system, body, reset, wake, scene) {
  const match = primary?.userData?.aureliaD && primary === scene?.data?.grandOrbit?.primary &&
    primary.name === 'grand-orbit-primary:' + DG_ID && visible(system, body);
  if (match && active?.primary === primary) {
    active.track();
    return;
  }
  if (active) {
    active.session.close();
    active.panel.remove();
    active.marker.remove();
    active = null;
  }
  if (!match) return;

  const session = createAureliaDObservation();
  const canvas = scene.renderer.domElement;
  const camera = scene.camera;
  const node = (tag, text = '') => {
    const el = app.ownerDocument.createElement(tag);
    el.textContent = text;
    return el;
  };
  const panel = node('aside'), marker = node('span');
  panel.dataset.dgOrbit = DG_ID;
  panel.setAttribute('aria-label', 'Aurelia-D 白冠撞击盆地');
  marker.dataset.dgReticle = '';
  marker.hidden = true;
  const light = primary.material.uniforms.uLight.value;
  const crescentLight = light.clone();
  const siteDaylight = light.clone().set(-.52, .36, .78).normalize();
  const note = node('p'), status = node('output'), advice = node('span');
  note.style.margin = '4px 0';
  const row1 = node('div'), row2 = node('div');
  panel.append(node('style', styles), node('strong', 'Aurelia-D · 白冠撞击盆地'), row1, row2, note, status,
    advice, node('small', DG_DISCLOSURE));
  let selected = null, copperRake = false;
  let hint = '铜色弯月：切换补光对照，原位查看同一坑缘。';
  const center = new Vector3(), point = new Vector3(), eye = new Vector3(), radial = new Vector3();
  function track() {
    if (!selected) { marker.hidden = true; return; }
    primary.getWorldPosition(center);
    camera.getWorldPosition(eye);
    primary.localToWorld(point.fromArray(selected.normal).multiplyScalar(primary.geometry.parameters.radius));
    const facing = eye.sub(point).dot(radial.subVectors(point, center)) > 0;
    point.project(camera);
    marker.hidden = !facing || Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1;
    if (!marker.hidden) {
      marker.style.left = (50 + point.x * 50) + '%';
      marker.style.top = (50 - point.y * 50) + '%';
    }
  }
  function paint() {
    const { records, mode, complete } = session.snapshot();
    const pending = goals.filter(g => !records.some(r => r.id + ':' + r.mode === g));
    for (const b of row1.children) {
      b.setAttribute('aria-pressed', String(b.dataset.dgLight ? copperRake : b.dataset.dgMode === mode));
      if (b.dataset.dgLight) b.disabled = selected !== null;
    }
    for (const b of row2.children) b.setAttribute('aria-pressed', String(b.dataset.dgSite === selected?.id));
    note.textContent = mode === 'ejecta' ? '金黄、朱橙：模拟喷出物由强至弱。青蓝：旧基底。非成分图。' :
      selected?.note ?? '比较白冠峰的暗坑底、分段坑缘与中央峰。';
    const [next, setting] = pending[0]?.split(':') ?? [];
    status.textContent = complete ? '4/4 · 本次观测完成' :
      (4 - pending.length) + '/4 · 下一项：' + site(next).label + ' / ' + modes[setting];
    advice.textContent = hint;
    track();
    wake?.();
  }
  function button(row, key, id, label, act) {
    const b = node('button', label);
    b.type = 'button';
    b.dataset[key] = id;
    b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') e.stopPropagation(); });
    b.addEventListener('click', () => {
      if (active?.primary !== primary) return;
      reset?.();
      act();
      paint();
    });
    row.append(b);
  }
  for (const [mode, label] of Object.entries(modes)) button(row1, 'dgMode', mode, label, () => {
    copperRake = false;
    session.setMode(mode);
    primary.userData.setAureliaDMode(mode);
    if (mode === 'relief') light.set(-.85, .48, .10).normalize();
    else light.copy(selected ? siteDaylight : crescentLight);
    hint = selected ? '点击月面虚线圈，对照记录。' : '点选地貌对准，再点击月面虚线圈采样。';
  });
  button(row1, 'dgLight', 'crescent-rake', '补光对照', () => {
    copperRake = !copperRake;
    session.setMode('natural');
    primary.userData.setAureliaDMode('natural');
    light.copy(copperRake ? primary.userData.aureliaComparisonLight : crescentLight);
    hint = copperRake ? '固定机位：只改变光向，照亮原先藏在暗缘里的地形。' : '已恢复铜色弯月光向。';
  });
  for (const s of DG_SITES) button(row2, 'dgSite', s.id, s.label, () => {
    selected = s;
    copperRake = false;
    if (session.snapshot().mode !== 'relief') light.copy(siteDaylight);
    const toward = camera.getWorldPosition(eye).sub(primary.getWorldPosition(center)).normalize();
    primary.quaternion.setFromUnitVectors(new Vector3(...s.normal), toward);
    hint = '已对准 ' + s.label + '，点击月面虚线圈采样。';
  });

  const picker = new Raycaster(), cursor = new Vector2();
  function sample(clientX, clientY) {
    if (active?.primary !== primary) return;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width, y = (clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
    primary.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);
    picker.setFromCamera(cursor.set(x * 2 - 1, 1 - y * 2), camera);
    const hit = picker.intersectObject(primary, false)[0];
    const record = hit && session.record(primary.worldToLocal(hit.point).normalize().toArray());
    hint = record ? '已记录 ' + site(record.id).label + ' / ' + modes[record.mode] : '未命中登记地貌。点选地貌可重新对准。';
    paint();
  }
  app.append(panel, marker);
  active = { primary, panel, marker, session, sample, track };
  paint();
}

