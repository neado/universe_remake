import './voyage.css';
import { createDestinations, destinationSubtitle, searchDestinations } from '../atlas-destinations.js';
import { findObservationFor } from '../celestial-observers/_shared/shell.js';
import { approachLabel, ORBIT_LEVEL } from '../scene/planet-approach.js';
import { formatCosmicScaleReadout } from '../scene/scale-warp-tunnel.js';

const stages = [
  [0, '宇宙网', 2.6], [2, '拉尼亚凯亚', 2.5], [3, '本超星系团', 2.3],
  [4, '本星系群', 2.6], [5, '银河系', 3.2], [10, '猎户臂', 2.8],
  [6, '太阳邻域', 2.4], [8, '太阳系', 3.2], [8, '地球', 3.7, 'earth'],
  [9, '地球近轨道', 1],
];
const byId = id => document.getElementById(id);
const entryId = entry => entry.moonId ?? entry.bodyId ?? entry.landmarkId ?? entry.systemId;
const observationForEntry = entry => {
  if (!entry || entry.procedural) return null;
  const targetId = entry.moonId ?? entry.bodyId;
  if (!targetId) return null;
  return findObservationFor(entry.systemId ?? 'sol', targetId);
};

export function installVoyage({ state, scene, galaxy, ledger, navigate, resetInput, refresh, wake, notify }) {
  const app = byId('app'), dialog = byId('atlas-voyage'), deck = byId('voyage-deck');
  const browser = byId('voyage-browser'), query = byId('voyage-query'), list = byId('voyage-results');
  const print = byId('voyage-print'), save = byId('voyage-save'), next = byId('voyage-next');
  const tabs = [...dialog.querySelectorAll('[data-shelf]')];
  const progress = deck.querySelector('i'), label = deck.querySelector('strong');
  const lighting = byId('voyage-light');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let entries, photoUrl, pending = false, shelf = 'home';
  const destinations = () => entries ??= createDestinations(galaxy);

  function fromRecord(item) {
    if (item.context?.destination) return item.context.destination;
    if (!item.context?.site) return null;
    return destinations().find(entry => (entry.moonId ?? entry.bodyId) === item.context.site);
  }

  function results() {
    const all = destinations();
    const { discoveries, names } = ledger.snapshot();
    const recent = new Map();
    for (const item of discoveries.slice().reverse()) {
      const entry = fromRecord(item);
      if (entry && !recent.has(entryId(entry))) recent.set(entryId(entry), entry);
    }
    const observerEntries = [];
    const seenObserver = new Set();
    for (const entry of all) {
      const id = entryId(entry);
      if (!id || seenObserver.has(id)) continue;
      if (observationForEntry(entry)) {
        seenObserver.add(id);
        observerEntries.push(entry);
      }
    }
    const obsTab = tabs.find(t => t.dataset.shelf === 'observers');
    if (obsTab) obsTab.textContent = observerEntries.length ? `✦ 专属观测 (${observerEntries.length})` : '✦ 专属观测';
    const q = query.value.trim();
    const rows = q ? searchDestinations(all, q, names, 48)
      : shelf === 'observers' ? observerEntries
      : shelf === 'scales' ? [0, 1, 2, 3, 4, 5, 10, 6, 7, 8, 9].map(scale => all.find(e => e.key === 'scale:' + scale))
      : shelf === 'recent' ? [...recent.values()]
      : ['earth','moon','mars','saturn','trappist-1e','jupiter'].map(id =>
        all.find(e => (e.moonId ?? e.bodyId) === id) ?? searchDestinations(all, id, names, 1)[0]).filter(Boolean);
    tabs.forEach(t => t.setAttribute('aria-pressed', String(!q && t.dataset.shelf === shelf)));
    list.replaceChildren();
    if (!rows.length) list.textContent = q ? '没有匹配的天体。试试中文名或星表编号。' : '观测一颗行星或卫星后，就能在这里再次前往。';
    for (const entry of rows) {
      const button = document.createElement('button'), text = document.createElement('span');
      const name = document.createElement('b'), sub = document.createElement('small');
      const id = entryId(entry), custom = names[id];
      const obs = observationForEntry(entry);
      name.textContent = custom ? custom + ' · ' + entry.name : entry.name;
      const subtitle = destinationSubtitle(entry);
      sub.textContent = entry.key === 'scale:9' ? '开始地球降落 · 模拟航段'
        : entry.key === 'scale:7' ? '前往半人马座 α 星系'
        : (shelf === 'observers' && obs) ? [obs.label, subtitle].filter(Boolean).join(' · ')
        : subtitle || entry.detail || '返回观测位置';
      text.append(name, sub);
      button.append(text);
      if (obs) {
        const obsBadge = document.createElement('em');
        obsBadge.className = 'voyage-obs-badge';
        obsBadge.textContent = '✦ 观测';
        obsBadge.title = `含专属观测器：${obs.label}`;
        button.append(obsBadge);
      }
      if (recent.has(id)) {
        const badge = document.createElement('em');
        badge.textContent = '已观测';
        button.append(badge);
      }
      button.title = [entry.name, subtitle, entry.detail].filter(Boolean).join(' · ');
      button.addEventListener('click', () => {
        dialog.close();
        navigate(entry);
      });
      list.append(button);
    }
    list.scrollTop = 0;
  }

  function resetPhoto() {
    pending = false;
    print.capture = null;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    print.hidden = true;
    print.querySelector('img').removeAttribute('src');
    save.removeAttribute('href');
    browser.hidden = false;
    byId('voyage-heading').textContent = '星图导航';
  }
  function open() {
    if (dialog.open) return;
    resetInput();
    if (state.warpMenuOpen) {
      state.warpMenuOpen = false;
      refresh();
    }
    byId('voyage-warp').hidden = byId('atlas-warp-btn').hidden;
    query.value = '';
    shelf = 'home';
    results();
    dialog.showModal();
    if (!matchMedia('(pointer: coarse)').matches) query.focus();
  }
  dialog.addEventListener('close', () => {
    resetPhoto();
    resetInput();
    if (state.approach) state.approach.last = performance.now();
    wake();
  });
  byId('voyage-open').onclick = open;
  const menu = byId('atlas-menu');
  menu.addEventListener('click', event => {
    if (event.target.closest('button,a') && menu.matches(':popover-open')) menu.hidePopover();
  });
  byId('voyage-close').onclick = () => dialog.close();
  byId('voyage-warp').onclick = () => dialog.close();
  byId('voyage-back').onclick = () => { resetPhoto(); results(); };
  query.oninput = results;
  dialog.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && e.target === query) { e.preventDefault(); list.firstElementChild?.click(); }
    if (['ArrowDown','ArrowUp'].includes(e.key) && (e.target === query || list.contains(e.target))) {
      e.preventDefault();
      if (e.key === 'ArrowDown') (e.target === query ? list.firstElementChild : e.target.nextElementSibling)?.focus();
      else (e.target.previousElementSibling ?? query).focus();
    }
  });
  tabs.forEach(t => t.onclick = () => { query.value = ''; shelf = t.dataset.shelf; results(); });

  // Read the just-rendered frame before WebGL releases the drawing buffer.
  function shoot() {
    if (!dialog.open) { resetInput(); dialog.showModal(); }
    browser.hidden = true;
    lighting.hidden = state.view !== 'surface' || Boolean(state.approach);
    for (const button of lighting.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.sun === (state.sunPreset ?? 'auto')));
    }
    byId('voyage-heading').textContent = '正在拍摄…';
    pending = true;
    scene.renderDirty = true;
    wake();
  }
  lighting.addEventListener('click', e => {
    const preset = e.target.closest('[data-sun]')?.dataset.sun;
    if (!preset || pending) return;
    state.sunPreset = preset;
    shoot();
  });
  byId('voyage-photo').onclick = byId('voyage-shutter').onclick = shoot;
  function takePhoto() {
    pending = false;
    const canvas = byId('scene');
    const place = state.voyage ? label.textContent : byId('location').textContent;
    const caption = place + ' · ' + canvas.width + ' × ' + canvas.height + (lighting.hidden ? '' : ' · 模拟光照保持至离开地表');
    const key = Symbol();
    print.capture = key;
    canvas.toBlob(blob => {
      if (!dialog.open || !browser.hidden || print.capture !== key) return;
      if (!blob) { resetPhoto(); results(); notify('画面保存失败，请再次拍摄', 'warning'); return; }
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = URL.createObjectURL(blob);
      print.querySelector('img').src = save.href = photoUrl;
      save.download = 'ATLAS-DRIFT-' + Date.now() + '.png';
      print.querySelector('figcaption').textContent = caption;
      byId('voyage-heading').textContent = '无界面摄影';
      print.hidden = false;
    }, 'image/png');
  }

  function stop(takeOver = false) {
    if (!state.voyage) return;
    const camera = state.voyage.camera;
    state.voyage = null;
    deck.hidden = true;
    app.classList.remove('voyaging');
    scene.transfer = null;
    scene.renderDirty = true;
    if (state.approach) state.approach.hold = true;
    refresh(takeOver === true ? camera : null);
  }
  function stage(index) {
    const [scale, title, , bodyId] = stages[index];
    state.voyage = { index, elapsed: 0, camera: { zoom: 1 } };
    deck.dataset.step = String(index);
    deck.querySelector('small').textContent = String(index + 1).padStart(2, '0') + ' / ' + stages.length + '   ·   示意航线';
    label.textContent = title;
    next.hidden = scale === 9;
    next.disabled = true;
    byId('voyage-shutter').disabled = true;
    navigate({ scale, bodyId, systemId: scale === 8 ? 'sol' : null }, true);
    wake();
  }
  byId('voyage-start').onclick = () => {
    dialog.close();
    if (state.voyage) stop();
    scene.transfer = null;
    app.classList.add('voyaging');
    deck.hidden = false;
    stage(0);
  };
  byId('voyage-exit').onclick = () => stop(true);
  next.onclick = () => { if (!next.disabled && !next.hidden) stage(state.voyage.index + 1); };
  document.addEventListener('keydown', e => {
    if (dialog.open || e.isComposing || e.target.closest('input, textarea, select, [contenteditable]')) return;
    const mapKey = e.code === 'KeyM' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !state.paused;
    if (mapKey || (e.code === 'Slash' && !e.shiftKey) || (e.code === 'KeyK' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      open();
    } else if (state.voyage && !['Tab','ShiftLeft','ShiftRight'].includes(e.code)) {
      if (deck.contains(e.target) && ['Space','Enter'].includes(e.code)) return;
      if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); }
      stop(true);
    }
  }, true);
  for (const event of ['pointerdown', 'wheel']) byId('scene').addEventListener(event, () => stop(true), { capture: true });

  function frame(dt) {
    if (pending) { takePhoto(); return; }
    const route = state.voyage;
    if (!route || state.paused || document.hidden || dialog.open || scene.transfer || !scene.frameReady) return;
    const { index } = route;
    if (next.disabled) {
      next.disabled = false;
      byId('voyage-shutter').disabled = false;
    }
    route.elapsed += dt;
    let part = Math.min(1, route.elapsed / stages[index][2]);
    if (index === stages.length - 1) {
      if (!state.approach) { stop(); notify('地球 · 已着陆，按 Q 扫描前哨'); return; }
      part = 1 - state.approach.level / ORBIT_LEVEL;
      const location = '地球 · ' + approachLabel(state.approach.level, false);
      if (label.textContent !== location) label.textContent = location;
    } else if (part >= 1) {
      stage(index + 1);
      return;
    } else if (!state.userReducedMotion && !reduced.matches) {
      route.camera.zoom = 1 + .32 * part * part * (3 - 2 * part);
    }
    const readout = formatCosmicScaleReadout(stages[index][0], part);
    const stepText = String(index + 1).padStart(2, '0') + ' / ' + stages.length + ' · ' + readout.valueText + ' · 连续穿越';
    const smallEl = deck.querySelector('small');
    if (smallEl && smallEl.textContent !== stepText) smallEl.textContent = stepText;
    progress.style.transform = 'scaleX(' + (index + part) / stages.length + ')';
  }
  return { frame, stop, fromRecord, get suspended() { return dialog.open && !pending; }, get modal() { return dialog.open; } };
}
