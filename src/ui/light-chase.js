import { SITES, clamp, sighting } from '../light-chase.js';
import { createLightChaseView } from '../scene/light-chase.js';
import { captureCanvasThumbnail } from '../wonder-postcards.js';
import { createHud, icon } from './light-chase-hud.js';
import { REMNANT, SAMPLES } from '../remnant-flight.js';
import { installRemnant } from './remnant-flight.js';
import { FLIGHT_SITES } from '../atlas-flybys.js';
import { installWildFlight } from './wild-flight.js';

const stopsWithDive = [...SITES, REMNANT, ...FLIGHT_SITES];
const diveIndex = SITES.length;
const firstFlight = diveIndex + 1;
const number = i => String(i + 1).padStart(2, '0');
const idOf = (site, aligned = true, signal) => 'light-' + site.id + (signal ? '-' + signal.id : aligned ? '' : '-free');
const remnantCards = album => album.list().filter(card => card.wonderId.startsWith(idOf(REMNANT)));
const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export function installLightChase({ renderer, ledger, album, audio, record, sound, reduced, exit, wake }) {
  const hud = createHud();
  const el = selector => hud.querySelector(selector);
  const btn = name => el('[data-lc="' + name + '"]');
  const stops = [...hud.querySelectorAll('[data-stop]')];
  const dialog = el('dialog'), grid = el('.lc-grid'), review = el('.lc-review');
  const ready = el('[role=status]'), primary = btn('guide'), zoom = btn('reset');
  const app = document.getElementById('app');
  const camera = btn('snap'), nav = el('nav');
  const held = new Set(), touches = new Map();
  const found = site => ledger.state.discoveries.some(d => d.id === idOf(site));
  const collected = () => SITES.filter(found).length;
  let view, index = 0, site = SITES[0], pose = [...site.origin];
  let clock = 0, status = sighting(index, pose, 0), pilot, flight, last, action, next;
  let still = null;
  let previousStop = 0;
  let returnIndex = 0, lastFlight = firstFlight;
  const dive = installRemnant({ hud, renderer, audio, ledger, record, reduced, leave: () => go(previousStop) });
  const wild = installWildFlight({
    hud, renderer, audio, ledger, record, reduced,
    travel: i => go(firstFlight+i), leave: () => go(returnIndex),
  });
  const flightCards = () => album.list().flatMap(card => {
    const world = FLIGHT_SITES.findIndex(w => card.wonderId === idOf(w) || card.wonderId === idOf(w,false));
    return world < 0 ? [] : [{ i: firstFlight+world, card, aligned: card.wonderId === idOf(FLIGHT_SITES[world]) }];
  });

  function clearInput() {
    held.clear();
    touches.clear();
    last = null;
  }

  function refreshStops() {
    btn('album').querySelector('b').textContent = site.free ? flightCards().length + ' 张' : site === REMNANT
      ? remnantCards(album).length + ' 张'
      : collected() + ' / ' + SITES.length + (found(REMNANT) ? ' ✦' : '');
    stops.forEach((b, i) => {
      b.setAttribute('aria-current', String(index === i));
      b.classList.toggle('done', found(stopsWithDive[i]));
    });
  }

  function select(i) {
    if (site.free) wild.exit();
    else {
      returnIndex = index;
      if (site === REMNANT) dive.exit();
      else previousStop = index;
    }
    index = i;
    site = stopsWithDive[i];
    const [target, name] = ({
      beacon: ['vela-ns', '船帆座脉冲中子星'],
      lens: ['bh-core', '黑洞吸积盘'],
      eclipse: ['imp-star', '帝国主序恒星'],
    })[site.id] ?? ['imp-gas', '奥林匹斯星环'];
    const depart = el('.lc-depart');
    depart.href = './explore/atlas-explore.html?roam=' + target;
    depart.title = '跃迁至' + name + '，自由驾驶星舰';
    action = null;
    refreshStops();
    if (site.free) {
      lastFlight = i;
      wild.enter(site,view.field);
      return;
    }
    if (site === REMNANT) {
      dive.enter(view.field);
      return;
    }
    pose = [...site.origin];
    clock = 0;
    el('.lc-index b').textContent = number(i) + ' / 0' + SITES.length;
    el('.lc-index span').textContent = site.name + '  ·  ' + site.en;
    el('h1').textContent = site.title;
    update();
  }

  function update() {
    status = sighting(index, pose, clock);
    const prompt = status.ready ? site.moment + ' · 按下快门'
      : status.waiting ? (pilot?.armed ? '已预设快门，光束到达时自动拍摄' : '已进入扫掠区，等待光束掠过')
      : (pilot ? '领航中' : status.direction) + '，' + site.prompt;
    if (ready.textContent !== prompt) ready.textContent = prompt;
    const state = pilot?.armed ? 'armed' : pilot ? 'stop' : status.ready ? 'capture' : status.waiting ? 'wait' : 'guide';
    if (action !== state) {
      action = state;
      primary.innerHTML = state === 'armed' ? icon('pause') + '取消预拍'
        : state === 'stop' ? icon('pause') + '接管飞行'
        : state === 'capture' ? icon('shutter') + '拍下此刻'
        : state === 'wait' ? icon('focus') + '预设快门' : icon('ship') + site.guide;
      hud.classList.toggle('in-focus', status.ready);
      if (status.ready && !flight) audio.play('scan');
    }
    const percent = Math.round(pose[2] * 100) + '%';
    if (zoom.textContent !== percent) zoom.textContent = percent;
    const progress = (status.progress * 100).toFixed(1);
    if (camera.style.getPropertyValue('--progress') !== progress) camera.style.setProperty('--progress', progress);
  }

  function go(i) {
    if (flight) return;
    pilot = null;
    clearInput();
    if (reduced() || i === index) { select(i); return; }
    flight = { age: 0, dest: i };
    hud.classList.add('jumping');
    audio.play('warp_intra_thrust');
  }

  function info(text) {
    el('#lc-heading').textContent = text;
    if (!dialog.open) {
      clearInput();
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    btn('close').focus({ preventScroll: true });
  }

  function openAlbum() {
    if (flight) return;
    const count = collected();
    const flights = flightCards();
    info(site.free ? '飞行相册 · ' + flights.length + ' 张'
      : (count === SITES.length ? '追光航线完成' : '航行相册 · 追光') + '  ' + count + ' / ' + SITES.length);
    btn('codex').hidden = count !== SITES.length;
    btn('dive').hidden = false;
    const sampled = dive.completed();
    btn('dive').querySelector('span').textContent = (site === REMNANT ? '返回星云深潜' : '前往星云深潜') +
      ' · 采样  ' + sampled + ' / ' + SAMPLES.length;
    grid.hidden = false;
    review.hidden = el('.lc-dialog-actions').hidden = true;
    grid.replaceChildren();
    const route = [true, false].flatMap(aligned => SITES.map((s,i) => ({
      i, aligned, card: album.getById('pc-' + idOf(s, aligned)),
    }))).filter(entry => entry.aligned || entry.card);
    const shots = remnantCards(album).map(card => ({
      i: diveIndex, card, aligned: card.wonderId !== idOf(REMNANT, false),
    }));
    const entries = site.free ? flights.concat(shots,route)
      : site === REMNANT ? shots.concat(route,flights) : route.concat(shots,flights);
    for (const {i, card, aligned} of entries) {
      const s = stopsWithDive[i];
      const slot = document.createElement('button');
      slot.innerHTML = (card ? '<img alt="">' : icon(s.id)) + '<span></span><b></b>';
      slot.querySelector('span').textContent = s === REMNANT || s.free ? card.title : aligned ? s.moment : s.title + ' · 随拍';
      slot.querySelector('b').textContent = card ? '查看' : (found(s) ? '重新拍摄' : '前往');
      if (card) slot.querySelector('img').src = card.dataUrl;
      slot.onclick = () => {
        if (card) showImage(i, card, aligned);
        else { dialog.close(); go(i); }
      };
      grid.append(slot);
    }
  }

  function showImage(i, card, aligned, original = false, saved = true) {
    const s = stopsWithDive[i], full = still?.id === card.id;
    const extra = s === REMNANT;
    const signal = extra && SAMPLES.find(k => card.wonderId === idOf(REMNANT, true, k));
    const url = full ? still.url : card.dataUrl;
    const count = collected();
    info(!saved ? '存储空间不足 · 请保存到设备'
      : s.free ? '自由飞行 · ' + s.title
      : signal ? '星云深潜 · ' + signal.label
      : extra ? (aligned ? '星云深潜 · 客星余晖' : '星云深潜 · 途中留影')
      : aligned && count === SITES.length ? '追光航线完成  ·  ' + count + ' / ' + SITES.length
      : aligned ? '奇景已收录  ·  ' + count + ' / ' + SITES.length : '自由留影');
    btn('dive').hidden = btn('codex').hidden = grid.hidden = true;
    review.hidden = el('.lc-dialog-actions').hidden = false;
    const img = review.querySelector('img');
    img.src = url;
    img.alt = s.title;
    el('h3').textContent = s.name + '  /  ' + (aligned ? s.moment : s.title);
    el('.lc-review p').textContent = signal ? signal.note + '这张明信片单独显示了该区域的发光示意。'
      : aligned || s.free ? s.detail : extra ? '穿过三个发光区，采集信号后就能回看超新星爆发。'
      : '随拍已保留。' + s.prompt + '，再拍一张就能完成这次观测。';
    const download = el('a[download]');
    download.href = url;
    download.download = 'Atlas-' + card.wonderId + (full ? '.png' : '.jpg');
    download.textContent = full ? '保存原图' : '保存明信片';
    btn('albumBack').hidden = !original;
    btn('next').textContent = !original ? '前往这里' : s.free ? '继续飞行' : extra ? '继续深潜' : !aligned ? '继续观测' : count === SITES.length ? '查看全册' : '下一处奇景';
    next = () => {
      if (original && (extra || s.free)) { dialog.close(); return; }
      if (original && aligned && count === SITES.length) { openAlbum(); return; }
      dialog.close();
      if (!original) go(i);
      else if (aligned) {
        for (let step = 1; step <= SITES.length; step++) {
          const dest = (i + step) % SITES.length;
          if (!found(SITES[dest])) { go(dest); break; }
        }
      }
    };
  }

  // Repaint exactly the pose and phase the player saw, without advancing time.
  // This works with WebGL's default discardable drawing buffer.
  function shoot() {
    if (flight || !view || dialog.open) return;
    pilot = null;
    if (site.free) wild.draw();
    else if (site === REMNANT) dive.draw();
    else {
      update();
      view(index, pose, clock, status.pulse, 0);
    }
    const canvas = renderer.domElement;
    const aligned = site.free ? wild.complete : site === REMNANT ? dive.complete : status.ready;
    const ratio = canvas.width / canvas.height;
    const dataUrl = captureCanvasThumbnail(canvas, {
      width: Math.round(560 * Math.min(1, ratio)), height: Math.round(560 / Math.max(1, ratio)), quality: .86,
    });
    if (!dataUrl) { ready.textContent = '未能读取画面，请重试'; return; }
    const signal = site === REMNANT && dive.signal;
    const result = album.savePostcard({
      wonderId: idOf(site, aligned, signal), title: site.title + ' · ' + (signal ? signal.label : aligned ? site.moment : '随拍'),
      subtitle: site.name, sourceTag: '追光航线 · 艺术模拟', dataUrl,
    });
    if (!result.ok) { ready.textContent = '未能保存，请重试'; return; }
    still = { id: result.card.id, url: canvas.toDataURL('image/png') };
    if (aligned) {
      record(idOf(site), '追光摄影', site.moment, { wonderId: site.wonder });
    }
    refreshStops();
    audio.play(aligned ? 'collect' : 'ui');
    showImage(index, result.card, aligned, true, result.saved && (!aligned || ledger.persistent !== false));
  }

  function guide() {
    if (flight) return;
    if (site.free) { wild.action('guide'); return; }
    if (site === REMNANT) { dive.controls.guide(); return; }
    if (pilot) pilot = null;
    else if (status.ready) { shoot(); return; }
    else {
      pilot = { origin: [...pose], age: 0, armed: status.waiting };
      if (!pilot.armed) audio.play('warp_intra_thrust');
    }
    update();
  }

  function step(yaw, pitch, distance) {
    if (flight || site === REMNANT) return;
    pilot = null;
    pose[0] = clamp(pose[0] + yaw, -1.5, 1.5);
    pose[1] = clamp(pose[1] + pitch, -.98, .98);
    pose[2] = clamp(pose[2] + distance);
    update();
  }

  function frame(now, virtual) {
    const input = virtual?.size ? new Set([...held, ...virtual]) : held;
    const dt = last === null ? 0 : clamp((now - last) / 1000, 0, .16);
    last = now;
    if (dialog.open || document.hidden) return;
    clock += dt;
    let warp = 0;
    if (flight) {
      flight.age += dt / 1.24;
      if (flight.age >= .5 && flight.orbit) {
        close(site.wonder, false, site === REMNANT ? { band: dive.band } : undefined);
        return;
      }
      if (flight.age >= .5 && index !== flight.dest) select(flight.dest);
      if (flight.age >= 1) {
        hud.classList.remove('jumping');
        flight = null;
        audio.play('warp_exit');
      } else warp = Math.sin(flight.age * Math.PI);
    } else if (site !== REMNANT && !site.free) {
      const diff = (a, b) => Number(input.has(a)) - Number(input.has(b));
      if (input.size) step((diff('KeyD','KeyA') + diff('ArrowRight','ArrowLeft')) * dt * .57,
        diff('ArrowUp','ArrowDown') * dt * .48, diff('KeyW','KeyS') * dt * .59);
      if (pilot && !pilot.armed) {
        pilot.age = reduced() ? 1 : Math.min(1, pilot.age + dt / 2.7);
        const u = pilot.age ** 2 * (3 - 2 * pilot.age);
        pose = pilot.origin.map((v, i) => v + u * (site.target[i] - v));
        if (pilot.age === 1) pilot = null;
      }
    }
    if (site === REMNANT || site.free) {
      (site.free ? wild : dive).frame(dt,input,warp,Boolean(flight));
      wake();
      return;
    }
    update();
    if (status.ready && pilot?.armed) { shoot(); return; }
    view(index, pose, clock, status.pulse, warp);
    wake();
  }

  function clean(value) {
    hud.classList.toggle('clean', value);
    btn('restore').hidden = !value;
    hud.focus();
  }
  function close(wonder, codex = false, opts) {
    if (dialog.open) dialog.close();
    hud.hidden = true;
    app.inert = false;
    app.classList.remove('chasing');
    clearInput();
    audio.stopWarp();
    pilot = flight = null;
    hud.classList.remove('jumping');
    exit(wonder, codex, opts);
  }
  function setSound(enabled) {
    btn('sound').innerHTML = icon(enabled ? 'sound' : 'mute');
    btn('sound').setAttribute('aria-pressed', String(enabled));
  }
  function open(resume = false, activeWonder, opts) {
    view ??= createLightChaseView(renderer);
    clearInput();
    app.inert = true;
    app.classList.add('chasing');
    hud.hidden = false;
    clean(false);
    setSound(sound(false));
    btn('map').querySelector('span').textContent = resume ? '返回' : '星图';
    btn('map').title = resume ? '返回原场景 (Esc)' : '打开星图 (M / Esc)';
    const current = opts?.site ? stopsWithDive.indexOf(opts.site) : stopsWithDive.findIndex(s => s.wonder === activeWonder);
    select(current < 0 ? index : current);
    if (site === REMNANT && opts?.band !== undefined) dive.setBand(opts.band);
    wake();
  }

  const controls = {
    earth: () => close(null,false,{earthFlight:true}),
    map: () => close(), guide, snap: shoot, album: openAlbum,
    fly: () => go(lastFlight),
    dive: () => { dialog.close(); if (site !== REMNANT) go(diveIndex); },
    codex: () => close(null, true),
    visit: () => {
      if (flight) return;
      if (reduced()) { close(site.wonder, false, site === REMNANT ? { band: dive.band } : undefined); return; }
      pilot = null;
      flight = { age: 0, orbit: true };
      hud.classList.add('jumping');
      audio.play('warp_intra_thrust');
    },
    sound: () => setSound(sound(true)), hide: () => clean(true), restore: () => clean(false),
    in: () => step(0, 0, .1), out: () => step(0, 0, -.1), reset: () => go(index),
    close: () => dialog.close(), albumBack: openAlbum, next: () => next(),
  };
  dialog.addEventListener('close', () => {
    if (hud.hidden) return;
    last = null;
    hud.focus();
    wake();
  });
  hud.addEventListener('click', e => {
    e.stopPropagation();
    const button = e.target.closest('button');
    if (!button || flight) return;
    if (nav.contains(button)) go(Number(button.dataset.stop));
    else if (site.free && !flight && wild.action(button.dataset.lc,button)) {
      if (button.dataset.lc === 'launch') clearInput();
    }
    else if (site === REMNANT && dive.controls[button.dataset.lc]) {
      if (!flight) dive.controls[button.dataset.lc](button);
    }
    else controls[button.dataset.lc]?.();
    if (e.detail && !dialog.open && !hud.hidden) hud.focus();
  });
  hud.onpointerdown = e => {
    if (flight || dialog.open || e.target.closest('a,button,input,label,select') || e.button !== 0) return;
    hud.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, e);
  };
  hud.onpointermove = e => {
    const prev = touches.get(e.pointerId);
    if (!prev) return;
    touches.set(e.pointerId, e);
    const size = Math.min(hud.clientWidth, hud.clientHeight);
    if (site === REMNANT || site.free) {
      (site.free ? wild : dive).drag((e.clientX-prev.clientX)/size, (prev.clientY-e.clientY)/size);
    } else if (touches.size > 1) {
      const other = [...touches.values()].find(t => t.pointerId !== e.pointerId);
      const span = t => Math.hypot(t.clientX - other.clientX, t.clientY - other.clientY);
      step(0,0,(span(e) - span(prev)) / size * 1.7);
    } else {
      step((e.clientX-prev.clientX) * 1.52/size, (prev.clientY-e.clientY) * 1.18/size, 0);
    }
  };
  hud.onlostpointercapture = hud.onpointerup = hud.onpointercancel = e => touches.delete(e.pointerId);
  hud.addEventListener('wheel', e => {
    if (dialog.open || e.ctrlKey || e.target.closest('select')) return;
    e.preventDefault();
    const change = clamp(-e.deltaY * (e.deltaMode ? .035 : .001), -.16, .16);
    if (site.free && !flight) wild.wheel(change);
    else step(0, 0, change);
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (hud.hidden) return;
    e.stopPropagation();
    if (dialog.open || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.target.closest('select')) return;
    const code = e.code;
    if (e.target === dive.slider && code.startsWith('Arrow')) return;
    if (site.free && !flight && code==='KeyS' && !e.repeat) wild.action('brake');
    if (keys.includes(code) || (site.free && code.startsWith('Shift'))) { e.preventDefault(); held.add(code); return; }
    if (e.repeat || code === 'Tab') return;
    if (code === 'Space' && e.target.closest('button')) return;
    if (code === 'Escape') { if (btn('restore').hidden) close(); else clean(false); }
    else if (code === 'KeyM') close();
    else if (code === 'KeyH' || code === 'KeyU') clean(btn('restore').hidden);
    else if (code === 'Space') { e.preventDefault(); shoot(); }
    else if (code === 'KeyG') guide();
    else if (site.free && !flight && ['KeyP','KeyV','KeyR','KeyF'].includes(code)) {
      if (code === 'KeyR') clearInput();
      wild.action({ KeyP:'hold',KeyV:'view',KeyR:'launch',KeyF:'cycle' }[code]);
    }
    else if (site === REMNANT && !flight && code === 'KeyP') dive.controls.cruise();
    else if (site === REMNANT && !flight && code === 'KeyV') dive.controls.camera();
    else if (site === REMNANT && !flight && code === 'KeyF') dive.controls.band();
    else if (site === REMNANT && !flight && code === 'KeyR') dive.controls.restart();
    else if (code === 'KeyR') go(index);
    else if (/^Digit[0-9]$/.test(code)) {
      const slot = code === 'Digit0' ? 9 : Number(code.at(-1)) - 1;
      if (slot < stopsWithDive.length) go(slot);
    }
  }, true);
  window.addEventListener('keyup', e => {
    if (!hud.hidden) { e.stopPropagation(); held.delete(e.code); }
  }, true);
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', clearInput);
  return {
    get padMode() {
      if (flight || dialog.open || !btn('restore').hidden) return '';
      return site.free ? 'wild' : site === REMNANT ? 'dive' : 'chase';
    },
    brake() { wild.action('brake'); },
    get active() { return !hud.hidden; }, get clean() { return !btn('restore').hidden; }, setClean:clean, open, frame };
}
