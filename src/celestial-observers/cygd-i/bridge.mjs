import { CYGD_I, FEATURE, matchesCygnusM1, createCygnusM1Globe } from './broken-ice.mjs';
export { matchesCygnusM1, prewarmCygnusM1 } from './broken-ice.mjs';

// The native stage owns disposal; the pinned material frees its own textures.
const globes = new WeakMap(), panels = new WeakMap();
export function makeCygnusM1Globe(THREE, radius, quality) {
  const globe = createCygnusM1Globe(THREE, radius, 512, quality === 'low' ? 'compact' : 'full');
  globes.set(globe.mesh, globe);
  return globe.mesh;
}

const views = { wide: '全盘', scarp: '断层', limb: '斜掠', far: '背面' };
const lights = { survey: '双光', warm: '暖侧', cool: '冷侧' };
const notes = {
  wide: '循亮壁找暗沟，留意两岸的错位。',
  scarp: '切换光向，比较横断层两侧的崖影。',
  limb: '横看冰带如何在盘缘收窄。',
  far: '对照另一半球留下的撞击坑。'
};

export function cygnusM1Fov(stage, first, aspect) {
  const view = stage?.cygnusM1?.view;
  if (!view) return null;
  const narrow = aspect < .74;
  if (view === 'scarp') return narrow ? 41 : first ? 23 : 27;
  if (view === 'limb') return narrow ? 64 : first ? 43 : 47;
  return narrow ? 92 : first ? 66 : 62;
}

export function frameCygnusM1Orbit(THREE, stage, {originX, originZ, aspect}) {
  const moon = stage.primary;
  const globe = globes.get(moon);
  if (!globe || moon.userData.cygnusM1 !== CYGD_I) return;
  const parent = stage.group.getObjectByName('grand-orbit-parent:' + CYGD_I.parentId);
  if (!parent) return;
  const R = stage.scale.radius;
  const feature = new THREE.Vector3(...FEATURE);
  const aim = new THREE.Vector3();
  const pose = new THREE.Quaternion();
  const state = stage.cygnusM1 = {
    view: 'wide', globe,
    point(key) {
      if (!Object.hasOwn(views, key)) return;
      state.view = key;
      // Compare projection and illumination independently. No rescaling the
      // collision sphere, moving the ship or modifying the shared scene light.
      const face = key === 'limb' ? new THREE.Vector3(.91,.29,.30).normalize()
        : key === 'far' ? feature.clone().negate() : feature;
      pose.setFromUnitVectors(face, aim);
      moon.quaternion.copy(pose);
    }
  };
  globe.state = state;
  stage.frameParent = ratio => {
    const wide = THREE.MathUtils.smoothstep(ratio, .48, 1.49);
    const range = R * 22.5, bearing = -.08 - .51 * wide, elevation = .59 - .37 * wide;
    parent.position.set(originX + Math.sin(bearing)*Math.cos(elevation)*range,
      Math.sin(elevation)*range, originZ - Math.cos(bearing)*Math.cos(elevation)*range);
    const x = .02 + .29 * wide, y = -.10 + .15 * wide;
    moon.position.set(originX + R*x, R*y, originZ - R*(3.08 - .78*wide));
    aim.set(-x, -y, Math.sqrt(1 - x*x - y*y));
    state.point(state.view);
  };
  stage.frameParent(aspect);
  const update = stage.update;
  stage.update = (...args) => {
    update(...args);
    moon.quaternion.copy(pose); // Hold registration during warm/cool comparisons.
  };
}

function style(doc) {
  if (doc.getElementById('cygd-i-controls')) return;
  const css = doc.createElement('style');
  css.id = 'cygd-i-controls';
  css.textContent = `
    [data-cygd-i]{position:absolute;left:16px;bottom:max(155px,env(safe-area-inset-bottom));width:min(284px,calc(100% - 32px));box-sizing:border-box;z-index:7;pointer-events:auto;background:#0d1c2ce8;border:1px solid #698ba1;border-radius:12px;color:#eff9ff;font:12px/1.45 system-ui;padding:10px 12px}
    [data-cygd-i] strong{font-size:14px;letter-spacing:.025em}
    [data-cygd-i] div{display:flex;gap:5px;margin:6px 0}
    [data-cygd-i] button{flex:1;min-height:34px;color:#d6e9f2;background:#152f43;border:1px solid #53768e;border-radius:6px;padding:3px;font:inherit;cursor:pointer}
    [data-cygd-i] button[aria-pressed=true]{background:#30566d;border-color:#b2ebfd;color:white}
    [data-cygd-i] button:focus-visible{outline:2px solid white;outline-offset:1px}
    [data-cygd-i] output{display:block;color:#c8e5ee}
    [data-cygd-i] small{display:block;color:#adbfce;margin-top:3px;font-size:11px}
    #app:is(.hud-hidden,.clean-view,.warp-active) [data-cygd-i]{display:none}
    @media(max-width:560px){[data-cygd-i]{left:10px;bottom:calc(194px + env(safe-area-inset-bottom));padding:6px 9px}}
    @media(max-height:550px){[data-cygd-i]{bottom:87px;padding:5px 8px}}
  `;
  doc.head.append(css);
}

export function syncCygnusM1Orbit(app, primary, system, body, reset, wake) {
  if (!app) return;
  const old = panels.get(app), globe = globes.get(primary);
  const match = globe?.state && primary.userData.cygnusM1 === CYGD_I &&
    system?.id === CYGD_I.systemId && matchesCygnusM1({
      id: body?.id, isMoon: body?.isMoon, parentId: body?.parentId,
      systemId: body?.systemId ?? system.id, procedural: body?.procedural || system.procedural,
      route: body?.route ?? 'atlas-orbit:' + body?.id
    });
  if (match && old?.globe === globe) return;
  if (old) { old.panel.remove(); panels.delete(app); }
  if (!match) return;

  const doc = app.ownerDocument;
  const state = globe.state;
  style(doc);
  const el = (type, text = '') => {
    const node = doc.createElement(type);
    node.textContent = text;
    return node;
  };
  const panel = el('aside');
  panel.dataset.cygdI = CYGD_I.id;
  panel.setAttribute('aria-label','Cygnus M1 折断冰带');
  const output = el('output');
  output.setAttribute('aria-live','polite');
  const read = () => {
    for (const b of panel.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.iceLight === globe.mode || b.dataset.iceView === state.view));
    }
    output.textContent = notes[state.view];
  };
  const row = (group, entries, select, name) => {
    const line = el('div');
    line.setAttribute('role','group');
    line.setAttribute('aria-label',name);
    for (const [key,label] of Object.entries(entries)) {
      const button = el('button',label);
      button.type = 'button';
      button.dataset[group] = key;
      button.addEventListener('click', () => { reset?.(); select(key); read(); wake?.(); });
      line.append(button);
    }
    return line;
  };
  panel.addEventListener('keydown', e => {
    if (e.target.tagName === 'BUTTON' && [' ', 'Enter'].includes(e.key)) e.stopPropagation();
  });
  panel.append(el('strong','Cygnus M1 · 折断冰带'),
    row('iceView',views,state.point,'地形视角'),
    row('iceLight',lights,globe.selectLighting,'模拟照明'),output,
    el('small','虚构卫星 · 模拟照明，不代表成分或温度。'));
  panels.set(app, {panel, globe});
  read();
  app.append(panel);
}
