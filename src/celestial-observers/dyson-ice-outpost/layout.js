import { shots } from './camera.js';

export const layout = `
<style>
:host{display:block;width:100%;height:100%;contain:layout paint}
*{box-sizing:border-box}
[hidden]{display:none!important}
section{position:relative;height:100%;width:100%;overflow:hidden;color:#f0f9ff;background:#050d1c;
 font:14px/1.5 "DejaVu Sans","Noto Sans CJK SC",sans-serif;--ice:#85f4f5;--amber:#f5d59c;
 --pad:clamp(16px,3.25vw,62px);container-type:size;color-scheme:dark}
canvas,.veil{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#field{pointer-events:auto;touch-action:none;cursor:grab}
#field:active{cursor:grabbing}
.veil{background:linear-gradient(180deg,#0308188a,transparent 26%,transparent 66%,#02091bd4 91%,#02091bf5),
 linear-gradient(98deg,#030a19bc,transparent 36%)}
header,footer,aside{position:absolute;left:var(--pad);right:var(--pad)}
header{top:var(--pad);display:flex;align-items:flex-start;justify-content:space-between;pointer-events:none}
header>*{pointer-events:auto}
em,.mono,small{font:normal 11px/1.5 'DejaVu Sans Mono',monospace;letter-spacing:2px}
em{color:var(--amber)}
h1{font:500 clamp(26px,3cqw,48px)/1.25 "Noto Serif CJK SC","Noto Sans CJK SC",serif;letter-spacing:.13em;margin:9px 0 11px}
.micro{letter-spacing:.055em;color:#adc8de;font-size:12px}
button{cursor:pointer;font:inherit;color:inherit;background:#08152880;border:1px solid #bbdff044;
 border-radius:25px;padding:9px 16px;min-height:40px;white-space:nowrap}
button:hover{background:#21405a}
button:focus-visible,input:focus-visible{outline:2px solid white;outline-offset:3px}
button[aria-pressed=true],#send{color:#05222c;background:var(--ice);border-color:var(--ice)}
#send:disabled{opacity:.8;cursor:progress}
#send:hover{background:#d7ffff}
.actions{display:flex;gap:10px}
aside{top:calc(var(--pad) + 142px);right:auto;padding-left:16px;border-left:1px solid var(--ice);
 text-shadow:0 1px 6px #010a1c;pointer-events:none}
aside small{color:var(--ice)}
h2{margin:3px 0;font-size:21px;letter-spacing:.1em;font-weight:500}
footer{bottom:var(--pad);display:flex;align-items:flex-end;justify-content:space-between;gap:18px}
.measure{display:grid;align-items:center;grid-template-columns:114px 1fr;column-gap:12px;row-gap:8px;
 border:1px solid #b8eff530;background:#041022bb;border-radius:18px;padding:14px 20px;width:355px;flex:none}
svg{width:112px;height:102px}
#reading{font:22px/1.6 "DejaVu Sans Mono","Noto Sans CJK SC",monospace;margin:4px 0;color:var(--ice)}
#reading.lost{color:#ffaf92}
#send{min-height:34px;padding:5px 15px;font-size:13px}
#status{font-size:12px;color:#d6e8fc}
label{white-space:nowrap;display:flex;align-items:center;justify-content:space-between;grid-column:span 2;font-size:12px}
input{min-width:50px;width:56%;height:22px;accent-color:var(--ice);cursor:pointer}
output{min-width:40px;text-align:right}
nav{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
nav button{background:#06172b9c;font-size:13px;padding:7px 13px}
.controls{display:grid;justify-items:end;gap:10px}
#explain{position:absolute;inset:auto 0 0;margin:auto;width:min(460px,92%);top:0;
 max-height:90%;overflow:auto;height:fit-content;padding:24px;border:1px solid #8ce8e955;
 border-radius:20px;background:#041025fc;box-shadow:0 0 0 100vmax #00071899}
#explain p{color:#c7dcea}#explain b{color:var(--ice);font-weight:500}
@container (max-width:960px) {
  .measure{width:318px;padding:12px;grid-template-columns:100px 1fr}
  svg{width:99px;height:92px}
  nav{display:grid;grid-template-columns:repeat(4,1fr)}
  nav button{padding:6px 10px}
  .hints{display:none}
}
@container (max-width:715px) {
  footer{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;justify-items:stretch}
  .controls,nav{width:100%;gap:4px}
  nav button{font-size:12px;min-height:34px;padding:4px 0}
  .measure{width:100%;padding:8px 13px;grid-template-columns:68px 1fr;row-gap:0;column-gap:8px}
  svg{width:68px;height:68px}
  .readout{display:grid;grid-template-columns:1fr auto;align-items:center}
  #reading{font-size:15px;grid-row:2;margin:0}
  #status{font-size:10px}
  #send{grid-column:2;grid-row:1/3;padding:4px 12px}
  aside{top:120px;padding-left:10px}
  h2{font-size:16px}
  em,small,.mono{letter-spacing:1px;font-size:10px}
  .actions button{font-size:12px;padding:7px 11px}
  .actions{gap:5px}
  h1{font-size:24px;margin:5px 0}
  .micro{font-size:10px}
  header em span{display:none}
}
@container (max-height:610px) {
  header,footer,aside{--pad:10px}
  aside{top:98px}
  aside .micro,.hints{display:none}
  h1{font-size:22px;margin:3px 0}
  .measure{padding:6px 10px;grid-template-columns:66px 1fr;row-gap:0}
  svg{width:65px;height:65px}
  .readout{display:grid;grid-template-columns:1fr auto;align-items:center}
  #reading{font-size:15px;grid-row:2;margin:0}
  #status{font-size:10px}
  #send{grid-column:2;grid-row:1/3;padding:3px 7px}
}
@container (max-width:410px) {
  .measure{grid-template-columns:58px minmax(0,1fr);padding:6px 10px;column-gap:6px}
  svg{width:58px;height:58px}
  .readout{grid-template-columns:minmax(0,1fr) auto}
  #reading{font-size:13px}
  #send{padding:3px 8px;font-size:12px}
  header .micro{white-space:nowrap;letter-spacing:0}
  .actions button{padding:4px 8px}
}
@container (max-width:355px) {
  header,footer,aside{--pad:9px}
  .measure{padding:6px 8px}
  header .micro{position:absolute;left:0;right:0;white-space:nowrap}
  #status{letter-spacing:-.1px}
}
</style>
<section aria-label="寒冰中继星测距仪" tabindex="-1">
  <canvas id="field" aria-label="冰巨星、行星环和极光；在画面上拖动观测视角"></canvas>
  <canvas id="orbiter" aria-hidden="true"></canvas>
  <div class="veil"></div>
  <header>
    <div>
      <em>HELIOS IX <span> / </span>　03　<span>DYSON ARRAY</span></em>
      <h1>寒冰中继星</h1>
      <div class="micro">虚构冰巨星　·　半径 19,800 km　·　−178 °C</div>
    </div>
    <div class="actions"><button id="info">读图</button><button id="exit">退出 ↗</button></div>
  </header>
  <aside><small id="number"></small><h2 id="scene"></h2><div class="micro" id="note"></div></aside>
  <footer>
    <div class="measure">
      <svg viewBox="-3 -3 116 110" role="img" aria-label="中继站、星体中心与信标所在平面的无线电路径示意">
        <g fill="none"><circle cx="52" cy="52" r="47" stroke="#819cba55" stroke-dasharray="2 4"/>
          <path d="M0 52H104 M52 0V104" stroke="#6f99ad40"/>
          <circle cx="52" cy="52" r="17.4" fill="#16416a" stroke="#5e8bb1"/>
          <line id="beam" stroke-width="1.4"/>
        </g>
        <circle id="a" r="3.4" fill="#f5d59c"/><circle id="b" r="2.9" fill="#9dfcfc"/>
        <circle id="pulse" visibility="hidden" r="2.7" fill="white"/>
      </svg>
      <div class="readout">
        <div id="status"></div><div id="reading" aria-live="polite"></div>
        <button id="send">发射脉冲</button>
      </div>
      <label>信标相位<input type="range" min="0" max="359" step="1" id="phase"><output for="phase"></output></label>
    </div>
    <div class="controls">
      <div class="micro hints">拖动转向　·　滚轮变焦　·　1 至 8 切换视点　·　Esc 退出</div>
      <nav aria-label="观测视点">${shots.map(([name],i)=>'<button data-shot="'+i+'">'+name+'</button>').join('')}</nav>
    </div>
  </footer>
  <div id="explain" role="dialog" aria-modal="true" aria-label="读图" hidden>
    <em>RADIO OCCULTATION</em>
    <h2>找到最后一束回波</h2>
    <p>按 <b>8</b> 切到冰冠，把相位调到 <b>103°</b>，发射脉冲。再增加一度重试。距离只是稍微变长，为什么突然收不到回波了？</p>
    <p>主镜中的测距线是透视遮挡物的仪器叠图，随镜头旋转。青色菱形标出最近点，橙色叉号是射线第一次碰到球面的位置。净空是直线路径距参考球面的最小高度。</p>
    <p>剖面图始终切过星心、<b>金色中继站</b>和青色校准信标，不跟随主镜头。实线可以往返，红色虚线被星体截断。回波时间为真空中的往返光时，不计折射、转发延迟及运动。</p>
    <p>冰巨星的环与云带参考真实天王星。此天体、氮冰薄雾、蓝绿极光和双弧站均为虚构；站体放大示意，色彩非光谱数据。相位只控制测距模型，非卫星轨道。动画为示意速度。</p>
    <button id="back">继续观测</button>
  </div>
</section>`;
