import { BETELGEUSE_OBSERVATIONS } from './stellar-observatory-eso.js';

// Illustrative blackbody, not an observed spectrum or stellar atmosphere fit.
// B_lambda uses a common wavelength axis; each curve is normalized to its own peak.
const WIEN_NM_K = 2.897771955e6;
const C2_NM_K = 1.438776877e7;
const SUN = 5772;
const MIN = 100, MAX = 1500;
const records = {
  'imp-star': {
    title: '帝国主序恒星', className: '虚构 · G2V 暖白矮星', temp: SUN,
    color: '#ffe3a0', disk: [255, 204, 124], seed: 122,
    modes: [
      ['可见光球', '450 nm 可见光示意。对流呈细粒纹理，局部磁活动抑制对流，形成较暗的黑子。'],
      ['极紫外日冕', '17.1 nm 极紫外假色示意。亮弧是磁场约束的热等离子体；这不是肉眼颜色，也不是黑体曲线。'],
    ],
    source: 'NASA／SDO 多波段太阳观测',
    url: 'https://science.nasa.gov/svs/sdo-wavelength-graphics/',
    claim: '太阳是这颗虚构恒星的类比，不是对帝国主星的测量。',
  },
  'ori-star': {
    title: '猎户座蓝超巨星', className: '虚构 · B1 Ia 蓝白超巨星',
    temp: 23000, color: '#98caff', disk: [209, 229, 255], seed: 101,
    modes: [
      ['可见光球', '光球在可见光下偏蓝白。高温令连续辐射峰进入紫外；画面不是对某颗猎户座恒星的成像。'],
      ['紫外星风', '紫外假色示意：辐射驱动稀薄等离子体向外流动。风的线谱可追踪失质量，但此处不合成谱线或失质量率。'],
    ],
    source: 'Puebla 等，ϵ Ori 的 X 射线、紫外及光谱观测',
    url: 'https://doi.org/10.1093/mnras/stv2783',
    claim: '实测类比为参宿二 ϵ Ori（B0 Ia）；本场景的 B1 Ia 主星和温度是设定。',
  },
  'arr-star': {
    title: '沙丘星域主星', className: '虚构 · K1V 暖橙矮星',
    temp: 5100, color: '#ffc997', disk: [255, 169, 100], seed: 663,
    modes: [
      ['蓝绿对比', '450 nm 模型：低温活动区相对更暗。与类太阳星相比，K 型光球温度较低，连续谱峰偏长波。'],
      ['近红外对比', '850 nm 模型：同一组较冷斑块，局部对比减弱。这里不推断该虚构恒星的实际黑子或活动强度。'],
    ],
    source: 'NASA／Hubble 的 K 型矮星观测与分类',
    url: 'https://science.nasa.gov/missions/hubble/goldilocks-stars-are-best-places-to-look-for-life/',
    claim: '游戏导览中的卡诺珀斯为设定，不把这颗 K 型星当作现实中的老人星。',
  },
  'bet-star': {
    title: '参宿四 · α Ori', className: '实有天体 · 红超巨星',
    temp: 3700, color: '#ffad86', disk: [255, 135, 75], seed: 666,
    modes: [
      ['ESO 实拍', '四期 VLT/SPHERE 成像，按原版顺序：2019.01、2019.12、2020.01、2020.03。南部变暗是照片中的空间特征；不要从这张蒙太奇读取光变值。'],
      ['光球模型', '示意：大尺度对流造成疏密不均的光球。画面没有拟合其中任何一帧。'],
      ['加入冷区', '示意：在南部降低光球局部亮度，比较视表面亮度的不对称。'],
      ['叠加尘幕', '示意：一团尘埃沿视线削弱背景星光。ESO 分析支持局部冷却与尘幕；这里不反演它们的形状、尺寸或光学厚度。'],
    ],
    source: 'ESO／VLT：参宿四“大变暗”观测',
    url: 'https://www.eso.org/public/news/eso2109/',
    claim: '实拍与模型是两个独立图层；没有拟合或重绘观测图像。',
  },
};

export const STELLAR_TARGETS = Object.freeze(Object.keys(records));
export function stellarPeakNm(temperature) {
  return WIEN_NM_K / temperature;
}

export function normalizedContinuum(wavelength, temperature) {
  if (!Number.isFinite(wavelength) || !Number.isFinite(temperature) || wavelength <= 0 || temperature <= 0) return 0;
  const peak = stellarPeakNm(temperature);
  return (peak / wavelength) ** 5 * Math.expm1(C2_NM_K / (peak * temperature)) / Math.expm1(C2_NM_K / (wavelength * temperature));
}

// Same temperature pair for the same modeled spot in the two frames.
export function localSpotContrast(wavelength, warm, cool) {
  return 1 - Math.expm1(C2_NM_K / (wavelength * warm)) / Math.expm1(C2_NM_K / (wavelength * cool));
}

const plotX = n => 32 + (n - MIN) * 366 / (MAX - MIN);
const plotY = q => 112 - q * 96;
const pathFor = temp => Array.from({ length: 141 }, (_, i) => {
  const w = MIN + i * 10, pos = plotX(w).toFixed(2) + ' ' + plotY(normalizedContinuum(w, temp)).toFixed(2);
  return (i === 0 ? 'M' : 'L') + pos;
}).join(' ');

function gradient(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [u, color] of stops) g.addColorStop(u, color);
  return g;
}
function randomFor(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}
const gauss = (x, y, a, b, wx, wy) => Math.exp(-(((x - a) / wx) ** 2 + ((y - b) / wy) ** 2));
const rgb = (c, a) => 'rgba(' + c.join(',') + ',' + a + ')';

function drawStar(canvas, id, mode) {
  const d = records[id], ctx = canvas.getContext('2d');
  if (!ctx) return;
  const random = randomFor(d.seed);
  const side = canvas.width, cx = side / 2, cy = side / 2;
  const radius = id === 'ori-star' && mode ? side * .265 : side * .33;
  const corona = id === 'imp-star' && mode;
  const wind = id === 'ori-star' && mode;
  const crimson = id === 'bet-star';
  const ktype = id === 'arr-star';
  const c = corona ? [255, 186, 91] : d.disk;
  const contrast = ktype ? localSpotContrast(mode ? 850 : 450, 5100, 4400) : .44;
  ctx.clearRect(0, 0, side, side);
  ctx.fillStyle = '#06101d';
  ctx.fillRect(0, 0, side, side);
  const hue = wind ? [103, 179, 255] : c;
  ctx.fillStyle = gradient(ctx, cx, cy, radius * 1.65, [[.48, rgb(hue, .18)], [.65, rgb(hue, .10)], [1, rgb(hue, 0)]]);
  ctx.fillRect(0, 0, side, side);
  for (let i = 0; i < 68; i++) {
    const x = random() * side, y = random() * side;
    ctx.fillStyle = 'rgba(204,226,255,' + (.11 + .33 * random()) + ')';
    ctx.fillRect(x, y, i % 8 === 0 ? 2 : 1, i % 8 === 0 ? 2 : 1);
  }
  const disk = document.createElement('canvas');
  const w = disk.width = disk.height = Math.ceil(radius * 2);
  const dc = disk.getContext('2d'), px = dc.createImageData(w, w);
  const spots = [[-.39, -.26, .122, .087], [-.18, -.31, .076, .067], [.45, .28, .126, .088]];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const x = (i + .5) * 2 / w - 1, y = (j + .5) * 2 / w - 1, r2 = x * x + y * y;
    if (r2 > 1) continue;
    const mu = Math.sqrt(1 - r2);
    const a = Math.sin(x * 44 + Math.sin(y * 28) + mu * 33);
    const b = Math.sin(y * 45 - Math.sin(x * 34) + mu * 21);
    let lum = (.36 + .64 * mu ** .48) * (.96 + .075 * a * b + .11 * (random() - .5));
    if (id === 'imp-star' || ktype) {
      const s = spots.reduce((acc, t) => Math.max(acc, gauss(x, y, ...t)), 0);
      lum *= corona ? .34 + s * .76 : 1 - contrast * s;
    } else if (crimson) {
      lum *= .70 + .36 * gauss(x, y, -.28, -.34, .31, .38)
        + .21 * gauss(x, y, .48, .28, .24, .32) + .17 * Math.cos(9 * x + 6 * y + mu * 5);
      if (mode > 1) lum *= 1 - .48 * gauss(x, y, .05, .57, .57, .29);
      if (mode > 2) lum *= Math.exp(-1.88 * gauss(x, y, -.18, .66, .55, .27));
    } else if (wind) lum *= .48;
    const p = (j * w + i) * 4;
    for (let t = 0; t < 3; t++) px.data[p + t] = c[t] * Math.max(0, lum) ** (.65 + t * .30);
    px.data[p + 3] = 255;
  }
  dc.putImageData(px, 0, 0);
  ctx.drawImage(disk, cx - radius, cy - radius);
  if (corona) {
    // Paired arc footpoints, not an image of the fictional star.
    for (let i = 0; i < 25; i++) {
      const s = spots[i % 3], p = random(), q = random();
      const x = cx + s[0] * radius + radius * (p - .5) * .23;
      const y = cy + s[1] * radius + radius * (q - .5) * .13;
      const up = (s[1] < 0 ? -1 : 1) * radius * (.25 + q * .55);
      const off = (s[0] < 0 ? -1 : 1) * radius * (.06 + p * .13);
      ctx.beginPath(); ctx.moveTo(x - 7, y);
      ctx.bezierCurveTo(x + off - 21, y + up, x + off + 31, y + up, x + 11, y + radius * .034);
      ctx.lineWidth = 1 + q * 1.25;
      ctx.strokeStyle = rgb([255, 204, 117], .22 + p * .48); ctx.stroke();
    }
  }
  if (wind) {
    for (let i = 0; i < 82; i++) {
      const theta = (i / 82 + random() * .016) * 2 * Math.PI;
      const length = radius * (1.30 + random() * .43);
      const f = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      const a = f(radius * (1.00 + .10 * random()), theta);
      const p = f(radius * 1.31, theta + .033), b = f(length, theta + .10 + random() * .08);
      const g = ctx.createLinearGradient(...a, ...b);
      g.addColorStop(0, rgb([177, 229, 255], .25 + random() * .34));
      g.addColorStop(1, rgb([96, 144, 255], 0));
      ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...p, ...b);
      ctx.strokeStyle = g; ctx.lineWidth = 1.1; ctx.stroke();
    }
  }
}

const styles = [
  '.stellar-launch{flex:none;min-height:40px;color:#ffe0a0;background:#e8c9870e;border-color:#e8c98766;white-space:normal}',
  '.stellar-observatory{box-sizing:border-box;margin:auto;width:min(760px,95vw);max-width:95vw;max-height:94dvh;overflow:auto;overscroll-behavior:contain;background:#0d1829;color:#edf4ff;border:1px solid #6c819d;border-radius:16px;padding:clamp(14px,2.5vw,24px);box-shadow:0 24px 95px #0009;font-size:14px}',
  '.stellar-observatory::backdrop{background:#020610c9}',
  '.stellar-observatory header,.stellar-observatory .stellar-row{display:flex;align-items:center;justify-content:space-between;gap:10px}',
  '.stellar-observatory h2{font-size:clamp(17px,3vw,22px);margin:1px 0 0}',
  '.stellar-observatory small,.stellar-observatory p,.stellar-observatory footer{color:#bccde2;font-size:13px;margin:6px 0;line-height:1.62}',
  '.stellar-observatory button{border:1px solid #4b6079;min-height:40px;white-space:normal;background:#121f34}',
  '.stellar-observatory button[aria-pressed=true]{color:#ffe0a0;border-color:#ffe0a0;background:#172942}',
  '.stellar-observatory button:focus-visible,.stellar-observatory input:focus-visible,.stellar-observatory a:focus-visible{outline:2px solid #ffdf95;outline-offset:2px}',
  '.stellar-observatory .stellar-modes{display:flex;flex-wrap:wrap;gap:7px;margin:14px 0 12px}',
  '.stellar-observatory .stellar-modes button{flex:1 1 auto}',
  '.stellar-observatory .stellar-grid{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:14px;align-items:start}',
  '.stellar-observatory figure{min-width:0;margin:0}',
  '.stellar-observatory canvas,.stellar-observatory img,.stellar-observatory svg{display:block;width:100%;height:auto;border-radius:8px}',
  '.stellar-observatory canvas,.stellar-observatory img{background:#06101d}',
  '.stellar-observatory figcaption{font-size:12px;color:#d0dbeb;margin:7px 0}',
  '.stellar-observatory img{object-fit:contain}',
  '.stellar-observatory [hidden]{display:none}',
  '.stellar-observatory .stellar-number{font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums;color:#ffe2a6}',
  '.stellar-observatory input{width:100%;height:34px;margin:0;accent-color:#ffdfa3;touch-action:pan-y}',
  '.stellar-observatory footer{border-top:1px solid #4b6079;padding-top:7px;margin-top:10px}',
  '.stellar-observatory a{color:#aadaff;text-decoration:underline;text-underline-offset:2px}',
  '.stellar-observatory .stellar-sampling{margin-top:3px;padding:6px 8px;background:#081222;border-radius:8px;color:#dbe7f7}',
  '@media(max-width:595px){.stellar-observatory .stellar-grid{grid-template-columns:minmax(0,1fr);gap:8px}.stellar-observatory canvas{max-width:min(230px,30dvh);margin:auto}.stellar-observatory .stellar-modes{margin:8px 0}.stellar-observatory svg{max-height:112px}}'
].join('\n');

function prepCss() {
  if (document.getElementById('stellar-observatory-css')) return;
  const style = document.createElement('style');
  style.id = 'stellar-observatory-css';
  style.textContent = styles;
  document.head.appendChild(style);
}

function make(label, tag = 'button') {
  const el = document.createElement(tag);
  if (tag === 'button') el.type = 'button';
  el.textContent = label;
  return el;
}

export function createStellarObservation(id, resetFlightInput) {
  if (!Object.hasOwn(records, id)) return null;
  prepCss();
  const button = make('恒星观测台 · 波段对照');
  button.dataset.stellarFor = id;
  button.className = 'stellar-launch';
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  });
  button.addEventListener('click', () => {
    resetFlightInput();
    openStellarObservation(id);
  });
  return button;
}

function openStellarObservation(id) {
  const d = records[id], panel = document.createElement('dialog');
  const ref = id === 'imp-star' ? records['arr-star'] : { temp: SUN, color: '#a2bdd5' };
  const betelgeuse = id === 'bet-star';
  panel.className = 'stellar-observatory';
  panel.dataset.stellar = id;
  panel.setAttribute('aria-labelledby', 'stellar-name');
  panel.innerHTML = [
    '<header><div><small data-class></small><h2 id="stellar-name"></h2></div><button type="button" autofocus data-close>关闭</button></header>',
    '<div class="stellar-modes" role="group" aria-label="观测层"></div>',
    '<div class="stellar-grid"><figure><canvas width="440" height="440" role="img"></canvas>',
    '<img hidden width="1280" height="602" alt="ESO VLT SPHERE 四期实测：左起 2019 年 1 月、2019 年 12 月、2020 年 1 月、2020 年 3 月"><figcaption data-caption></figcaption></figure>',
    '<section aria-label="黑体连续谱模型"><div class="stellar-row"><strong>连续谱模型</strong><output class="stellar-number" for="stellar-wave"></output></div>',
    '<svg viewBox="0 0 420 138" role="img" aria-label="归一化黑体连续谱，两条曲线各按自身峰值归一；横轴为波长，单位纳米">',
    '<path d="M32 16H398M32 64H398M32 112H398" stroke="#7690b051" fill="none" stroke-dasharray="4 4"/>',
    '<rect data-band y="16" height="96" fill="#b7daf711"/><path data-reference stroke="#a2bdd5" stroke-dasharray="3 4" fill="none" stroke-width="1.5"/>',
    '<path data-spectrum fill="none" stroke-width="2"/><path data-marker stroke="#edf5fe" fill="none"/><circle r="4" fill="#ffe0a0"/>',
    '<g fill="#bdcde3" font-size="12"><text x="32" y="132">100</text><text x="150" y="132" text-anchor="middle">550</text><text x="267" y="132" text-anchor="middle">1000</text><text x="398" y="132" text-anchor="end">1500 nm</text></g></svg>',
    '<input id="stellar-wave" type="range" min="100" max="1500" step="5" value="550" aria-label="连续谱波长，单位纳米">',
    '<p data-model-note></p><p class="stellar-sampling" data-sampling></p></section></div>',
    '<footer><p data-claim></p></footer>',
  ].join('');
  const $ = s => panel.querySelector(s);
  $('[data-class]').textContent = d.className;
  $('#stellar-name').textContent = d.title;
  const caption = $('[data-caption]'), canvas = $('canvas'), photo = $('img'), slider = $('#stellar-wave');
  let buttons = [];
  function setMode(index) {
    buttons.forEach((el, n) => el.setAttribute('aria-pressed', String(n === index)));
    const observed = betelgeuse && index === 0;
    canvas.hidden = observed;
    photo.hidden = !observed;
    photo.onerror = () => { photo.hidden = true; caption.textContent = '实拍图暂不可用。请通过下方 ESO 来源查看四期成像。'; };
    const copy = d.modes[index][1];
    caption.textContent = (observed ? '观测｜' : '示意｜') + copy;
    if (observed) {
      if (!photo.getAttribute('src')) photo.src = BETELGEUSE_OBSERVATIONS;
      const credit = make(' ESO/M. Montargès et al. · CC BY 4.0', 'a');
      credit.href = 'https://www.eso.org/public/images/eso2109a/';
      credit.target = '_blank'; credit.rel = 'noopener noreferrer';
      caption.append(credit);
    } else {
      canvas.setAttribute('aria-label', d.title + '：' + d.modes[index][0] + '示意');
      drawStar(canvas, id, index);
    }
  }
  buttons = d.modes.map(([label], i) => {
    const el = make(label);
    el.dataset.stellarMode = String(i);
    el.addEventListener('click', () => setMode(i));
    $('.stellar-modes').appendChild(el);
    return el;
  });
  const band = $('[data-band]');
  band.setAttribute('x', plotX(380));
  band.setAttribute('width', plotX(750) - plotX(380));
  const dots = $('circle');
  $('[data-spectrum]').setAttribute('d', pathFor(d.temp));
  $('[data-spectrum]').setAttribute('stroke', d.color);
  $('[data-reference]').setAttribute('d', pathFor(ref.temp));
  $('[data-model-note]').textContent = '实线：约 ' + d.temp.toLocaleString('zh-CN') + ' K 的黑体示意；虚线：' + (id === 'imp-star' ? 'K 矮星模型' : '太阳温度参考') + '。各自归一化，非实测、不可比较总亮度。';
  function updateSample() {
    const w = Number(slider.value);
    const y = normalizedContinuum(w, d.temp);
    const label = w < 380 ? '紫外' : w > 750 ? '近红外' : '可见光';
    $('output').textContent = w + ' nm · ' + label;
    slider.setAttribute('aria-valuetext', w + ' 纳米，' + label);
    $('[data-marker]').setAttribute('d', 'M' + plotX(w) + ' 8V115');
    dots.setAttribute('cx', plotX(w));
    dots.setAttribute('cy', plotY(y));
    $('[data-sampling]').textContent = '相对自身峰值 ' + Math.round(100 * y) + '% · 理想峰值约 ' + Math.round(stellarPeakNm(d.temp)) + ' nm';
  }
  slider.addEventListener('input', updateSample);
  const a = make(d.source, 'a');
  a.href = d.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  $('[data-claim]').append(d.claim, '　', a);
  if (betelgeuse) {
    const nasa = make('NASA／Hubble 紫外观测', 'a');
    nasa.href = 'https://science.nasa.gov/asset/hubble/betelgeuse-magnesium-ii-spectrum-diagram/';
    nasa.target = '_blank'; nasa.rel = 'noopener noreferrer';
    $('[data-claim]').append('　', nasa);
  }
  $('[data-close]').addEventListener('click', () => panel.close());
  panel.addEventListener('keydown', e => e.stopPropagation());
  const observer = new MutationObserver(() => {
    if (document.body.classList.contains('session-active')) panel.close();
  });
  panel.addEventListener('close', () => { observer.disconnect(); panel.remove(); }, { once: true });
  setMode(0); updateSample();
  document.body.appendChild(panel);
  panel.showModal();
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}
