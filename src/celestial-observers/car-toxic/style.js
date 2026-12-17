export const style = `
:host { display:block; width:100%; height:100%; container-type:inline-size; color-scheme:dark; }
* { box-sizing:border-box }
main { --warm:#ffcf87; --ice:#84eee5; --dim:#a9baca; --line:#ffffff23;
  height:100%; width:100%; background:#050a13; color:#f1f6fb; font:14px/1.6 "DejaVu Sans","Noto Sans CJK SC",sans-serif;
  overflow:auto; overscroll-behavior:contain; scrollbar-width:thin; scrollbar-color:#4b637c #050a13; }
button,input { font:inherit; cursor:pointer; accent-color:var(--ice); touch-action:manipulation }
button { border:1px solid #cfdedd29; color:#d1deea; background:#10192599; border-radius:6px; min-height:38px; padding:6px 13px; white-space:nowrap }
button:hover { background:#1b3146; color:white; }
button[aria-pressed=true] { border-color:#f8c5799c; color:var(--warm); background:#f8c57912; }
:focus-visible { outline:2px solid var(--ice); outline-offset:3px; }
b,small,.number { font-family:"DejaVu Sans Mono",monospace; font-weight:normal; font-variant-numeric:tabular-nums }
small { font-size:11px; letter-spacing:1.8px; color:var(--dim); }
.layout { display:grid; min-height:100%; grid-template-columns:clamp(294px,24cqw,370px) 1fr;
 grid-template-rows:auto minmax(546px,1fr) auto; gap:0 18px; padding:env(safe-area-inset-top,0) 3.2cqw env(safe-area-inset-bottom,0); }
header,footer,nav,.row { display:flex; align-items:center; justify-content:space-between; }
header,footer { grid-column:1 / -1; }
header { gap:20px; min-height:82px; border-bottom:1px solid var(--line); }
.brand { display:flex; align-items:center; gap:14px; font-size:16px; letter-spacing:3px; color:var(--warm) }
.brand svg { width:38px; height:38px; flex-shrink:0 }
nav { gap:2px; }
nav button { background:none; border-color:transparent; }
aside { padding:26px 12px 26px 0; display:flex; flex-flow:column; justify-content:center; gap:clamp(20px,3.5vh,44px); }
h1 { margin:6px 0 2px; font:500 clamp(29px,2.32cqw,38px)/1.55 "Noto Serif CJK SC",serif; letter-spacing:.075em; color:#fff1d7; }
p { margin:0; color:var(--dim); font-size:13px; }
h2 { margin:0 0 10px; font-weight:500; font-size:14px; color:#dae6f2; }
h2 small { margin-left:12px; }
.group { display:flex; gap:7px; }
.group button { padding:5px 6px; flex:1; font-size:13px; }
.group+p { margin-top:10px; min-height:3.2em }
#chart { width:100%; display:block; margin:6px 0; height:48px; }
#value { color:var(--ice); font-size:40px; letter-spacing:-2px; }
.unit { color:var(--ice); font-size:14px; padding-left:8px }
.metrics { padding-top:15px; border-top:1px solid var(--line) }
.metrics .row { color:var(--dim); font-size:13px; }
.metrics .row b { font-size:14px; color:#f5fbff }
.stage { position:relative; min-width:0; overflow:hidden; }
canvas { position:absolute; inset:0; width:100%; height:100%; cursor:crosshair; touch-action:manipulation;
 mask-image:linear-gradient(90deg,transparent,#000 9%,#000 96%,transparent); }
#load { position:absolute; top:46%; width:100%; text-align:center; color:var(--warm); }
#marks { position:absolute; right:2%; top:15px; font-size:12px; padding:3px 12px; min-height:32px; background:#08121ce6; }
.stage small { position:absolute; bottom:16px; right:3%; background:#060d18b0; padding:4px 10px; color:#d4e6f7;
 letter-spacing:1px; pointer-events:none; border-radius:4px; }
footer { min-height:102px; gap:22px; border-top:1px solid var(--line); padding:17px 0 23px; }
footer label { width:156px; font-size:13px; color:var(--dim) }
footer output { display:block; color:var(--warm); font:22px "DejaVu Sans Mono",monospace; }
.slide { flex:1; }
.slide .row { color:var(--dim); font-size:11px; }
input { display:block; width:100%; height:30px; margin:0; }
footer button { font-size:13px; }
@container (max-width:1100px) {
  .brand small {display:none}
  nav button {padding:6px 9px;font-size:13px}
  .layout {gap:0; padding-inline:2.5cqw}
  footer {gap:14px}
}
@container (max-width:810px) {
  .layout { display:flex; flex-direction:column; padding-inline:4cqw; }
  header { position:relative; flex-wrap:wrap; gap:9px; padding:12px 0 9px; }
  header>button { font-size:13px; }
  .brand { font-size:14px; letter-spacing:1px; gap:7px }
  nav { width:100%; order:3; flex-wrap:wrap; gap:0; }
  nav button { flex:1; padding:4px; min-height:34px; font-size:13px; }
  .stage { min-height:clamp(290px,84cqw,480px); order:1; flex:1; }
  #marks { top:6px; right:0 }
  .stage small { right:0; bottom:0; font-size:10px; }
  aside { display:grid; grid-template-columns:1fr 1fr; gap:12px 18px; order:3; padding:12px 0 24px; }
  aside>div:first-child { grid-column:1/-1; }
  h1 { font-size:24px; margin:0; }
  .metrics { border-top:none; padding-top:0; grid-column:2; grid-row:2 / 4; }
  .group {gap:4px}
  .group button { font-size:12px; padding:3px; }
  footer { order:2; min-height:76px; flex-wrap:wrap; gap:5px 9px; padding:9px 0; border-bottom:1px solid var(--line); }
  footer label {width:105px;font-size:12px}
  footer output {font-size:17px}
  footer button { padding:5px 9px; }
  footer .slide { order:4; flex-basis:100% }
  #value {font-size:32px}
}
@container (max-width:560px) {
  aside { display:flex; gap:15px; }
  .metrics { order:1; }
  #chart { display:none; }
  .group+p {min-height:auto}
  .metrics .row {gap:4px;}
  h2 { margin:0 0 5px; }
  .group button { font-size:13px; }
}
`;
