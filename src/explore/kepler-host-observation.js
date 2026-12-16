import { KEPLER_22_DISCOVERY, keplerHostSample, keplerIntensity } from './kepler-host-model.js';

const { ratio, impact } = KEPLER_22_DISCOVERY;
const diameter = 196, radius = diameter / 2, cx = 150, cy = 121;
const x = r => 38 + r * 240;
const y = intensity => 102 - intensity * 84;
const chordEdge = Math.sqrt(1 - impact ** 2);
const chordY = cy - impact * radius;
const profile = Array.from({ length: 101 }, (_, i) => {
  const r = 1 - (1 - i / 100) ** 3;
  return x(r).toFixed(2) + ',' + y(keplerIntensity(r)).toFixed(2);
}).join(' ');
const toColor = intensity => {
  const v = intensity ** (1 / 2.2); // display luminance, not a color-temperature model
  return 'rgb(' + [255, 228, 170].map(c => Math.round(c * v)).join(' ') + ')';
};
const fittedDisk = Array.from({ length: 65 }, (_, i) => {
  const r = i / 64;
  return '<stop offset="' + r + '" stop-color="' + toColor(keplerIntensity(r)) + '"/>';
}).join('');
const styles = '<style>\n' +
  '.kepler-host{font-size:14px;text-align:left}\n' +
  '.kepler-host header button{flex:none;white-space:nowrap}\n' +
  '.kepler-host .kepler-view{margin:9px 0 10px}\n' +
  '.kepler-host .kepler-host-plaque{display:block;color:#a8bfd1;text-align:center;letter-spacing:.05em;margin-top:2px}\n' +
  '.kepler-host .kepler-host-disk{width:min(100%,290px);margin:auto}\n' +
  '.kepler-host [data-host-mode]{color:#aec1d4;font-size:12px;letter-spacing:.02em}\n' +
  '.kepler-host output{color:#ffe1a1;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}\n' +
  '.kepler-host footer p+p{margin-top:4px}\n' +
  '.kepler-host footer a{color:#9ad5ff;text-underline-offset:3px;display:inline-block;margin-right:12px}\n' +
  '.kepler-host [data-host-note]{min-height:2.6em}\n' +
  '@media(max-width:594px){.kepler-host .kepler-host-disk{width:min(188px,22dvh)}.kepler-host [data-host-profile]{max-height:115px}}\n' +
  '</style>';

export function openKeplerHostObservation() {
  const existing = document.querySelector('dialog.kepler-host[open]');
  if (existing) return;
  const panel = document.createElement('dialog');
  panel.className = 'kepler-transit kepler-host';
  panel.setAttribute('aria-labelledby', 'kepler-host-title');
  panel.innerHTML = styles +
    '<header><div><small>KIC 10593626 / G5 型矮星</small><h2 id="kepler-host-title">Kepler-22 主星 · 从中心到边缘</h2></div><button type="button" data-host-close>关闭</button></header>' +
    '<div class="kepler-view">' +
    '<div><svg viewBox="0 0 300 242" class="kepler-host-disk" role="img" aria-label="星盘模型：蓝色虚线是行星中心的凌星路径，金圈为选中的径向采样位置">' +
    '<defs><radialGradient id="kepler-host-profile-disk" cx="50%" cy="50%" r="50%">' + fittedDisk + '</radialGradient></defs>' +
    '<circle cx="150" cy="121" r="' + radius + '" fill="url(#kepler-host-profile-disk)" stroke="#e2b45988" stroke-width="1"/>' +
    '<circle data-host-disc cx="150" cy="121" r="' + radius + '" fill="url(#kepler-host-profile-disk)"/>' +
    '<circle data-host-ring cx="150" cy="121" fill="none" stroke="#513518" stroke-width="3"/>' +
    '<circle data-host-ring-light cx="150" cy="121" fill="none" stroke="#fff0b9" stroke-width="1"/>' +
    '<line x1="' + (cx - radius * chordEdge) + '" y1="' + chordY + '" x2="' + (cx + radius * chordEdge) + '" y2="' + chordY + '" stroke="#173650" stroke-width="2.4" stroke-dasharray="4 3"/>' +
    '<line x1="' + (cx - radius * chordEdge) + '" y1="' + chordY + '" x2="' + (cx + radius * chordEdge) + '" y2="' + chordY + '" stroke="#8ed7fb" stroke-width="1" stroke-dasharray="4 3"/>' +
    '<circle data-host-planet cy="' + chordY + '" r="' + radius * ratio + '" fill="#142439" stroke="#d1edff" stroke-width=".85"/>' +
    '<circle cx="150" cy="121" r="2.3" fill="#fff5d8" stroke="#71501e" stroke-width=".8"/>' +
    '</svg><small class="kepler-host-plaque">星盘示意 / 蓝色虚线为行星路径</small></div>' +
    '<section aria-label="径向亮度对照">' +
    '<div class="kepler-values"><span data-host-mode></span><output for="kepler-host-radius" data-host-intensity></output></div>' +
    '<svg viewBox="0 0 300 131" data-host-profile role="img" aria-label="星盘局部亮度相对中心的百分比随半径变化。蓝色竖线为凌星路径最小投影距离。">' +
    '<path d="M38 18H278M38 60H278M38 102H278" fill="none" stroke="#8199b060" stroke-dasharray="3 5"/>' +
    '<path d="M' + x(impact) + ' 13V106" fill="none" stroke="#7fcfffaa" stroke-dasharray="3 4"/>' +
    '<polyline data-host-curve fill="none" stroke="#ffdb8c" stroke-width="2"/>' +
    '<path data-host-cursor fill="none" stroke="#f8e7bd" stroke-opacity=".46"/>' +
    '<circle data-host-dot r="4" fill="#ffdd99" stroke="#121a26"/>' +
    '<g fill="#bdcbdc" font-size="11"><text x="7" y="22">100%</text><text x="13" y="64">50%</text><text x="25" y="106">0</text>' +
    '<text x="38" y="124">中心</text><text x="158" y="124" text-anchor="middle">投影半径</text><text x="278" y="124" text-anchor="end">边缘</text></g></svg>' +
    '<input autofocus id="kepler-host-radius" type="range" min="0" max="1000" value="768" aria-label="采样位置，从星盘中心到边缘">' +
    '<div class="kepler-stops"><button type="button" data-host-radius="0">中心</button><button type="button" data-host-radius="768">凌中位置</button><button type="button" data-host-radius="1000">边缘</button></div>' +
    '<label><input type="checkbox" data-host-uniform> 对照：星盘亮度均匀</label>' +
    '<p data-host-note></p></section></div>' +
    '<footer><p><b>观测：</b>三次凌星测得整颗恒星的光约暗了 492 ± 10 ppm。光谱得到 5518 ± 44 K；结合星震拟合，半径为 0.979 ± 0.020 个太阳半径（2012 年发现论文）。</p>' +
    '<p><b>模型：</b>临边昏暗采用论文中的 Kepler 波段恒星大气模型；百分比相对星盘中心，星盘和路径均为示意，不是实拍或原始测光。</p>' +
    '<p><a href="https://doi.org/10.1088/0004-637X/745/2/120" target="_blank" rel="noopener noreferrer">发现论文 · Borucki 等 2012 ↗</a><a href="https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-22" target="_blank" rel="noopener noreferrer">NASA 系外行星档案 ↗</a></p></footer>';
  const get = s => panel.querySelector(s);
  const slider = get('#kepler-host-radius'), uniform = get('[data-host-uniform]');
  const cursor = get('[data-host-cursor]'), dot = get('[data-host-dot]');
  const rings = panel.querySelectorAll('[data-host-ring], [data-host-ring-light]');
  const marker = get('[data-host-planet]');
  function update() {
    const sample = keplerHostSample(Number(slider.value) / 1000, !uniform.checked);
    const { projectedRadius: r, intensity, chordX, canOccult } = sample;
    const percent = (100 * intensity).toFixed(1) + '%';
    const column = x(r), row = y(intensity);
    cursor.setAttribute('d', 'M' + column + ' 13V104');
    dot.setAttribute('cx', column);
    dot.setAttribute('cy', row);
    for (const ring of rings) ring.setAttribute('r', r * radius);
    marker.setAttribute('visibility', chordX === null ? 'hidden' : 'visible');
    if (chordX !== null) marker.setAttribute('cx', cx + chordX * radius);
    get('[data-host-intensity]').textContent = percent;
    slider.setAttribute('aria-valuetext', '投影半径 ' + (r * 100).toFixed(1) + '%，局部亮度 ' + percent);
    const radiusText = 'r/R★ = ' + r.toFixed(3) + '。';
    const geometry = chordX === null
      ? (canOccult ? '行星中心不经过这里，但行星边缘能遮到。' : '这一区域不在行星的遮掩路径上。')
      : r === impact ? '凌星中点：行星中心最靠近星盘中心。' : '蓝点示意行星中心经过该亮度的位置。';
    get('[data-host-note]').textContent = radiusText + geometry;
  }
  function model() {
    get('[data-host-mode]').textContent = uniform.checked ? '均匀星盘 · 对照' : '临边昏暗 · Kepler 波段';
    get('[data-host-disc]').setAttribute('fill', uniform.checked ? toColor(1) : 'url(#kepler-host-profile-disk)');
    get('[data-host-curve]').setAttribute('points', uniform.checked ? '38,18 278,18' : profile);
    update();
  }
  slider.addEventListener('input', update);
  uniform.addEventListener('change', model);
  for (const stop of panel.querySelectorAll('[data-host-radius]')) {
    stop.addEventListener('click', () => { slider.value = stop.dataset.hostRadius; update(); });
  }
  panel.addEventListener('keydown', event => event.stopPropagation());
  get('[data-host-close]').addEventListener('click', () => panel.close());
  const observer = new MutationObserver(() => {
    if (document.body.classList.contains('session-active')) panel.close();
  });
  panel.addEventListener('close', () => { observer.disconnect(); panel.remove(); }, { once: true });
  model();
  document.body.appendChild(panel);
  panel.showModal();
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}
