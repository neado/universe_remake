// Styles live inside a target-owned shadow tree so the host HUD and CSS
// never need to be suppressed or patched.
export const layout = `
:host { --gold:#ffd093; --hair:#ffffff38; --plate:#0a101ace; color:#f8f6ef;
  font:14px/1.45 system-ui,"Noto Sans CJK SC",sans-serif; letter-spacing:.025em; color-scheme:dark }
* {box-sizing:border-box}
button {display:inline-flex; align-items:center; justify-content:center; gap:.5em; color:inherit;
  font:inherit; border:1px solid var(--hair); border-radius:6px; padding:.55em 1em; min-height:42px;
  background:var(--plate); cursor:pointer; touch-action:manipulation; white-space:nowrap}
button:hover {background:#263544}
button[aria-pressed=true] {background:#f9dcb2; color:#1d1e23; font-weight:650}
:focus-visible {outline:2px solid var(--gold); outline-offset:2px}
.open {position:fixed; z-index:29; right:18px; bottom:max(136px,env(safe-area-inset-bottom)); color:var(--gold)}
dialog {--pad:clamp(16px,3.1vw,60px);width:100vw;height:100dvh;max-width:none;max-height:none;
  margin:0;padding:0;border:0; overflow:hidden;background:#050810;color:inherit}
dialog::backdrop {background:#050810}
[hidden] {display:none!important}
canvas {position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair;display:block}
canvas:focus-visible {outline-offset:-3px}
.veil {position:absolute;inset:0;pointer-events:none;background:linear-gradient(#04091199,transparent 23%,transparent 64%,#02060bb8 90%,#050912ec)}
header,footer,.aside,.cross,.notes,.back,.warning {position:absolute;z-index:1}
header,footer {left:var(--pad);right:var(--pad);pointer-events:none}
header {top:max(3.9vh,env(safe-area-inset-top));display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
nav,.line,.strip,.brand,.controls,.modes {display:flex;align-items:center; gap:8px}
nav,.strip,.controls,.modes,button,input {pointer-events:auto}
kbd,.micro,.num,output {font:12px/1.45 ui-monospace,"DejaVu Sans Mono",monospace;font-variant-numeric:tabular-nums}
.micro {letter-spacing:.14em;color:var(--gold)}
.brand {gap:12px}
.brand svg {width:31px;color:var(--gold)}
h1 {font-size:clamp(16px,1.28vw,24px);letter-spacing:.16em;margin:0 0 3px;font-weight:500}
.sub,.hint,.aside small {color:#d2dce5;font-size:13px}
footer {bottom:max(3.5vh,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between}
.station {text-shadow:0 2px 9px #000}
h2 {font:500 clamp(26px,2.4vw,46px)/1.3 "Noto Serif CJK SC",serif;letter-spacing:.085em;margin:4px 0 8px}
p {margin:0}
.rail {display:flex;gap:4px;height:20px;align-items:center}
.rail span {background:#ffffff4c;width:18px;height:2px}
.rail span[aria-current=true] {background:var(--gold);height:3px}
.num {font-size:15px;color:var(--gold)}
.controls {gap:14px}
.steps {display:flex;gap:4px}
.steps button {font-size:19px;padding:0;width:44px}
.modes {background:var(--plate);border:1px solid var(--hair);padding:3px;border-radius:8px;gap:1px}
.modes button {background:transparent;border:0}
.modes button:hover:not([aria-pressed=true]) {background:#67788846}
.modes button[aria-pressed=true]{background:#fee2bb}
.aside {bottom:calc(max(3.5vh,env(safe-area-inset-bottom)) + 72px);right:var(--pad);width:284px;
  background:#0b101be8;border:1px solid var(--hair);border-radius:10px;padding:15px 17px}
.aside .line {justify-content:space-between}
.aside strong {font:500 23px/1.3 "DejaVu Sans Mono","Noto Sans CJK SC",monospace;color:#fff}
.aside output {font-size:14px;color:var(--gold)}
.aside svg {width:100%;display:block;margin-top:6px}
.aside input {accent-color:#fdad70;width:100%;height:24px;margin:6px 0}
.aside p {margin-top:6px}
.cross {pointer-events:none;transform:translate(-50%,-50%);width:23px;height:23px;border-radius:50%;border:1px solid white;box-shadow:0 0 0 1px #030c14b5, inset 0 0 0 1px #030c14b5}
.cross:after {content:"";position:absolute;left:9px;top:9px;width:3px;height:3px;background:white;border-radius:50%;box-shadow:0 0 2px #000}
.notes,.warning {top:50%;left:50%;transform:translate(-50%,-50%);padding:22px;
  width:min(480px,93vw);max-height:80vh;overflow:auto;border:1px solid var(--hair);background:#0c121bf7;border-radius:12px;box-shadow:0 12px 80px #0009}
.notes p {line-height:1.7;margin:.8em 0 1em}
.notes strong {color:var(--gold)}
.back {right:var(--pad);bottom:3vh;opacity:.55}
dialog.clean :is(header,footer,.veil,.aside,.cross,.notes) {display:none}
@media(max-width:890px){
  .controls {width:100%;justify-content:space-between;gap:7px}
  .aside {bottom:calc(33px + 20vh)}
  .aside small,.hint {font-size:12px}
}
@media(max-width:620px){
  :host {font-size:12px}
  header {top:max(16px,env(safe-area-inset-top));flex-wrap:wrap}
  header nav {gap:4px}
  button {padding:6px 9px}
  .micro {font-size:10px;letter-spacing:.1em}
  h1 {letter-spacing:.06em}
  .brand {gap:6px}
  .brand svg {width:22px}
  .brand .micro {letter-spacing:0}
  .brand .micro b,kbd,.hint {display:none}
  .steps button {width:40px}
  .modes button {padding:6px 8px}
  .aside {bottom:auto; top:max(85px,13vh);width:min(240px,68%);padding:9px 12px}
  .aside strong {font-size:18px}
  .aside svg {height:54px}
  .line {gap:6px}
  footer {gap:9px;bottom:max(16px,env(safe-area-inset-bottom))}
  .sub {font-size:12px}
  .open {right:10px;bottom:170px}
}
@media(max-width:375px){.modes button {padding:3px 5px}.steps button {width:36px}}
@media(max-height:540px){
  header {top:9px} footer {bottom:10px;gap:5px}
  h2 {font-size:21px;margin:0} .hint,.rail,.sub,.brand .micro {display:none}
  .controls {width:auto} .aside {top:65px;bottom:auto;padding:8px 12px}
  .aside svg {height:42px}.aside strong {font-size:17px}.aside p{margin-top:1px}
}
`;

export const panel = `
<button class="open" type="button" aria-haspopup="dialog">炽沙熔岩内星 · 打开热像仪</button>
<dialog aria-label="炽沙熔岩内星 · 观测">
  <canvas tabindex="0" aria-label="熔岩地形。拖动转动，点按测温，左右键换机位。"></canvas>
  <div class="veil"></div>
  <header>
    <div class="brand">
      <svg viewBox="0 0 34 36" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
        <circle cx="17" cy="18" r="12.5"/><path d="M1 26 Q13 14 33 12 M3 30 Q17 18 30 18 M17 0 V9"/>
      </svg>
      <div><h1>炽沙熔岩内星</h1><div class="micro"><b>ATLAS DRIFT　/　</b>ARR-LAVA　·　虚构</div></div>
    </div>
    <nav aria-label="观测操作">
      <button class="info" aria-expanded="false">依据</button>
      <button class="quiet">净景</button>
      <button class="exit">退出 <kbd>ESC</kbd></button>
    </nav>
  </header>
  <div class="cross" hidden></div>
  <footer>
    <div class="station">
      <div class="line"><span class="num"></span><div class="rail"></div><span class="micro scale"></span></div>
      <h2 aria-live="polite"></h2>
      <p class="sub"></p>
    </div>
    <div class="controls">
      <div class="modes" aria-label="显示模式" role="group">
        <button>合成光</button><button>2 μm</button><button>4.5 μm</button><button>热阈</button>
      </div>
      <div class="steps">
        <button aria-label="上一机位">←</button><button aria-label="下一机位">→</button>
      </div>
    </div>
  </footer>
  <section class="aside" hidden aria-label="热模型">
    <div class="line"><span class="micro">模型采样</span><strong></strong></div>
    <div class="spectrum">
      <svg viewBox="0 0 244 86" role="img" aria-label="黑体辐亮度曲线，0.5 至 7 微米；按自身峰值归一">
        <path stroke="#ffffff32" fill="none" d="M0 9H244 M0 33H244 M0 57H244"/>
        <path class="curve" fill="none" stroke="#ffca85" stroke-width="1.9"/>
        <path class="band" d="M0 3V58" stroke="white" stroke-dasharray="3 2"/>
        <g fill="#d7e1e6" font-family="monospace" font-size="11"><text x="0" y="76">0.5</text><text x="51" y="76">2</text><text x="140" y="76">4.5</text><text x="210" y="76">7 μm</text></g>
      </svg>
      <div class="line"><small>黑体峰值归一</small><output class="peak"></output></div>
    </div>
    <label class="threshold" hidden>
      <span class="line"><small>橙色标出高于</small><output class="value"></output></span>
      <input type="range" min="800" max="2400" step="50" value="1600">
    </label>
    <p class="hint"></p>
  </section>
  <section class="notes" hidden aria-label="科学与虚构边界">
    <strong>观测 · 类比</strong>
    <p>NASA「朱诺号」在木卫一的 Chors 熔岩湖边缘记录到更强的红外辐射。湖心可能覆盖较冷的壳。这里没有使用木卫一照片。</p>
    <strong>推演 · 非反演</strong>
    <p>依照局部热源和入射光估计温度。点按地形查看黑体曲线；2 与 4.5 微米分别以同波长 2500 K 黑体为参照，再做对比度拉伸。阈值只是筛选条件，不代表熔点。</p>
    <strong>虚构 · 炽沙熔岩内星</strong>
    <p>地形、光照、温度及色彩均为游戏构想，并非实拍或真实探测。R 为模型球半径，各机位标注球面以上高度。拖动转动，点按测温，左右键切换机位。</p>
    <button class="return">返回观察</button>
  </section>
  <div class="warning" role="alert" hidden>无法启动 WebGL 2 热像仪。请退出，检查图形加速后重试。</div>
  <button class="back" hidden>显示仪表</button>
</dialog>`;
