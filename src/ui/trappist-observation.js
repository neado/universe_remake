import {
  TRAPPIST_ANALYSIS, TRAPPIST_ARCHIVE, TRAPPIST_PLANETS, TRAPPIST_EXAMPLE_SPOT,
  modelTrappistTransit, trappistObservationFor,
} from '../data/trappist-observation.js';

const graphX = x => 37 + (x + 1.28) * 250 / 2.56;
const graphY = ppm => 21 + ppm * 80 / 10000;
const starX = 170, starY = 137, starR = 100;

export function createTrappistObservation(targetId, { beforeOpen } = {}) {
  const target = trappistObservationFor(targetId);
  if (!target) return null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'trappist-observe';
  button.dataset.trappistObserve = targetId;
  button.setAttribute('aria-haspopup', 'dialog');
  button.textContent = target.key === 'star' ? '主星观测 · 星斑影响' : '凌星测光 · ' + target.name;
  button.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  });
  button.addEventListener('click', () => { beforeOpen?.(); openObservation(targetId); });
  return button;
}

export function openObservation(targetId) {
  const target = trappistObservationFor(targetId);
  if (!target) return null;
  const old = document.querySelector('dialog.trappist-observer');
  if (old?.open) return old;
  old?.remove();
  const planet = target.experiment ? TRAPPIST_PLANETS[target.experiment] : target;
  const dialog = document.createElement('dialog');
  dialog.className = 'trappist-observer';
  dialog.dataset.trappistIdentity = target.key;
  dialog.setAttribute('aria-labelledby', 'trappist-observation-title');
  dialog.innerHTML = `
    <header>
      <div><small>TRAPPIST-1 ／ 凌星观测实验</small>
        <h2 id="trappist-observation-title"></h2></div>
      <button type="button" data-trappist-close>关闭</button>
    </header>
    <section class="trappist-view" aria-label="星盘与光变曲线">
      <svg data-stellar-disc viewBox="0 0 340 275" role="img" aria-label="红矮星与行星遮挡的几何示意">
        <defs>
          <radialGradient id="trappist-halo"><stop offset=".72" stop-color="#cf5132" stop-opacity=".5"/>
            <stop offset=".84" stop-color="#a83e30" stop-opacity=".15"/><stop offset="1" stop-color="#5e1928" stop-opacity="0"/></radialGradient>
          <radialGradient id="trappist-disc"><stop offset="0" stop-color="#f59755"/>
            <stop offset=".47" stop-color="#de6239"/><stop offset=".89" stop-color="#af382d"/>
            <stop offset="1" stop-color="#741b26"/></radialGradient>
        </defs>
        <rect width="340" height="275" rx="13" fill="#090d18"/>
        <circle cx="170" cy="137" r="129" fill="url(#trappist-halo)"/>
        <circle cx="170" cy="137" r="100" stroke="#f5845a" stroke-opacity=".67" fill="url(#trappist-disc)"/>
        <g fill="none" stroke="#ffbf83" stroke-opacity=".16">
          <path d="M92 101C130 65 196 53 233 94S247 164 224 190"/>
          <path d="M113 193C157 230 233 181 230 137S181 85 143 102"/>
        </g>
        <line data-trappist-chord x1="42" x2="298" stroke="#ffe4a0" stroke-opacity=".77" stroke-dasharray="4 5"/>
        <circle data-trappist-spot fill="#42182c" stroke="#ffc080" stroke-dasharray="3 3" stroke-width="1.2"/>
        <circle data-trappist-planet fill="#080c15" stroke="#b8e6ff" stroke-width="1.2"/>
        <text x="324" y="254" text-anchor="end" fill="#ddcfc8" font-size="13">几何示意，色彩不参与计算</text>
      </svg>
      <section class="trappist-curve">
        <p>星光下降 <output data-trappist-depth>0</output><span data-trappist-phase></span></p>
        <svg data-trappist-graph viewBox="0 0 306 124" role="img" aria-label="示意光变：横轴为凌星进程，纵轴为百万分之一，向下表示变暗">
          <path d="M37 21H287M37 61H287M37 101H287" stroke="#49627b" fill="none" stroke-dasharray="3 4"/>
          <g fill="#a6bacf" font-size="10"><text x="31" y="24" text-anchor="end">0</text>
            <text x="31" y="64" text-anchor="end">5 千</text>
            <text x="31" y="104" text-anchor="end">1 万</text>
            <text x="37" y="120">凌前</text><text x="287" y="120" text-anchor="end">凌后</text></g>
          <polyline data-trappist-quiet fill="none" stroke="#73c9f9" stroke-width="1.7"/>
          <polyline data-trappist-trace fill="none" stroke="#ffc17e" stroke-width="2.2"/>
          <line data-trappist-cursor y1="15" y2="105" stroke="#f5e4d7" stroke-opacity=".78"/>
          <circle data-trappist-dot r="3.6" fill="#ffe2ad"/>
        </svg>
        <div class="trappist-position">
          <input type="range" min="-128" max="128" value="-128" step="1" autofocus aria-label="凌星进程"/>
          <div class="trappist-jump"><button type="button" data-trappist-step="-98">入凌</button>
            <button type="button" data-trappist-step="0">凌中</button>
            <button type="button" data-trappist-step="23">星斑位置</button>
            <button type="button" data-trappist-step="98">出凌</button></div>
        </div>
        <div class="trappist-modes" aria-label="星盘对照">
          <button type="button" data-trappist-mode="quiet" aria-pressed="true">均匀星盘</button>
          <button type="button" data-trappist-mode="spot" aria-pressed="false">加入假想暗斑</button>
        </div>
      </section>
    </section>
    <footer>
      <p><b>观测拟合</b> <span data-trappist-observed></span></p>
      <p><b>科学约束</b> <span data-trappist-science></span></p>
      <p><b>模型界限</b> 简化凌星曲线与假想星斑，不是实测光变、凌星预报或大气检测。
        <span data-trappist-fiction></span></p>
      <p class="trappist-sources"><a href="${TRAPPIST_ANALYSIS}" target="_blank" rel="noopener">Agol 等，2021</a>
        <a href="${TRAPPIST_ARCHIVE}" target="_blank" rel="noopener">NASA 系外行星档案</a>
        <a data-trappist-source target="_blank" rel="noopener">科学约束来源</a></p>
    </footer>`;
  const get = s => dialog.querySelector(s);
  get('h2').textContent = target.name;
  get('[data-trappist-observed]').textContent = target.experiment
    ? '主星半径约 0.119 倍太阳半径 · 以 b 的凌星作对照'
    : `公转约 ${planet.periodDays.toFixed(3)} 天 · 半径约 ${planet.earthRadii.toFixed(3)} 倍地球半径`;
  get('[data-trappist-science]').textContent = target.science;
  get('[data-trappist-fiction]').textContent = target.illustrative;
  get('[data-trappist-source]').href = target.source;
  const slider = get('input'), spot = TRAPPIST_EXAMPLE_SPOT;
  let mode = false;
  const chordY = starY - starR * planet.impact;
  const occultor = get('[data-trappist-planet]'), dark = get('[data-trappist-spot]');
  const chord = get('[data-trappist-chord]');
  const graphCursor = get('[data-trappist-cursor]'), graphDot = get('[data-trappist-dot]');
  chord.setAttribute('y1', chordY);
  chord.setAttribute('y2', chordY);
  occultor.setAttribute('cy',chordY);
  occultor.setAttribute('r',starR * planet.ratio);
  dark.setAttribute('cx', starX + starR * spot.x);
  dark.setAttribute('cy', chordY);
  dark.setAttribute('r', starR * spot.radius);
  function curve(active) {
    const sample = [];
    for (let i=-128; i<=128; i+=2) {
      const x=i/100;
      sample.push(graphX(x).toFixed(2)+','+graphY(modelTrappistTransit(planet,x,active).ppm).toFixed(2));
    }
    return sample.join(' ');
  }
  function showPosition() {
    const sample = modelTrappistTransit(planet, Number(slider.value)/100, mode);
    const label = Math.round(sample.ppm);
    get('[data-trappist-depth]').textContent = (label ? '−' + label.toLocaleString('en-US') : '0') + ' ppm';
    get('[data-trappist-phase]').textContent = sample.phase;
    slider.setAttribute('aria-valuetext', sample.phase + '，模拟星光降低 ' + label + ' ppm');
    occultor.setAttribute('cx', starX + starR * sample.x);
    graphCursor.setAttribute('x1',graphX(sample.x)); graphCursor.setAttribute('x2',graphX(sample.x));
    graphDot.setAttribute('cx',graphX(sample.x)); graphDot.setAttribute('cy',graphY(sample.ppm));
  }
  function showMode() {
    dark.style.visibility = mode ? 'visible' : 'hidden';
    get('[data-trappist-trace]').setAttribute('points', mode ? curve(true) : '');
    for (const b of dialog.querySelectorAll('[data-trappist-mode]'))
      b.setAttribute('aria-pressed',String((b.dataset.trappistMode === 'spot') === mode));
    showPosition();
  }
  get('[data-trappist-quiet]').setAttribute('points', curve(false));
  slider.addEventListener('input',showPosition);
  for (const stop of dialog.querySelectorAll('[data-trappist-step]')) {
    stop.addEventListener('click', () => { slider.value=stop.dataset.trappistStep; showPosition(); });
  }
  for (const button of dialog.querySelectorAll('[data-trappist-mode]')) {
    button.addEventListener('click', () => { mode=button.dataset.trappistMode === 'spot'; showMode(); });
  }
  get('[data-trappist-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  showMode();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
