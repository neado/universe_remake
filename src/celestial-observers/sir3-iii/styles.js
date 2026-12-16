export const styles = `
:host { all: initial; display:block; }
* { box-sizing:border-box; }
section { position:absolute; inset:0; overflow:hidden; color:#f7f8fc; background:#050a13;
  --accent:#a7e4fb; --line:rgba(186,217,254,.25); --pad:clamp(18px,4vw,62px);
  font:15px/1.6 "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",Arial,sans-serif;
  user-select:none; isolation:isolate; }
canvas { display:block; position:absolute; inset:0; width:100%; height:100%; cursor:grab; outline:none; touch-action:none; }
canvas:active { cursor:grabbing; }
section::after { content:''; position:absolute; pointer-events:none; inset:0;
  background:linear-gradient(0deg,#020811f2,transparent 28%,transparent 80%,#02081188),
    linear-gradient(90deg,#040b17a8,transparent 39%); }
header,footer,aside,nav,.readout,.identity { position:absolute; z-index:1; }
header,footer { display:flex; align-items:center; justify-content:space-between; inset-inline:var(--pad); }
header { top:max(3.4%,env(safe-area-inset-top)); pointer-events:none; }
.signature,.actions,.status,.name,.stepper,.track,nav { display:flex; align-items:center; }
.signature { font:600 13px/1.6 Arial,sans-serif; letter-spacing:.19em; gap:13px; color:#f2f6fc; }
.signature svg { color:var(--accent); }
.signature span { font-size:14px;font-weight:400; color:#a8bacf; }
.actions { gap:10px; pointer-events:auto; }
button { appearance:none; cursor:pointer; border:1px solid var(--line); color:inherit; font:inherit;
  background:#060e1bbb; min-height:42px; min-width:44px; border-radius:6px; padding:0 16px; }
button:hover,button[aria-expanded=true],nav button[aria-pressed=true] { background:#b3e3ff32; border-color:var(--accent); }
button:focus-visible { outline:2px solid var(--accent);outline-offset:3px; }
.actions span { margin-left:8px; color:var(--accent); }
.identity { left:var(--pad); top:18%; pointer-events:none; text-shadow:0 1px 18px #030810; }
.slug,.angle,.channel,.name span { font:500 13px/1.6 ui-monospace,"Liberation Mono","Noto Sans CJK SC",monospace; letter-spacing:.1em; }
.slug,.name span { color:var(--accent); }
h1 { margin:.12em 0; font:400 clamp(43px,5.6vw,92px)/1.12 Georgia,"Liberation Serif",serif; letter-spacing:-.04em; }
.status { gap:9px; color:#d2dfec; font-size:14px; letter-spacing:.08em; }
.status b { width:7px; height:7px; border-radius:50%; background:#ecbc7f; }
aside { z-index:3; top:calc(4% + 53px); right:var(--pad); width:min(355px,90%); background:#091526f5; border:1px solid var(--line);
  border-radius:10px; padding:20px; max-height:74%; overflow:auto; line-height:1.75; }
aside strong { font-weight:500; color:var(--accent); }
aside p { margin:5px 0 15px; color:#e0ecf9; }
aside p:last-child { margin-bottom:0; }
.readout { right:var(--pad); top:45%; text-align:right; background:#041128b8; padding:8px 11px; border-right:1px solid var(--accent); text-shadow:0 1px 4px black; pointer-events:none; }
.channel { letter-spacing:.05em; color:#c4d9ed; }
.angle { white-space:pre; color:#eee; }
[data-map=true] .channel:after { content:''; display:block; margin:5px 0;
  background:linear-gradient(90deg,#091b38,#149da5,#f6d783,#ff7052); height:4px; }
nav { bottom:22%; right:var(--pad); gap:5px; }
nav button { padding:0 12px; }
nav button:nth-child(2),nav button:nth-child(3) { font-size:21px; }
footer { bottom:max(4.7%,env(safe-area-inset-bottom)); padding-top:19px; border-top:1px solid var(--line); gap:20px; }
.caption { text-shadow:0 1px 6px #000; }
.name { gap:20px; }
h2 { margin:0; font-size:23px; font-weight:500; letter-spacing:.04em; }
.caption p { margin:6px 0 0; color:#c6d5e5; font-size:15px; }
.stepper { gap:12px; }
.stepper>button { font:23px Arial,sans-serif; width:46px; height:46px; padding:0; border-radius:50%; }
.track button { position:relative; width:31px; min-width:0; height:46px; padding:0; background:none; border:0; }
.track button:after { content:''; position:absolute; left:3px; right:3px; top:50%; height:3px; background:#526277; }
.track button:hover:after,.track button[aria-pressed=true]:after { background:var(--accent); box-shadow:0 0 8px #72bcf688; }
@media (max-width:920px) {
  .track button { width:20px; }
  .readout { top:auto; bottom:31%; }
  .stepper { gap:5px; }
  .caption p { font-size:13px; }
  .name { gap:10px; }
  h2 { font-size:19px; }
}
@media (max-width:700px) {
  header {top:max(12px,env(safe-area-inset-top));}
  .signature { font-size:11px; gap:6px; }
  .signature svg { width:23px; }
  .signature span,.actions span { display:none; }
  .actions { gap:4px; }
  button { font-size:13px; padding:0 9px; }
  .identity { top:11%; }
  h1 { font-size:40px; }
  .slug,.angle,.channel,.status {font-size:11px;}
  footer { flex-direction:column; align-items:stretch; gap:4px; bottom:max(9px,env(safe-area-inset-bottom)); padding-top:7px; }
  .stepper { justify-content:space-between; }
  .track { flex:1; }
  .track button { flex:1; }
  .readout { bottom:auto; top:14%; padding:4px; }
  nav { bottom:max(152px,24%); }
  nav button { padding:0 8px; }
  .caption p { margin:0; line-height:1.52; }
  .caption { min-height:72px; }
}
@media (max-height:610px) {
  section { --pad:15px; }
  header { top:8px; }
  h1 { font-size:34px; }
  .identity { top:57px; }
  .signature span,.caption p,.slug,.status,.readout {display:none;}
  nav { bottom:76px; }
  footer { flex-direction:row; align-items:center; bottom:5px; padding-top:4px; }
  .name { gap:5px; }
  h2 { font-size:15px; }
  .name span { font-size:11px; }
  .caption { min-height:0; }
  .stepper { flex:1; max-width:285px; }
}
`;
