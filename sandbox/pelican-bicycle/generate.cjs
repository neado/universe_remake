// Generates pelican-bicycle.svg — a pure SVG/SMIL animation (no runtime JS).
// Legs use 2-bone IK precomputed per keyframe so the feet stay on the pedals.
const fs = require('fs');
const path = require('path');

const N = 48;            // keyframes per crank revolution
const DUR = 1.2;         // seconds per revolution
const BB = { x: 270, y: 285 }, CR = 22;   // bottom bracket + crank length
const HIP = { x: 252, y: 182 }, L1 = 66, L2 = 64;
const RW = { x: 165, y: 282 }, FW = { x: 395, y: 282 }, R = 58;
const f = n => n.toFixed(1);

function ik(P) {
  const dx = P.x - HIP.x, dy = P.y - HIP.y;
  const d = Math.min(Math.hypot(dx, dy), L1 + L2 - 0.01);
  const a = Math.atan2(dy, dx);
  const al = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
  const k1 = { x: HIP.x + L1 * Math.cos(a - al), y: HIP.y + L1 * Math.sin(a - al) };
  const k2 = { x: HIP.x + L1 * Math.cos(a + al), y: HIP.y + L1 * Math.sin(a + al) };
  return k1.x > k2.x ? k1 : k2; // knee points forward
}

function legFrames(phase) {
  const thigh = [], shin = [], foot = [];
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * Math.PI * 2 + phase;
    const P = { x: BB.x + CR * Math.cos(th), y: BB.y + CR * Math.sin(th) };
    const A = { x: P.x, y: P.y - 4 };
    const K = ik(A);
    thigh.push(`M${f(HIP.x)} ${f(HIP.y)} L${f(K.x)} ${f(K.y)}`);
    shin.push(`M${f(K.x)} ${f(K.y)} L${f(A.x)} ${f(A.y)}`);
    foot.push(`M${f(A.x - 5)} ${f(A.y)} L${f(A.x + 16)} ${f(A.y + 3)} L${f(A.x + 12)} ${f(A.y + 7)} L${f(A.x - 6)} ${f(A.y + 6)} Z`);
  }
  return { thigh: thigh.join(';'), shin: shin.join(';'), foot: foot.join(';') };
}

function leg(phase, near) {
  const fr = legFrames(phase);
  const anim = v => `<animate attributeName="d" dur="${DUR}s" repeatCount="indefinite" values="${v}"/>`;
  const first = s => s.split(';')[0];
  const thighC = near ? '#f4f1ea' : '#c9c4ba';
  const shinC = near ? '#e58a2e' : '#b8692a';
  return `
  <g class="leg-${near ? 'near' : 'far'}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${first(fr.thigh)}" stroke="${thighC}" stroke-width="15" fill="none">${anim(fr.thigh)}</path>
    <path d="${first(fr.shin)}" stroke="${shinC}" stroke-width="6" fill="none">${anim(fr.shin)}</path>
    <path d="${first(fr.foot)}" fill="${shinC}">${anim(fr.foot)}</path>
  </g>`;
}

function wheel(c) {
  let spokes = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spokes += `<line x1="${c.x}" y1="${c.y}" x2="${f(c.x + (R - 4) * Math.cos(a))}" y2="${f(c.y + (R - 4) * Math.sin(a))}"/>`;
  }
  return `
  <g>
    <circle cx="${c.x}" cy="${c.y}" r="${R}" fill="none" stroke="#2b2d42" stroke-width="7"/>
    <circle cx="${c.x}" cy="${c.y}" r="${R - 5}" fill="none" stroke="#8d99ae" stroke-width="2"/>
    <g stroke="#adb5bd" stroke-width="1.4">
      ${spokes}
      <circle cx="${c.x}" cy="${c.y - R + 3}" r="3" fill="#ef476f" stroke="none"/>
      <animateTransform attributeName="transform" type="rotate" from="0 ${c.x} ${c.y}" to="360 ${c.x} ${c.y}" dur="${DUR}s" repeatCount="indefinite"/>
    </g>
    <circle cx="${c.x}" cy="${c.y}" r="5" fill="#495057"/>
  </g>`;
}

function crankArm(phaseDeg, color) {
  return `
  <g>
    <line x1="${BB.x}" y1="${BB.y}" x2="${BB.x + CR}" y2="${BB.y}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
    <rect x="${BB.x + CR - 7}" y="${BB.y - 2.5}" width="14" height="5" rx="2" fill="${color}"/>
    <animateTransform attributeName="transform" type="rotate" from="${phaseDeg} ${BB.x} ${BB.y}" to="${phaseDeg + 360} ${BB.x} ${BB.y}" dur="${DUR}s" repeatCount="indefinite"/>
  </g>`;
}

// Bike frame key points
const S = { x: 240, y: 196 }, H = { x: 358, y: 192 }, Hb = { x: 366, y: 214 };
const groundSpeed = (2 * Math.PI * R) / DUR;   // px/s, matches wheel rotation
const dashPeriod = 120;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400" role="img" aria-label="骑自行车的鹈鹕">
  <title>Pelican riding a bicycle</title>
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ecae6"/><stop offset="1" stop-color="#e0f4ff"/>
    </linearGradient>
    <linearGradient id="beak" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#f6b440"/><stop offset="1" stop-color="#e8762b"/>
    </linearGradient>
    <g id="cloud" fill="#fff" opacity="0.9">
      <ellipse cx="0" cy="0" rx="34" ry="14"/><ellipse cx="-18" cy="-8" rx="18" ry="14"/><ellipse cx="12" cy="-12" rx="20" ry="16"/>
    </g>
  </defs>

  <rect width="600" height="400" fill="url(#sky)"/>
  <circle cx="520" cy="70" r="30" fill="#ffd166" opacity="0.9"/>

  <!-- clouds (slow parallax) -->
  <g>
    <use href="#cloud" x="120" y="70"/><use href="#cloud" x="380" y="45"/><use href="#cloud" x="640" y="85"/>
    <use href="#cloud" x="720" y="70"/><use href="#cloud" x="980" y="45"/><use href="#cloud" x="1240" y="85"/>
    <animateTransform attributeName="transform" type="translate" from="0 0" to="-600 0" dur="40s" repeatCount="indefinite"/>
  </g>

  <!-- hills (medium parallax) -->
  <g fill="#95d5b2">
    <path d="M0 300 Q75 240 150 300 T300 300 T450 300 T600 300 T750 300 T900 300 T1050 300 T1200 300 V400 H0 Z"/>
    <animateTransform attributeName="transform" type="translate" from="0 0" to="-300 0" dur="8s" repeatCount="indefinite"/>
  </g>

  <!-- road -->
  <rect y="340" width="600" height="60" fill="#6c757d"/>
  <rect y="338" width="600" height="4" fill="#495057"/>
  <line x1="-${dashPeriod}" y1="370" x2="720" y2="370" stroke="#f8f9fa" stroke-width="4" stroke-dasharray="50 ${dashPeriod - 50}">
    <animateTransform attributeName="transform" type="translate" from="0 0" to="-${dashPeriod} 0" dur="${f(dashPeriod / groundSpeed)}s" repeatCount="indefinite"/>
  </line>

  <!-- speed lines -->
  <g stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.8">
    <line x1="70" y1="150" x2="130" y2="150"><animate attributeName="opacity" values="0;1;0" dur="0.6s" repeatCount="indefinite"/></line>
    <line x1="50" y1="190" x2="120" y2="190"><animate attributeName="opacity" values="0;1;0" dur="0.6s" begin="0.2s" repeatCount="indefinite"/></line>
    <line x1="80" y1="230" x2="125" y2="230"><animate attributeName="opacity" values="0;1;0" dur="0.6s" begin="0.4s" repeatCount="indefinite"/></line>
  </g>

  <!-- shadow -->
  <ellipse cx="280" cy="342" rx="170" ry="7" fill="#000" opacity="0.18"/>

  <!-- far leg + far crank (behind bike) -->
  ${leg(Math.PI, false)}
  ${crankArm(180, '#6c757d')}

  ${wheel(RW)}
  ${wheel(FW)}

  <!-- frame -->
  <g stroke="#118ab2" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M${RW.x} ${RW.y} L${BB.x} ${BB.y} L${S.x} ${S.y} Z"/>
    <path d="M${S.x} ${S.y} L${H.x} ${H.y} L${Hb.x} ${Hb.y} L${BB.x} ${BB.y}"/>
    <path d="M${Hb.x} ${Hb.y} L${FW.x} ${FW.y}" stroke="#0b6e8f"/>
  </g>
  <!-- seat post + saddle -->
  <line x1="${S.x}" y1="${S.y}" x2="244" y2="186" stroke="#495057" stroke-width="5"/>
  <path d="M228 184 Q246 178 262 184 Q246 190 228 184 Z" fill="#212529"/>
  <!-- handlebar -->
  <path d="M${H.x} ${H.y} L352 170 L374 166" stroke="#343a40" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <!-- chainring -->
  <circle cx="${BB.x}" cy="${BB.y}" r="13" fill="none" stroke="#495057" stroke-width="4" stroke-dasharray="3 2"/>
  <path d="M${BB.x} ${BB.y - 13} L${RW.x} ${RW.y - 6} M${BB.x} ${BB.y + 13} L${RW.x} ${RW.y + 6}" stroke="#6c757d" stroke-width="1.5"/>

  <!-- pelican body -->
  <g>
    <path d="M214 150 L176 138 L184 152 L172 160 L212 166 Z" fill="#dee2e6"/>
    <ellipse cx="262" cy="152" rx="58" ry="38" transform="rotate(-14 262 152)" fill="#f8f9fa" stroke="#ced4da" stroke-width="2"/>
    <!-- wing, reaching to the handlebar -->
    <path d="M222 140 C250 112 306 118 334 146 C304 166 256 172 222 152 Z" fill="#e9ecef" stroke="#adb5bd" stroke-width="2"/>
    <path d="M236 150 C262 156 292 156 318 148" stroke="#212529" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>
    <path d="M322 146 Q344 152 360 168" stroke="#e9ecef" stroke-width="10" stroke-linecap="round" fill="none"/>
    <path d="M354 162 L368 166 L358 172 Z" fill="#212529"/>
  </g>

  <!-- neck + head (bobbing) -->
  <g>
    <path d="M292 132 C326 120 296 84 326 72" stroke="#f8f9fa" stroke-width="20" stroke-linecap="round" fill="none"/>
    <path d="M292 132 C326 120 296 84 326 72" stroke="#ced4da" stroke-width="2" fill="none" opacity="0.6" transform="translate(6 2)"/>
    <circle cx="330" cy="68" r="17" fill="#f8f9fa" stroke="#ced4da" stroke-width="2"/>
    <path d="M318 54 Q312 44 304 46 Q314 50 316 58 Z" fill="#ffe8a3"/>
    <!-- pouch (wobbles) -->
    <path d="M344 76 L436 94 Q400 128 352 98 Z" fill="#f9c784" stroke="#e8762b" stroke-width="1.5">
      <animate attributeName="d" dur="${DUR / 2}s" repeatCount="indefinite"
        values="M344 76 L436 94 Q400 128 352 98 Z;M344 76 L436 94 Q398 136 350 100 Z;M344 76 L436 94 Q400 128 352 98 Z"/>
    </path>
    <path d="M340 62 L442 88 L440 95 L344 76 Z" fill="url(#beak)"/>
    <circle cx="442" cy="91" r="3" fill="#e8762b"/>
    <circle cx="335" cy="64" r="4.5" fill="#fff"/>
    <circle cx="336" cy="64" r="2.6" fill="#212529"/>
    <circle cx="337" cy="63" r="0.9" fill="#fff"/>
    <animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="${DUR / 2}s" repeatCount="indefinite"/>
  </g>

  <!-- near leg + near crank (in front) -->
  ${crankArm(0, '#343a40')}
  ${leg(0, true)}
</svg>
`;

const out = path.join(__dirname, 'pelican-bicycle.svg');
fs.writeFileSync(out, svg);
console.log('wrote', out, svg.length, 'bytes');
