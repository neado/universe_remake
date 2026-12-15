import { SAMPLES, REMNANT, createDive, resumePoint, sampleId, steerDive, advanceDive, alignment, aimDive } from '../remnant-flight.js';
import { createRemnantView } from '../scene/remnant-flight.js';
import { icon } from './light-chase-hud.js';
import './remnant-flight.css';

const keyPair = (held, positive, negative) => Number(held.has(positive)) - Number(held.has(negative));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const text = (el, value) => { if (el.textContent !== value) el.textContent = value; };
function label(button, glyph, value) {
  if (button.textContent !== value) button.innerHTML = icon(glyph) + value;
}

export function installRemnant({ hud, renderer, audio, ledger, record, reduced, leave }) {
  const el = s => hud.querySelector(s);
  const btn = s => el('[data-lc="'+s+'"]');
  const status = el('[role=status]'), camera = btn('snap');
  const primary = btn('cruise'), guide = btn('guide');
  const completed = () => resumePoint(id => ledger.state.discoveries.some(r => r.id === id));
  hud.insertAdjacentHTML('beforeend', `
    <button data-lc="lock" class="m1-knot" aria-label="领航至当前采样点" title="点按锁定这一处采样点">
      <svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <path d="M7 23V12q0-5 5-5h11m34 0h11q5 0 5 5v11m0 34v11q0 5-5 5H57m-34 0H12q-5 0-5-5V57"/>
        <path d="M37 40h6m-3-3v6"/>
      </svg><span></span>
    </button>
    <div class="m1-notice" role="status" aria-live="polite" hidden></div>
    <div class="m1-bands" role="group" aria-label="分层观察示意，按 F 切换">
      <button type="button" data-lc="band" data-band="0" title="合成画面 (F)">合成</button>
      ${SAMPLES.map((s,i)=>`<button type="button" data-lc="band" data-band="${i+1}" style="--signal:${s.color}" title="${s.note} (F)">${s.label}</button>`).join('')}
    </div>
    <div class="m1-deck">
      <button type="button" data-lc="return">${icon('back')} 追光航线</button>
      <ol aria-label="采样进度">${SAMPLES.map(s=>`<li style="--sample:${s.color}"><b></b><span>${s.label}</span><small>${s.short}</small></li>`).join('')}</ol>
      <label hidden class="m1-time"><span>恒星</span><input type="range" min="0" max="1000" value="1000" aria-label="星云演化回放"><span>遗迹</span></label>
      <div>
        <button type="button" data-lc="replay" title="切回超新星爆发演化回放" aria-label="演化回放" hidden>${icon('remnant')}<span>演化回放</span></button>
        <button type="button" data-lc="restart" title="从起点重飞采样，保留已采集的数据 (R)" aria-label="重新飞行">${icon('restart')}<span>重飞采样</span></button>
        <button type="button" data-lc="camera" title="切换视角 (V)"></button>
      </div>
    </div>`);
  const marker = btn('lock'), notice = el('.m1-notice'), samples = el('.m1-deck ol');
  const bands = el('.m1-bands'), replayBtn = btn('replay'), restartBtn = btn('restart');
  const timeline = el('.m1-time'), slider = timeline.querySelector('input');
  let d, render, width, height, dirty = true;

  function normalizeBand(val) {
    const n = Number(val);
    return Number.isInteger(n) && n >= 0 && n <= SAMPLES.length ? n : 0;
  }

  function enter(field, restart = false, initialBand = null) {
    render ??= createRemnantView(renderer, field);
    const keepBand = initialBand !== null ? normalizeBand(initialBand) : (restart && d ? d.band : 0);
    d = createDive(restart ? 0 : completed());
    d.cockpit = d.stage === SAMPLES.length;
    d.band = keepBand;
    hud.classList.add('m1');
    marker.hidden = notice.hidden = true;
    el('.lc-index b').textContent = 'M1';
    el('.lc-index span').textContent = REMNANT.name + '  ·  ' + REMNANT.en;
    primary.title = '暂停或继续 (P)';
    resize();
    update();
  }

  function exit() {
    hud.classList.remove('m1');
    primary.hidden = true;
    guide.hidden = false;
    btn('visit').hidden = false;
    camera.setAttribute('aria-label','拍摄明信片');
    hud.classList.remove('in-focus');
  }

  function resize() {
    width = hud.clientWidth;
    height = hud.clientHeight;
    dirty = true;
  }
  window.addEventListener('resize', resize);
  renderer.domElement.addEventListener('webglcontextrestored', resize);

  function update() {
    dirty = true;
    const node = SAMPLES[d.stage], complete = !node;
    const info = alignment(d);
    const braking = node && info.distance <= 7.2 && !info.inside;
    const previous = SAMPLES[d.stage-1];
    const showNotice = d.flash > 0 && !complete;
    notice.hidden = !showNotice;
    if (showNotice) text(notice, previous.label + '已收录 · ' + previous.note);
    text(el('h1'),complete ? REMNANT.moment : REMNANT.title);
    hud.classList.toggle('in-focus', complete);
    const unlockedAll = completed() === SAMPLES.length;
    primary.hidden = false;
    guide.hidden = complete;
    btn('visit').hidden = false;
    samples.hidden = complete;
    bands.hidden = false;
    timeline.hidden = !complete;
    replayBtn.hidden = complete || !unlockedAll;
    restartBtn.querySelector('span').textContent = complete ? '重飞采样' : '重飞';
    label(btn('camera'),'hide',d.cockpit ? '跟随' : '舷窗');
    for (const [i, button] of [...bands.children].entries()) {
      const pressed = String(i === d.band);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
    for (const [i, li] of [...samples.children].entries()) {
      li.classList.toggle('acquired', i < d.stage);
      li.classList.toggle('current', i === d.stage);
    }
    camera.style.setProperty('--progress', (100*info.progress).toFixed(1));
    if (complete) {
      const phase = d.replay < .09 ? '爆发前的恒星' : d.replay < .25 ? '超新星爆发'
        : d.replay < .65 ? '抛射物向外扩张' : d.replay < .94 ? '脉冲星风点亮内云' : '蟹状星云';
      const signal = SAMPLES[d.band-1];
      text(status, signal && d.replay === 1 ? signal.note : '演化回放 · ' + phase);
      label(primary, d.playing ? 'pause' : 'play', d.playing ? '暂停回放' : d.replay === 1 ? '重看爆发' : '继续回放');
      slider.value = String(Math.round(d.replay*1000));
      slider.setAttribute('aria-valuetext',phase);
    } else {
      const dx = node.x-d.x, dy = node.y-d.y;
      const direction = Math.abs(dx)>Math.abs(dy) ? (dx>0 ? '向右' : '向左') : (dy>0 ? '向上' : '向下');
      const message = d.paused ? '航行暂停 · 调整航向即可继续'
        : d.pilot ? '自动领航 · 正在接近' + node.label
        : !d.started ? '拖动或按 WASD，飞入发光区'
        : info.inside ? '航向已对准 · 保持航向采样'
        : braking ? '已减速 · ' + direction + '拖动，或点按目标'
        : direction + '拖动，靠近' + node.label;
      text(status,message);
      const moving = d.started && !d.paused;
      label(primary, moving ? 'pause' : 'play', !d.started ? '开始飞行' : moving ? '暂停航行' : '继续航行');
      label(guide, d.pilot ? 'drag' : 'ship', d.pilot ? '接管飞行' : '自动领航');
    }
  }

  function positionTarget(point) {
    marker.hidden = !point.visible;
    if (!point.visible) return;
    const k = SAMPLES[d.stage];
    const x = point.x*width, y = point.y*height;
    const radius = clamp(point.radius*height+9,26,Math.min(76,width*.115));
    const left = clamp(x, Math.max(radius,59), width-Math.max(radius,59));
    const top = clamp(y, Math.min(height*.31, radius+89), height-(width<701?150:123)-radius);
    const outside = Math.abs(left-x)>5 || Math.abs(top-y)>5;
    const arrow = !outside ? '' : Math.abs(left-x)>Math.abs(top-y) ? (x>left?'→ ':'← ') : (y>top?'↓ ':'↑ ');
    marker.style.setProperty('--knot', k.color);
    marker.style.setProperty('--bracket', (outside ? 52 : radius*2).toFixed(1)+'px');
    marker.style.transform = 'translate('+left.toFixed(1)+'px,'+top.toFixed(1)+'px) translate(-50%,-50%)';
    text(marker.querySelector('span'), arrow + k.label + '  ·  ' + Math.ceil(Math.hypot(d.x-k.x,d.y-k.y,d.z-k.z)) + ' u');
  }

  function draw(warp = 0) {
    positionTarget(render(d,warp,reduced()));
  }

  function frame(dt, held, warp, inTransit) {
    if (!inTransit) {
      const dx = keyPair(held,'KeyD','KeyA')+keyPair(held,'ArrowRight','ArrowLeft');
      const dy = keyPair(held,'KeyW','KeyS')+keyPair(held,'ArrowUp','ArrowDown');
      if (dx || dy) steerDive(d, dx*dt*12, dy*dt*12);
      // Keep input live without re-shading an unchanged full-screen nebula.
      const quiet = reduced();
      const animated = SAMPLES[d.stage] ? !d.paused && (d.started || !quiet) : d.playing || (d.flash > .65 && !quiet);
      if (!dirty && !animated) return;
      const knot = advanceDive(d, dt, quiet);
      if (knot) {
        record(sampleId(knot),'星云采样',knot.label,{ wonderId: REMNANT.wonder });
        if (d.stage === SAMPLES.length) {
          d.cockpit = true;
          audio.play('warp_bass');
        } else audio.play('collect');
      }
      update();
    }
    draw(warp);
    dirty = inTransit;
  }

  function toggle() {
    if (d.stage === SAMPLES.length) {
      if (d.replay === 1) d.replay = 0;
      d.playing = !d.playing;
    } else if (!d.started) d.started = true;
    else d.paused = !d.paused;
    update();
  }

  function autopilot() {
    if (!SAMPLES[d.stage]) return;
    if (d.pilot) {
      d.pilot = false;
      d.aimX = d.x;
      d.aimY = d.y;
    } else aimDive(d,true);
    update();
  }

  slider.addEventListener('input', () => {
    d.playing = false;
    d.replay = slider.valueAsNumber / 1000;
    d.flash = 0;
    update();
  });
  const controls = {
    cruise: toggle, guide: autopilot, return: leave, restart: () => enter(null,true),
    replay: () => {
      if (completed() !== SAMPLES.length) return;
      const keepBand = d ? d.band : 0;
      d = createDive(SAMPLES.length);
      d.cockpit = true;
      d.band = keepBand;
      marker.hidden = notice.hidden = true;
      update();
    },
    camera: () => { d.cockpit = !d.cockpit; update(); },
    lock: () => { aimDive(d,false); update(); },
    band: button => {
      d.band = button ? normalizeBand(button.dataset.band) : (d.band + 1) % (SAMPLES.length + 1);
      update();
    },
  };
  return {
    enter, exit, frame, draw, controls, slider, completed,
    setBand(band) {
      if (!d) return;
      d.band = normalizeBand(band);
      update();
    },
    get band() { return d?.band ?? 0; },
    get complete() { return d.stage === SAMPLES.length; },
    get signal() { return SAMPLES[d.band-1]; },
    drag: (dx,dy) => steerDive(d,dx*36,dy*36),
  };
}
