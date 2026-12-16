// Scoped to the component's shadow tree. No fonts or other assets are fetched.
export const panelStyle = `
:host { display:block; inline-size:100%; block-size:100%; color-scheme:dark; }
* { box-sizing:border-box }
.shell {
  --rule:#263540; --snow:#edf4f3; --ice:#9ae0e3; --fog:#9cadaf;
  --mono:"DejaVu Sans Mono",monospace;
  height:100%; min-height:340px; display:grid; overflow:auto;
  grid-template:60px minmax(490px,1fr) 78px / minmax(0,1fr) clamp(280px,26vw,370px);
  background:#091218; color:var(--snow); font:14px/1.6 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;
}
button { cursor:pointer; color:inherit; background:transparent; border:1px solid #364b55;
  font:inherit; border-radius:4px; min-height:40px; padding:0 13px; }
button:hover { background:#192e36; border-color:var(--ice) }
button:focus-visible, input:focus-visible, canvas:focus-visible { outline:2px solid #bcebe1; outline-offset:-3px }
button[aria-pressed=true] { background:var(--ice); color:#07141a; border-color:var(--ice) }
header,footer { display:flex; align-items:center; grid-column:1/-1; padding:0 26px; gap:18px; }
header { border-bottom:1px solid var(--rule) }
footer { border-top:1px solid var(--rule); justify-content:space-between; }
.spacer { flex:1 }
.brand,.micro,.small,.readout,output,.steps button { font-family:var(--mono); font-variant-numeric:tabular-nums }
.brand { font-size:14px; font-weight:700; letter-spacing:.18em; display:flex; gap:14px; align-items:center }
.brand svg { color:var(--ice); height:26px; width:26px }
.path { color:#acbbc0; font-size:13px; border-inline-start:1px solid #3d515b; padding-left:18px }
#exit { border:none; font-size:13px; color:#d8e8e9; min-width:44px }
#exit span { color:var(--ice); font-size:17px; vertical-align:middle; margin-inline-end:6px }
.viewport { position:relative; min-width:0; min-height:0; overflow:hidden; background:#060d15; isolation:isolate }
canvas { display:block; width:100%; height:100%; touch-action:none; cursor:grab; position:absolute; inset:0 }
canvas:active { cursor:grabbing }
.viewport::after { position:absolute; inset:0; content:""; pointer-events:none;
  background:linear-gradient(#0005,transparent 13%,transparent 82%,#02080ee6) }
.tag,.corner,.readout,.reticle { pointer-events:none; position:absolute; z-index:1; text-shadow:0 1px 4px #000 }
.tag,.corner { top:21px; font-size:12px }
.tag { left:24px; display:flex; align-items:center; gap:9px }
.tag::before { content:""; width:6px; height:6px; background:var(--ice); border-radius:50% }
.corner { right:24px; font:12px/1.8 var(--mono); color:#d8e8ef }
.readout { left:24px; right:24px; bottom:22px; display:flex; justify-content:space-between; gap:10px;
  color:#c8d7dd; font-size:12px; line-height:1.4 }
.readout b { color:white; font-weight:normal; white-space:pre; letter-spacing:.07em }
.reticle { top:50%; left:50%; width:30px; height:30px; transform:translate(-50%,-50%); opacity:.58 }
aside { display:flex; flex-direction:column; justify-content:space-between; gap:16px;
  border-left:1px solid var(--rule); padding:clamp(18px,2.5vw,44px); background:#0b151c }
.micro { color:#9bb5be; font-size:11px; letter-spacing:.13em; line-height:1.5 }
h1,h2,p { margin:0 }
h1 { font-family:system-ui,sans-serif; font-weight:420; font-size:clamp(36px,3.3vw,52px); line-height:1.25;
  letter-spacing:-.048em; margin:.14em 0 .2em }
.type { font-size:13px; color:var(--fog) }
h2 { font-size:23px; font-weight:500; line-height:1.35; margin:.35em 0 .55em }
.copy { color:#becbd0; font-size:14px; line-height:1.8; min-height:5.4em }
#counter { color:var(--ice); margin-right:10px }
.phase { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:2px 0 12px }
.phase b { font-size:14px; font-weight:500 }
.phase small { font-size:12px; display:block; color:var(--fog) }
output { font-size:20px; color:var(--ice); line-height:1.25 }
#dial { width:43px; height:43px; flex:none; transform:rotate(-18deg) }
#angle { margin:0 0 12px; width:100%; height:20px; accent-color:var(--ice); cursor:ew-resize }
.controls { display:flex; gap:9px; }
.controls button { flex:1; font-size:13px; padding:0 5px }
.caption { border-top:1px solid var(--rule); padding-top:14px; font-size:12px; color:#9db0ba; line-height:1.75 }
.caption strong { color:#dce8e8; font-weight:500 }
.steps,.group { display:flex; gap:7px; align-items:center }
.steps button { border:0; width:42px; padding:0; font-size:13px; color:#bbced4; }
.steps button[aria-pressed=true] { color:#07141a }
.group button { font-size:14px; min-width:68px }
.help { color:var(--fog); font-size:12px }
@media(max-width:870px) { .help,.path { display:none } .shell{grid-template-columns:minmax(0,1fr) 275px} }
@media(max-width:700px) {
  .shell { grid-template:48px minmax(235px,46vh) auto auto / minmax(0,1fr) }
  header,footer { padding:0 14px; gap:8px }
  .brand { font-size:12px }
  .brand svg { width:20px; height:20px }
  .tag,.corner { top:12px }
  .tag,.readout { left:14px }
  .corner,.readout { right:14px }
  .readout { bottom:11px; font-size:11px }
  .readout b { letter-spacing:0 }
  footer { grid-row:3; flex-wrap:wrap; justify-content:center; padding-block:7px; gap:8px; }
  .steps { width:100%; justify-content:space-between; gap:2px }
  .steps button { width:auto; flex:1; min-height:40px }
  .group { display:none }
  aside { grid-row:4; border:0; border-top:1px solid var(--rule); padding:18px; gap:18px }
  .identity { display:flex; align-items:center; flex-wrap:wrap; gap:10px }
  h1 { font-size:25px; margin:0 }
  .identity .micro { display:none }
  h2 { font-size:20px }
  .copy { min-height:0 }
}
@media(max-height:560px) and (min-width:701px) {
  .shell { grid-template-rows:48px minmax(250px,1fr) 54px }
  aside { overflow:auto; padding:14px 18px; gap:12px }
  h1 { font-size:25px }
  .copy { min-height:0 }
  .identity .micro { display:none }
}
`;

export const panel = `
<section class="shell" role="region" aria-label="Frostbite 冰月观测">
  <header>
    <div class="brand"><svg aria-hidden="true" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6">
      <circle cx="15" cy="15" r="9"/><ellipse cx="15" cy="15" rx="15" ry="4" transform="rotate(-39 15 15)"/>
    </svg>ATLAS DRIFT</div>
    <span class="path">天狼星系　/　Sirius IV　/　Frostbite</span><i class="spacer"></i>
    <button id="exit"><span aria-hidden="true">×</span>退出观测</button>
  </header>
  <div class="viewport">
    <canvas tabindex="0" aria-label="冰月图像，拖动或按方向键转动，按 Escape 退出"></canvas>
    <div class="tag" id="mode"></div>
    <div class="corner">SIR4-I</div>
    <svg class="reticle" aria-hidden="true" viewBox="0 0 30 30" stroke="#fff" fill="none">
      <path d="M0 15h8m14 0h8M15 0v8m0 14v8"/><circle cx="15" cy="15" r="2"/>
    </svg>
    <div class="readout"><b id="position"></b><span id="field"></span></div>
  </div>
  <aside>
    <div class="identity">
      <div class="micro">SIRIUS IV　/　MOON 01</div>
      <h1>Frostbite</h1>
      <div class="type">天狼星 IV 的虚构冰月</div>
    </div>
    <article aria-live="polite">
      <div class="micro"><span id="counter"></span><span id="label"></span></div>
      <h2></h2><p class="copy"></p>
    </article>
    <div>
      <div class="phase">
        <svg id="dial" viewBox="-22 -22 44 44" aria-hidden="true">
          <circle fill="#1f323f" stroke="#58717a" r="20"/><path id="lit" fill="#b0e5e3"/>
        </svg>
        <label for="angle"><b>相位角</b><small id="percent"></small></label>
        <i class="spacer"></i><output for="angle" id="value"></output>
      </div>
      <input id="angle" type="range" min="0" max="180" step="1" value="42">
      <div class="controls">
        <button type="button" id="flip">翻转光向</button>
        <button type="button" id="map" aria-pressed="false">裂隙增强</button>
      </div>
    </div>
    <p class="caption"><strong>观测</strong>　天狼星 A 与白矮星 B 组成双星。<br>
      <strong>推演</strong>　亮面比例按球体几何计算。<br>
      <strong>虚构</strong>　母星、冰月及其地貌均为设定。</p>
  </aside>
  <footer>
    <nav class="steps" aria-label="选择观测机位"></nav>
    <div class="help">拖动或按方向键转动冰月</div>
    <div class="group"><button id="prev">上一景</button><button id="next">下一景</button></div>
  </footer>
</section>
`;
