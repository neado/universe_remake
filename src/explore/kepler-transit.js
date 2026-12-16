import { KEPLER_22_DISCOVERY, keplerIntensity as intensity } from './kepler-host-model.js';
import { openKeplerHostObservation } from './kepler-host-observation.js';

// Discovery fit, not a prediction of the next transit or an observed image.
// Borucki et al., 2012, table 1 and §7: https://arxiv.org/pdf/1112.1640
const { ratio, impact, durationH, limb: coefficients } = KEPLER_22_DISCOVERY;
const halfMinutes = durationH * 30;
const speed = Math.sqrt((1 + ratio) ** 2 - impact ** 2) / halfMinutes;
const windowEnd = 270;
// Disk average = integral from 0 to 1 of 2 mu I(mu) dmu.
const diskMean = 1 - coefficients.reduce((s, a, i) => s + a * (i + 1) / (i + 5), 0);

// Short straight chord, constant projected speed. Integrate the covered arc of
// each stellar annulus, including ingress and egress. Distances in star radii.
export function keplerTransit(minutes, darkened = true) {
  const x = minutes * speed, d = Math.hypot(x, impact);
  if (d >= 1 + ratio) return { x, ppm: 0, phase: x < 0 ? '凌前' : '凌后' };
  const lo = d - ratio, hi = Math.min(1, d + ratio);
  let loss = 0;
  // Sine substitution concentrates samples at the two contact singularities.
  const n = 128, half = (hi - lo) * 0.5;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (i + .5) / n;
    const r = lo + half * (1 - Math.cos(a));
    const angle = Math.acos(Math.min(1, (r * r + d * d - ratio * ratio) / (2 * r * d)));
    loss += angle * r * Math.sin(a) * (darkened ? intensity(r) : 1);
  }
  const ppm = 2e6 * half * loss / (n * (darkened ? diskMean : 1));
  const phase = d > 1 - ratio ? (x < 0 ? '入凌' : '出凌') : x === 0 ? '凌中' : '盘内';
  return { x, ppm, phase };
}

// Generate once per view, not on each slider movement. Granulation and warm
// display palette are illustrative, and do not enter the photometry model.
function diskTexture(darkened) {
  const disk = document.createElement('canvas');
  const side = disk.width = disk.height = 600;
  const ctx = disk.getContext('2d'), image = ctx.createImageData(side, side);
  let seed = 22;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const u = (2 * x + 1) / side - 1, v = (2 * y + 1) / side - 1, r = Math.sqrt(u * u + v * v);
      if (r > 1) continue;
      const lum = darkened ? intensity(r) * (.875 + .25 * random()) : .89;
      const p = (y * side + x) * 4;
      image.data[p] = 256 * Math.sqrt(lum);
      image.data[p + 1] = 213 * lum;
      image.data[p + 2] = 142 * lum * lum;
      image.data[p + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return disk;
}

function drawDisk(ctx, disk, x) {
  const r = 118, cx = 150, cy = 147;
  const px = cx + x * r, py = cy - impact * r;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 300, 300);
  function circle(x, y, radius) {
    ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI);
  }
  function transit() {
    ctx.drawImage(disk, cx - r, cy - r, r * 2, r * 2);
    circle(px, py, r * ratio);
    ctx.fillStyle = '#070a10'; ctx.fill();
  }
  const halo = ctx.createRadialGradient(cx, cy, r - 1, cx, cy, r * 1.27);
  halo.addColorStop(0, '#e6994d55'); halo.addColorStop(.36, '#eb9a4014'); halo.addColorStop(1, '#efb75000');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, 300, 300);
  transit();
  ctx.strokeStyle = '#f1d699'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(px, py - 8); ctx.lineTo(px, py - 31);
  ctx.lineTo(px + (x < 0 ? 10 : -10), py - 31); ctx.stroke();
  ctx.fillStyle = '#f7e1b1'; ctx.textAlign = 'center'; ctx.font = '14px system-ui';
  ctx.fillText('22 b', px, py - 37);

  // The inset follows the same occultation at six times the main scale.
  const lx = 242, ly = 232;
  ctx.save();
  circle(lx, ly, 47); ctx.fillStyle = '#090e18'; ctx.fill(); ctx.clip();
  ctx.translate(lx, ly); ctx.scale(6, 6); ctx.translate(-px, -py); transit(); ctx.restore();
  circle(lx, ly, 47); ctx.strokeStyle = '#f4dfb5'; ctx.stroke();
  ctx.fillText('×6', lx, ly + 62);
}

const chartX = m => 8 + 280 * (m + windowEnd) / (2 * windowEnd);
const chartY = ppm => 11 + ppm * .138;
function trace(darkened) {
  const points = [];
  for (let m = -windowEnd; m <= windowEnd; m += 2) {
    points.push(chartX(m).toFixed(2) + ',' + chartY(keplerTransit(m, darkened).ppm).toFixed(2));
  }
  return points.join(' ');
}

export function createKeplerObservation(resetFlightInput, target = 'kep-22b') {
  const host = target === 'kep-star';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = host ? 'stellar-launch' : 'kepler-observe';
  button.setAttribute('aria-haspopup', 'dialog');
  if (host) button.dataset.keplerHostFor = target;
  button.textContent = host ? '主星测光 · 星盘亮度' : '凌星测光 · Kepler-22 b';
  button.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  });
  button.addEventListener('click', () => {
    resetFlightInput();
    if (host) openKeplerHostObservation();
    else openPhotometer();
  });
  return button;
}

function openPhotometer() {
  const panel = document.createElement('dialog');
  panel.className = 'kepler-transit';
  panel.setAttribute('aria-labelledby', 'kepler-title');
  panel.innerHTML = `
    <header><div><small>KEPLER-22  /  凌星测光</small><h2 id="kepler-title">行星经过时，星光暗了多少？</h2></div>
      <button type="button" data-close>关闭</button></header>
    <div class="kepler-view">
      <canvas width="600" height="600" role="img" aria-label="Kepler-22 b 凌星几何示意，右下角放大六倍"></canvas>
      <section aria-label="光变曲线模型">
        <div class="kepler-values"><span data-clock></span><span>模拟 <strong data-ppm></strong></span></div>
        <svg viewBox="0 0 296 106" aria-label="模拟光变曲线，纵轴为星光相对变化，横轴为距凌中的时间" role="img">
          <path d="M8 11H288M8 45.5H288M8 80H288" stroke="#b4bdcb42" fill="none" stroke-dasharray="3 4"/>
          <polyline fill="none" stroke="#8ed7fb" stroke-width="2"/>
          <path data-cursor stroke="#ffe0a0"/><circle cy="11" r="4" fill="#ffe0a0"/>
          <g fill="#bdcbdc" font-size="12"><text x="14" y="101">−4.5 h</text><text x="148" y="101" text-anchor="middle">0</text><text x="282" y="101" text-anchor="end">+4.5 h</text></g>
        </svg>
        <input autofocus type="range" min="-270" max="270" value="0" aria-label="拖动模拟凌星时间，按方向键每次移动一分钟">
        <div class="kepler-stops">
          <button type="button" data-time="-211">入凌</button>
          <button type="button" data-time="0">凌中</button>
          <button type="button" data-time="211">出凌</button>
        </div>
        <label><input type="checkbox" checked>临边昏暗</label>
        <p data-note></p>
      </section>
    </div>
    <footer>观测结果：每约 290 天一次，持续约 7.4 小时，星光减弱约 0.049%（492 ± 10 ppm）。<br>
    曲线与画面由 Borucki 等（2012）的参数模拟，不是原始数据或实拍。海洋为游戏设定。</footer>`;
  const get = s => panel.querySelector(s);
  const time = get('input[type=range]'), limb = get('input[type=checkbox]');
  const ctx = get('canvas').getContext('2d');
  let disk;
  function showTime() {
    const m = Number(time.value), { x, ppm, phase } = keplerTransit(m, limb.checked);
    if (ctx) drawDisk(ctx, disk, x);
    get('[data-clock]').textContent = phase + ' · ' + (m > 0 ? '+' : '') + m + ' 分';
    get('[data-ppm]').textContent = (ppm < .5 ? '0' : '−' + Math.round(ppm)) + ' ppm';
    time.setAttribute('aria-valuetext', phase + '，距凌中 ' + m + ' 分钟，星光减弱百万分之' + Math.round(ppm));
    const col = chartX(m);
    get('[data-cursor]').setAttribute('d', 'M' + col + ' 2V86');
    get('circle').setAttribute('cx', col);
    get('circle').setAttribute('cy', chartY(ppm));
  }
  function setModel() {
    if (ctx) disk = diskTexture(limb.checked);
    get('polyline').setAttribute('points', trace(limb.checked));
    get('[data-note]').textContent = limb.checked
      ? '拖动时间。星盘边缘较暗，遮住同样面积，星光减弱得更少。'
      : '对照模型：星盘亮度均匀。行星完全进入星盘后，遮光量不再变化。';
    showTime();
  }
  time.addEventListener('input', showTime);
  limb.addEventListener('change', setModel);
  for (const jump of panel.querySelectorAll('[data-time]')) {
    jump.addEventListener('click', () => { time.value = jump.dataset.time; showTime(); });
  }
  // Keep slider arrows, Space and Escape local. The normal keyup handler is
  // left intact so a key held before entering can never stick in the helm.
  panel.addEventListener('keydown', e => e.stopPropagation());
  get('[data-close]').addEventListener('click', () => panel.close());
  // A gamepad or Shift+J can transfer to the independent atlas while a native
  // dialog is open. Never let a hidden modal block that session.
  const observer = new MutationObserver(() => {
    if (document.body.classList.contains('session-active')) panel.close();
  });
  panel.addEventListener('close', () => { observer.disconnect(); panel.remove(); }, { once: true });
  setModel();
  document.body.appendChild(panel);
  panel.showModal();
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}
