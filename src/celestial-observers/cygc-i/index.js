import { createObservationShell } from '../_shared/shell.js';
import { makeStereo, PRESETS } from './model.js';

const SOURCES = [
  ['NASA · 新视野号双站视差', 'https://www.nasa.gov/solar-system/nasas-new-horizons-conducts-the-first-interstellar-parallax-experiment/'],
  ['NASA/JPL · 火星月亮视大小', 'https://www.jpl.nasa.gov/images/pia17351-illustration-comparing-apparent-sizes-of-moons/'],
];
const name = 'cygc-i', center = 165, scale = 22;
const presets = { together: '同位标定', one: '仅 B 凌过', reverse: '仅 A 凌过', wide: '双站分离' };
const relation = { clear: '盘面分离', central: '盘内凌过', edge: '切过盘缘' };
const stars = Array.from({length: 86}, (_, i) => {
  const x = ((67 * i + 18) % 329) + .2 + (i % 5) / 11;
  const y = ((37 * i + 3 * i * i) % 143) + 2;
  const r = i % 13 === 0 ? 1.08 : .31 + .11 * (i % 5);
  return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${.38 + .11 * (i % 4)}"/>`;
}).join('');
const clouds = [1,2,3,4,5,6,7].map((_,i) => {
  const y=-.82+i*.255, s=i%2?1:-1;
  return `<path d="M -1.05 ${y} Q -.51 ${y+s*.2} -.11 ${y-.09} T 1.05 ${y+.18}" opacity="${.21+(i%3)*.08}"/>`;
}).join('');
const craters = Array.from({length:24},(_,i)=>{
  const a=i*2.3999632, r=.13+.82*Math.sqrt((i+.5)/24);
  return `<ellipse cx="${(Math.cos(a)*r).toFixed(3)}" cy="${(Math.sin(a)*r).toFixed(3)}" rx="${.03+(i%5)*.018}" ry="${.013+(i%5)*.014}"/>`;
}).join('');
function optic(side) {
  const id='swan-stereo-'+side;
  return `<figure data-stereo-station="${side}"><figcaption><strong>${side} 站</strong><span data-stereo-relation>${relation.clear}</span></figcaption>
    <svg viewBox="0 0 330 150" role="img" aria-label="${side} 站同向视野，Swan I 与 Cygnus c">
      <defs>
        <radialGradient id="${id}-ocean" cx=".32" cy=".31" r=".72"><stop stop-color="#8ed9d8"/><stop offset=".39" stop-color="#315f97"/><stop offset=".75" stop-color="#153053"/><stop offset="1" stop-color="#0a1426"/></radialGradient>
        <radialGradient id="${id}-ice" cx=".31" cy=".29" r=".71"><stop stop-color="#edf0ed"/><stop offset=".29" stop-color="#bacad9"/><stop offset=".73" stop-color="#788ca4"/><stop offset="1" stop-color="#3a485c"/></radialGradient>
        <linearGradient id="${id}-sky" x2="1" y2="1"><stop stop-color="#132442"/><stop offset=".54" stop-color="#080e21"/><stop offset="1" stop-color="#11172a"/></linearGradient>
        <clipPath id="${id}-planet-disc"><circle r="1"/></clipPath>
        <clipPath id="${id}-moon-disc"><circle r="1"/></clipPath>
      </defs>
      <rect width="330" height="150" rx="7" fill="url(#${id}-sky)"/>
      <g fill="#b2cde5">${stars}</g>
      <g stroke="#a1bdd9" opacity=".24" stroke-width=".6" fill="none">
        <path d="M33 22v102 M77 22v102 M121 22v102 M165 10v130 M209 22v102 M253 22v102 M297 22v102 M12 75h306" stroke-dasharray="2 3"/>
        <path d="M12 12h15m-15 0v15m306-15h-15m15 0v15M12 138h15m-15 0v-15m306 15h-15m15 0v-15"/>
      </g>
      <g data-stereo-object="parent">
        <circle r="1" fill="url(#${id}-ocean)" stroke="#6894be" stroke-width=".021"/>
        <g clip-path="url(#${id}-planet-disc)" fill="none" stroke="#c6ede6" stroke-width=".025">${clouds}</g>
        <path d="M-.82 -.54q.32 -.45 .79 -.43" fill="none" stroke="#a2e7df" stroke-width=".022" opacity=".68"/>
      </g>
      <g data-stereo-object="moon">
        <circle r="1" fill="url(#${id}-ice)" stroke="#d2dff3" stroke-width=".035"/>
        <g clip-path="url(#${id}-moon-disc)" fill="#61758c" stroke="#e0ecf8" stroke-width=".015" opacity=".68">${craters}</g>
      </g>
      <text x="157" y="139" font-size="9" fill="#b8cede">0°</text>
      <path d="M253 134h44m-44-3v6m44-6v6" fill="none" stroke="#bdd8e6" stroke-width="1"/>
      <text x="268" y="129" font-size="8" fill="#b8cede">2°</text>
    </svg>
    <div class="stereo-station-detail">Swan I <output data-stereo-bearing></output> <span>·</span> 母星 <output data-stereo-parent-bearing></output></div></figure>`;
}
function draw(group, body) {
  group.setAttribute('transform', `translate(${(center + body.bearing * scale).toFixed(3)} 75) scale(${(body.angularRadius * scale).toFixed(4)})`);
}
const deg = (n, precision = 2) => `${n.toFixed(precision).replace('-', '−')}°`;
function render({ dialog, eyebrow, heading, body }) {
  dialog.style.setProperty('--observation-width', '872px');
  dialog.style.setProperty('--observation-accent', '#a9e3f0');
  dialog.style.setProperty('--observation-bg', '#111a2c');
  eyebrow.textContent = '虚构卫星 / 双站视差观测';
  heading.textContent = 'Swan I：同一颗月亮，两边都能看见它凌过吗？';
  body.classList.add('swan-stereo');
  body.innerHTML = `
  <style>
    .swan-stereo{--a:#f1c683;--b:#a3edf4}
    .swan-stereo p{margin:.38em 0}
    .swan-stereo .stereo-cameras{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:8px}
    .swan-stereo figure{min-width:0;margin:0;padding:5px 7px;border:1px solid #405870;border-radius:9px;background:#091223}
    .swan-stereo figcaption,.swan-stereo label{display:flex;justify-content:space-between;align-items:center;gap:4px;font-variant-numeric:tabular-nums}
    .swan-stereo [data-stereo-station=A] figcaption{color:var(--a)}
    .swan-stereo [data-stereo-station=B] figcaption{color:var(--b)}
    .swan-stereo svg{display:block;width:100%;height:auto;margin-top:3px}
    .swan-stereo .stereo-station-detail{font-size:11px;text-align:center;color:#c1d0e1;line-height:1.15;padding:3px 0}
    .swan-stereo .stereo-readouts,.swan-stereo .stereo-inputs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:7px}
    .swan-stereo .stereo-readouts > div{padding:4px 9px;border:1px solid #405970;border-radius:7px;background:#16273d;font-size:12px}
    .swan-stereo .stereo-readouts output{font-size:1.29em;font-weight:730;color:#beecf4;margin-left:.34em}
    .swan-stereo .stereo-inputs label{min-width:0;font-size:12px}
    .swan-stereo .stereo-inputs input{display:block;width:100%;margin:2px 0}
    .swan-stereo .stereo-presets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:8px}
    .swan-stereo .stereo-presets button{padding:2px;min-width:0}
    .swan-stereo footer{border-top:1px solid #324761;margin-top:9px;padding-top:3px;font-size:11.5px;color:#cedbeb}
    .swan-stereo footer a{display:inline-block;margin-right:11px}
    @media(max-width:480px){.swan-stereo figure{padding:4px 3px}.swan-stereo figcaption{font-size:11px}.swan-stereo .stereo-station-detail{font-size:10px}.swan-stereo .stereo-readouts > div{padding:4px 5px}.swan-stereo footer{font-size:11px}}
  </style>
  <p>两台相机朝同一方向，用同一片背景星空对齐。拉开两站，看近处的 Swan I 比远处的蓝色母星移得更多。</p>
  <div class="stereo-cameras">${optic('A')}${optic('B')}</div>
  <div class="stereo-readouts">
    <div>Swan I 双站视差 <output data-stereo-moon-shift></output></div>
    <div>母星双站视差 <output data-stereo-parent-shift></output></div>
  </div>
  <div class="stereo-inputs">
    <div><label for="swan-baseline">站间基线 <output id="swan-baseline-val" for="swan-baseline"></output></label><input autofocus type="range" id="swan-baseline" min="0" max="4800" step="100" value="2800"></div>
    <div><label for="swan-bearing">月亮中点方位 <output id="swan-bearing-val" for="swan-bearing"></output></label><input type="range" id="swan-bearing" min="-2.4" max="2.4" step=".1" value="1.1"></div>
  </div>
  <div class="stereo-presets" role="group" aria-label="双机校准预设">${Object.entries(presets).map(([key,label])=>`<button type="button" data-stereo-preset="${key}" aria-pressed="false">${label}</button>`).join('')}</div>
  <footer>
    <p><b>真实观测：</b>新视野号与地面望远镜从不同位置看见近邻恒星相对背景星移位。好奇号同框拍到火卫一和火卫二，显示它们在火星天空的视大小不同。</p>
    <p><b>本地模型：</b>Swan I 和 Cygnus c 均为虚构。设轴向距离 3.8 万 / 25.5 万 km，半径 650 / 8100 km；同刻、平行光轴、圆形角投影。盘面重叠是视线遮挡，不计算阴影或亮度。</p>
    <p>${SOURCES.map(([label, url])=>`<a target="_blank" rel="noopener noreferrer" href="${url}">${label}</a>`).join('')}</p>
  </footer>`;
  const q = name => body.querySelector(name);
  const first = q('#swan-baseline'), second = q('#swan-bearing');
  const buttons = [...body.querySelectorAll('[data-stereo-preset]')];
  const stations = Object.fromEntries(['A','B'].map(key=>{
    const g=q(`[data-stereo-station=${key}]`);
    return [key,{moon:g.querySelector('[data-stereo-object=moon]'),parent:g.querySelector('[data-stereo-object=parent]'),
      moonBearing:g.querySelector('[data-stereo-bearing]'),parentBearing:g.querySelector('[data-stereo-parent-bearing]'),
      relation:g.querySelector('[data-stereo-relation]')}];
  }));
  function update() {
    const state = makeStereo(first.valueAsNumber, second.valueAsNumber);
    q('#swan-baseline-val').textContent = state.baseline.toLocaleString('zh-CN')+' km';
    q('#swan-bearing-val').textContent = deg(state.alignment,1);
    q('[data-stereo-moon-shift]').textContent = deg(state.moonParallax);
    q('[data-stereo-parent-shift]').textContent = deg(state.parentParallax);
    first.setAttribute('aria-valuetext', q('#swan-baseline-val').textContent);
    second.setAttribute('aria-valuetext', q('#swan-bearing-val').textContent);
    for (const [key, s] of Object.entries(stations)) {
      const v=state[key]; draw(s.moon,v.moon); draw(s.parent,v.parent);
      s.moonBearing.textContent=deg(v.moon.bearing);
      s.parentBearing.textContent=deg(v.parent.bearing);
      s.relation.textContent=relation[v.relation];
      s.relation.dataset.state=v.relation;
    }
    for (const b of buttons) {
      const [distance, aim] = PRESETS[b.dataset.stereoPreset];
      b.setAttribute('aria-pressed',String(distance===state.baseline && aim===state.alignment));
    }
  }
  for (const input of [first, second]) input.addEventListener('input',update);
  for (const b of buttons) b.addEventListener('click',()=>{
    const values = PRESETS[b.dataset.stereoPreset];
    first.value=values[0]; second.value=values[1]; update();
  });
  update();
}

const matches = (system, body) => system === 'cygnus-binary' && body === name;
const syncShell = createObservationShell({ id: name, label: 'Swan I · 双站视差', matches, render });
export function syncSwanIObservation(app, system, body, resetInput) {
  if (app && matches(system, body)) {
    const doc = app.ownerDocument;
    if (!doc.getElementById('swan-stereo-launch-style')) {
      const style = doc.createElement('style');
      style.id = 'swan-stereo-launch-style';
      style.textContent = `
        .atlas-observation-launch[data-atlas-observation="cygc-i"]{top:129px;bottom:auto;left:max(72px,env(safe-area-inset-left))}
        @media(max-width:820px){.atlas-observation-launch[data-atlas-observation="cygc-i"]{top:195px;left:max(9px,env(safe-area-inset-left))}}
        @media(max-height:520px){.atlas-observation-launch[data-atlas-observation="cygc-i"]{top:109px;left:max(9px,env(safe-area-inset-left))}}
      `;
      doc.head.append(style);
    }
  }
  syncShell(app, system, body, resetInput);
}
