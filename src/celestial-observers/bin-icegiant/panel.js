import {FRAMES,SOURCES} from './model.js';

// This template contains only module literals. All styles live in a
// target-specific shadow tree; the native HUD is neither hidden nor edited.
export const panel = `
<style>
  :host{all:initial;color-scheme:dark}
  *{box-sizing:border-box}
  dialog,.open{font:14px/1.55 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;color:#e9f4ff;letter-spacing:.035em}
  dialog{--x:clamp(22px,3.4vw,70px);--cold:#96f2ed;position:fixed;inset:0;min-width:100%;min-height:100%;margin:0;padding:0;background:#010716;border:none;overflow:hidden;isolation:isolate}
  dialog::backdrop{background:#010716}
  canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair;outline:none}
  canvas:focus-visible{outline:1px solid #9ce8ff55;outline-offset:-1px}
  button{font:inherit;line-height:1.35;letter-spacing:inherit;white-space:nowrap;background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;border:0;min-height:40px;min-width:42px;padding:0 12px;border-radius:4px}
  button:hover{color:#fff;background:#d0e3ff1e}
  :is(button,a):focus-visible{outline:2px solid #bce7f3;outline-offset:-2px}
  .open{position:fixed;z-index:29;right:14px;top:28%;padding:9px 16px;background:#07111fe8;border:1px solid #99daf294;border-radius:6px}
  .open:hover{background:#1a3048}
  .hud{position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(#000514b0,transparent 19%,transparent 72%,#010713dd 96%);padding:max(3.7vh,env(safe-area-inset-top)) var(--x) max(3.2vh,env(safe-area-inset-bottom));text-shadow:0 1px 6px #000}
  .hud :is(button,aside,a){pointer-events:auto}
  header,.row,.nav,.bar,.tools,.pair{display:flex;align-items:center;gap:6px}
  header,.bar,.row{justify-content:space-between}
  header{align-items:flex-start}
  h1{font-size:clamp(20px,1.55vw,30px);font-weight:500;margin:6px 0;letter-spacing:.12em}
  .kicker,small,kbd,output{font:12px/1.5 ui-monospace,Consolas,monospace;letter-spacing:.09em}
  .kicker{color:var(--cold);font-size:12px;letter-spacing:.22em}
  .kicker::before{content:'';display:inline-block;width:22px;height:1px;background:currentColor;vertical-align:middle;margin-right:9px}
  .tools,.pair{gap:1px;background:#040c19ab;border:1px solid #daeef12c;border-radius:7px;backdrop-filter:blur(7px);padding:2px}
  .tools button+button{border-left:1px solid #eef2ff30}
  kbd,small{color:#afc4d7;letter-spacing:.055em}
  .tools kbd{margin-left:6px}
  footer{display:grid;gap:14px}
  .row{align-items:flex-end;gap:14px}
  output{display:block;color:#b7d2e4;font-size:13px;letter-spacing:.04em}
  .read{margin-top:7px;padding-left:10px;border-left:2px solid #9df5f3;line-height:1.6;color:#f1f7ff}
  .help{color:#c7d7df;font-size:13px;letter-spacing:.1em}
  .bar{border-top:1px solid #caebff42;align-items:center;padding-top:9px;gap:8px}
  .nav{align-self:stretch;gap:2px}
  .nav button{display:flex;align-items:center;justify-content:center;gap:7px;padding:0 clamp(7px,.88vw,21px);min-height:42px;position:relative}
  .nav button:first-child{margin-left:-5px}
  .nav button[aria-pressed="true"]{color:var(--cold)}
  .nav button[aria-pressed="true"] small{color:inherit}
  .nav button[aria-pressed="true"]::after{position:absolute;top:-10px;content:'';height:2px;width:89%;background:currentColor;box-shadow:0 0 11px #9df5f3aa}
  .pair button[aria-pressed="true"]{color:#061922;background:#b4e7ea}
  .pair [data-light="2"][aria-pressed="true"]{background:#ffd1a3}
  .pair [data-light="1"][aria-pressed="true"]{background:#a8d3ff}
  .actions{display:flex;gap:10px}
  .actions button{padding:0 10px}
  .zoom{font-size:21px}
  .point{position:absolute;width:24px;height:24px;border:1px solid #e9fffc;border-radius:50%;pointer-events:none;transform:translate(-50%,-50%);box-shadow:0 0 3px #0009}
  .point::before,.point::after{content:'';position:absolute;top:50%;left:50%;width:32px;height:1px;background:#fff7;transform:translate(-50%,-50%)}
  .point::after{transform:translate(-50%,-50%) rotate(90deg)}
  aside{position:absolute;right:var(--x);top:calc(3.7vh + 62px);width:min(408px,95vw - 20px);max-height:calc(92dvh - 170px);overflow:auto;padding:16px 20px;background:#061221f2;border:1px solid #c9e5fc4d;backdrop-filter:blur(12px);border-radius:9px;line-height:1.76;text-shadow:none;overscroll-behavior:contain;z-index:2}
  aside strong,aside a{color:var(--cold);font-weight:500}
  p{margin:10px 0}
  a{display:inline-block;padding:6px 9px 6px 0;text-underline-offset:4px}
  .error{position:absolute;top:32%;left:10%;right:10%;text-align:center}
  [hidden]{display:none!important}
  @media(max-width:1220px){
    .nav small,.help{display:none}
    .nav button{padding:0 8px}
    dialog{--x:22px}
    .actions,.nav{gap:4px}
  }
  @media(max-width:900px){
    .bar{display:grid;grid-template-columns:1fr;gap:7px}
    .nav,.actions{width:100%;justify-content:space-between}
    .nav button{flex:1;padding:0}
    .actions button{padding:0 8px;min-width:39px}
    .hud{padding-bottom:max(10px,env(safe-area-inset-bottom));padding-top:max(14px,env(safe-area-inset-top))}
    .tools kbd{display:none}
    footer{gap:9px}
  }
  @media(max-width:610px){
    dialog{--x:13px;font-size:13px}
    .hud{background:linear-gradient(#00091c9e,transparent 24%,transparent 58%,#010711e8 88%)}
    header{gap:8px}
    h1{letter-spacing:.02em;font-size:18px}
    .kicker{font-size:10px;letter-spacing:.11em}
    .kicker::before{width:12px}
    .tools button{padding:0 6px}
    .tools span,.actions .long{display:none}
    .bar{gap:4px}
    .nav{gap:0}
    .nav button{padding:0;min-width:31px}
    .nav button:first-child{margin:0}
    .actions{gap:3px}
    .actions button{min-width:34px;padding:0 5px;min-height:42px}
    output{font-size:11px}
    .read{margin-top:5px;font-size:12px;letter-spacing:0}
    aside{top:80px;max-height:calc(100dvh - 88px);width:calc(100% - 26px)}
  }
  @media(max-height:550px){
    .kicker,.help,.row,.tools kbd,.nav small{display:none}
    .hud{padding-top:7px;padding-bottom:6px}
    .bar{display:flex}
    .actions button{padding:0 6px;min-width:33px}
    .nav{gap:2px}
    .nav button{min-width:30px;padding:0 2px}
    aside{top:61px;max-height:calc(100dvh - 68px)}
  }
  @media(max-height:550px) and (max-width:755px){
    .bar{display:grid}
  }
</style>
<button type="button" class="open" aria-haspopup="dialog">双星照影 · 观测</button>
<dialog aria-labelledby="ice-title">
  <canvas tabindex="0" aria-label="带环冰巨星。拖动改变视角，点选取样，H 切换纯景，Esc 返回"></canvas>
  <p class="error" role="alert" hidden></p>
  <div class="hud">
    <header>
      <div><div class="kicker">CYGNUS &nbsp; / &nbsp; 虚构天体</div>
        <h1 id="ice-title">天鹅座带环冰巨星</h1></div>
      <div class="tools">
        <button id="info" aria-expanded="false" aria-controls="sources"><span>观测</span>依据</button>
        <button id="hide" title="点画面或按 H 恢复">纯景<kbd>H</kbd></button>
        <button id="exit">返回<kbd>Esc</kbd></button>
      </div>
    </header>
    <aside id="sources" hidden aria-label="依据和操作">
      <strong>观测 · 真实世界</strong>
      <p>哈勃拍到海王星的暗涡与白色伴云；韦布在近红外分辨出窄环和尘带。真实的天鹅座 X-1 是蓝超巨星与黑洞，并非这里的红蓝双星。</p>
      <strong>推演 · 投影几何</strong>
      <p>两束平行光分别穿过环盘。点选云顶，读出各光束的入射余弦与光路穿越环面的半径（R 为云顶半径）。穿过环隙不一定有阴影；数值不含消光。</p>
      <strong>虚构 · 游戏场景</strong>
      <p>行星、极光、色彩、分离的两束光和天空星芒均为美术模型，并非 X-1 行星探测或真实星距。机位间会改变光位。</p>
      <strong>操控</strong>
      <p>拖动转动云层和抬升视角，滚轮或 ± 缩放。1–8 切机位，L 换照明，R 复位，H 或点纯景画面恢复界面。Esc 关闭说明或返回。</p>
      ${SOURCES.map(([t,href])=>'<a rel="noopener noreferrer" target="_blank" href="'+href+'">'+t+'</a>').join(' ')}
    </aside>
    <footer>
      <div class="row">
        <div><output></output><div class="read" aria-live="polite"></div></div>
        <div class="help">拖动环视　滚轮变焦　点选云顶取样</div>
      </div>
      <div class="bar">
        <nav class="nav" aria-label="机位">${FRAMES.map(([t],i)=>
          '<button data-view="'+i+'"><small>0'+(i+1)+'</small>'+t+'</button>').join('')}</nav>
        <div class="actions">
          <div class="pair" role="group" aria-label="照明">
            <button data-light="0">双星</button><button data-light="1">蓝星</button><button data-light="2">红星</button>
          </div>
          <div class="pair">
            <button id="play">流动</button>
            <button class="zoom" id="out" aria-label="缩小">−</button>
            <button class="zoom" id="in" aria-label="放大">+</button>
            <button id="reset">复位</button>
          </div>
        </div>
      </div>
    </footer>
    <div class="point" hidden></div>
  </div>
</dialog>`;
