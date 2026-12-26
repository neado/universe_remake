import { createDestinations, destinationSubtitle, searchDestinations } from '../atlas-destinations.js';
import { atlasSystemId, resolveExploreRoute } from '../data/explore-route-registry.js';
import { buildStarCatalog } from '../star-catalog.js';
import { STAR_SYSTEMS } from './explore-systems-catalog.js';

// Fold map pins into their host system. Never conflate the fictional Imperial
// Core with Sol, or merge two planets just because their names look alike.
export function navigationEntries() {
  const atlas = createDestinations();
  const systems = atlas.filter(e => e.key.startsWith('system:') && !e.systemId?.startsWith('flight-'));
  const byId = new Map(systems.map(e => [e.systemId, e]));
  const byFlight = new Map();
  for (const entry of systems) {
    const id = resolveExploreRoute(entry.systemId)?.exploreId;
    if (id) byFlight.set(id, entry);
  }
  const flights = STAR_SYSTEMS.map(sys => {
    const entry = byFlight.get(sys.id) ?? { key: 'flight:' + sys.id, aliases: [] };
    entry.aliases = [...entry.aliases, sys.id, sys.name, entry.name].filter(Boolean);
    entry.name ??= sys.name;
    entry.flightId = sys.id;
    entry.subtitle = sys.distanceLy + ' · ' + sys.spectral;
    byFlight.set(sys.id, entry);
    return entry;
  });
  const rest = atlas.filter(entry => {
    // Distinct simulated planets and moons remain searchable, even where
    // the parent has a single shared system row in this drawer.
    if (entry.key.startsWith('system:')) return false;
    if (entry.key === 'scale:8') return false;
    const host = entry.key.startsWith('nearby:') ? byId.get(entry.systemId)
      : entry.key.startsWith('landmark:') ? byId.get(atlasSystemId(entry.systemId))
      : entry.key.startsWith('milky-way:') ? byFlight.get(entry.systemId) : null;
    if (!host && entry.key !== 'milky-way:sol') return true;
    if (host) host.aliases.push(entry.name, ...(entry.aliases ?? []));
    return false;
  });
  const port = { key:'flight:homeport-interior', name:'母港环内空域', flightId:'homeport-interior',
    subtitle:'28,000 km 生态巨环 · 直达环内', aliases:['母港','环内跃迁信标','帝国核心'] };
  return [port, ...flights, ...systems.filter(e => !e.flightId), ...rest];
}

export function navigationTarget(entries, key) {
  const entry = entries.find(e => e.key === key);
  if (entry) return entry;
  // Also accept pre-integration bookmarks. Keep the original simulated
  // system for the six flights whose atlas counterparts have other bodies.
  const match = /^(system|body|moon):flight-([^:]+)(:[^:]+)?$/.exec(key);
  if (!match || !STAR_SYSTEMS.some(s => s.id === match[2])) return null;
  if (match[1] === 'system' && !match[3]) return {scale:7,systemId:'flight-'+match[2]};
  return entries.find(e => e.key === key.replace(':flight-', ':')) ?? null;
}

export function bindStarNavigation({ drawer, list, scene, session, ledger, audio, resetFlight, closeSettings }) {
  const field = drawer.querySelector('input');
  const voyageDrawer = document.getElementById('starmap-drawer');
  const tabs = [...drawer.querySelectorAll('[data-map-list]')];
  const entries = navigationEntries();
  const scales = [0,1,2,3,4,5,10,6,7,8,9].map(scale =>
    entries.find(e => e.key === (scale === 8 ? 'system:sol' : 'scale:' + scale)));
  let searchable, shelf = 'all', opener;
  function close() {
    drawer.hidden = true;
    opener?.focus({preventScroll:true});
  }
  function navigate(entry, flight) {
    if (scene.undockState?.active) scene.skipOpening();
    if (flight) {
      if (scene.carrierAtBerth || scene.homeportArrival) return;
      session.close();
      if (entry.flightId === scene.currentSystemId) scene.setCameraMode('chase');
      else {
        const started = entry.flightId === 'homeport-interior'
          ? scene.warpToHomeportInterior() : scene.startWarp(entry.flightId);
        if (started === false) return;
        audio.warp();
      }
    } else if (!session.openDestination(entry)) return;
    drawer.hidden = true;
  }
  function render() {
    const query = field.value.trim();
    const names = ledger.state.names;
    // Generate the 6,200 stars only for a real search, never on a flight tick.
    if (query && !searchable) {
      const stars = createDestinations(buildStarCatalog('ATLAS-7',6200)).filter(e => e.key.startsWith('star:'));
      searchable = entries.concat(stars);
    }
    const rows = query ? searchDestinations(searchable, query, names, 48)
      : shelf === 'scale' ? scales
      : entries.filter(e => e.flightId || (shelf === 'all' && e.key.startsWith('system:')));
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(!query && tab.dataset.mapList === shelf));
    const fragment = document.createDocumentFragment();
    for (const entry of rows) {
      const row = document.createElement('div');
      row.className = 'map-result';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sys-card';
      const current = entry.flightId === scene.currentSystemId;
      if (entry.flightId) btn.dataset.sysId = entry.flightId;
      if (current) btn.classList.add('is-current');
      const line = document.createElement('span');
      line.className = 'sys-row';
      const title = document.createElement('span'), action = document.createElement('span');
      const alias = names[entry.moonId ?? entry.bodyId ?? entry.systemId];
      title.textContent = alias ? alias + ' · ' + entry.name : entry.name;
      action.textContent = current ? '回到星舰' : entry.flightId ? '跃迁' : '图谱';
      line.append(title,action);
      const sub = document.createElement('small');
      sub.textContent = entry.key === 'scale:7' ? '当前航次所在的恒星系' : destinationSubtitle(entry);
      btn.append(line,sub);
      btn.onclick = () => navigate(entry, Boolean(entry.flightId));
      row.append(btn);
      if (entry.flightId && entry.systemId) {
        const chart = document.createElement('button');
        chart.className = 'map-chart';
        chart.type = 'button';
        chart.textContent = '图谱';
        chart.setAttribute('aria-label', '图谱 · ' + entry.name);
        chart.onclick = () => navigate(entry, false);
        row.append(chart);
      }
      fragment.append(row);
    }
    if (!rows.length) {
      const empty = document.createElement('p');
      empty.textContent = '没有找到这个目标。试试中文名或星表编号。';
      fragment.append(empty);
    }
    list.replaceChildren(fragment);
    list.scrollTop = 0;
  }
  function open(button) {
    if (!drawer.hidden) return close();
    if (scene.warpState !== 'idle' || scene.intraWarp?.active || scene.homeportArrival || session.status().marsChamber) return;
    resetFlight();
    closeSettings();
    opener = button;
    field.value = '';
    shelf = 'all';
    render();
    drawer.hidden = false;
    if (matchMedia('(pointer: fine)').matches) field.focus({preventScroll:true});
  }
  for (const id of ['btn-atlas-navigation','session-navigation']) {
    const btn = document.getElementById(id);
    btn.onclick = () => open(btn);
  }
  for (const tab of tabs) tab.onclick = () => {
    field.value = '';
    shelf = tab.dataset.mapList;
    render();
  };
  field.addEventListener('input',render);
  drawer.querySelector('#btn-close-atlas-navigation').onclick = close;
  // Capture before the flight and session shortcuts. IME composition, spaces
  // and letters in a search must never move the ship or fire a weapon.
  window.addEventListener('keydown', e => {
    if (!drawer.hidden) {
      e.stopImmediatePropagation();
      if (e.isComposing) return;
      if (e.code === 'Escape') { e.preventDefault(); close(); }
      if (e.code === 'Enter' && e.target === field) {
        e.preventDefault();
        list.querySelector('.sys-card')?.click();
      }
    } else if (voyageDrawer?.open) {
      // Let the voyage chart's own key handler focus chart-query.
      return;
    } else if ((e.code === 'Slash' || (e.shiftKey && e.code === 'KeyM')) &&
        !e.repeat && !e.altKey && !e.metaKey && !e.ctrlKey && !e.target.closest?.('input,textarea,select,[contenteditable]')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      open(document.getElementById(scene.sessionSuspended ? 'session-navigation' : 'btn-atlas-navigation'));
      if (!drawer.hidden) field.focus();
    }
  },true);
  return { open(button) { open(button); return !drawer.hidden; }, openTarget(key) {
    const entry = navigationTarget(entries, key);
    if (!entry || !entry.systemId) return false;
    navigate(entry,false);
    return scene.sessionSuspended;
  } };
}
