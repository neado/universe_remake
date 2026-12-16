export const styles = `
:host { display:block; width:100%; height:100%; color-scheme:dark; }
* { box-sizing:border-box; }
section {
  --pale:#f4ecd9; --amber:#edc181; --ice:#8ce0d9; --muted:#aab7c7; --line:#425162;
  position:relative; width:100%; height:100%; overflow:auto; color:var(--pale); background:#080d17;
  font:14px/1.45 Arial, "Noto Sans CJK SC", "Microsoft YaHei", sans-serif; isolation:isolate;
  container-type:inline-size;
}
button,input { cursor:pointer; font:inherit; color:inherit; appearance:none; margin:0; }
button { border:1px solid #8499b047; border-radius:22px; background:#101622bb; padding:0 15px; min-height:40px; }
button:hover,button[aria-pressed="true"] { color:var(--ice); border-color:#8ce0d9ae; }
button:focus-visible,input:focus-visible,canvas:focus-visible { outline:2px solid var(--ice); outline-offset:2px; }
button:active { transform:translateY(1px); }
[hidden] { display:none!important; }
h1,h2,p { margin:0; font-weight:400; }
.shell { min-height:510px; height:100%; display:flex; flex-direction:column; }
main { flex:1; position:relative; min-height:330px; overflow:hidden; }
canvas { position:absolute; inset:0; width:100%; height:100%; cursor:grab; touch-action:none; }
canvas:active { cursor:grabbing; }
canvas:focus-visible { outline-offset:-3px; }
header,.summary { pointer-events:none; position:absolute; left:0; right:0; display:flex; align-items:center; justify-content:space-between; gap:15px; padding:22px 3.1%; }
header { top:0; background:linear-gradient(#030814ed,#030814a6 56%,transparent); text-shadow:0 1px 5px #000; }
header button,.summary button { pointer-events:auto; }
header>div,.row { display:flex; align-items:center; gap:12px; }
.logo { width:39px; height:39px; color:var(--amber); }
h1 { font-size:23px; font-weight:600; letter-spacing:.025em; }
h1 small { font-size:15px; color:#d3dce7; margin-left:10px; font-weight:400; }
.mono,output,.idx { font:12px/1.5 "DejaVu Sans Mono",monospace; letter-spacing:.075em; }
.brand { color:var(--amber); letter-spacing:.2em; font-size:10px; }
.tag { font-size:12px; color:var(--amber); border-left:1px solid #ffd99e66; padding-left:12px; }
.summary { bottom:0; align-items:end; padding-block:40px 25px; background:linear-gradient(transparent,#040811e6); text-shadow:0 1px 7px #000; }
.idx { color:var(--amber); font-size:12px; }
h2 { margin:5px 0; font-size:clamp(24px,2.25cqw,36px); font-weight:500; letter-spacing:.06em; }
.desc { line-height:1.65; color:#d2dce8; }
.stats { text-align:right; min-width:210px; }
.stats .mono { font-size:13px; color:var(--ice); }
.stats p { color:#becbd8; font-size:12px; margin-top:6px; }
.dock { background:linear-gradient(110deg,#101a29,#0a111d 47%,#101b27); border-top:1px solid #334356; display:grid; grid-template-columns:1fr 1fr 1.15fr; padding:23px 3.1% max(21px,env(safe-area-inset-bottom)); gap:3.6%; align-items:center; }
.dock>div { min-width:0; }
.title { color:#c4d1de; font-size:13px; display:flex; justify-content:space-between; gap:7px; align-items:center; }
output { color:var(--ice); }
.nav { display:flex; gap:8px; align-items:center; margin-top:8px; justify-content:space-between; }
.nav button { padding:0; width:38px; background:transparent; border:0; font-size:20px; }
.nav .mark { flex:1; display:flex; width:auto; min-width:12px; align-items:center; justify-content:center; }
.mark:before { content:''; display:block; width:100%; height:4px; background:#405267; border-radius:5px; }
.mark[aria-pressed="true"]:before { background:var(--amber); box-shadow:0 0 8px #e8b76c56; }
.mark:hover:before { background:var(--ice); }
.reset { padding:0; font-size:12px; border:0; min-height:20px; color:var(--muted); background:none; }
.ruler { display:flex; position:relative; align-items:center; width:100%; height:40px; margin-top:8px; }
input { width:100%; display:block; position:absolute; height:40px; background:transparent; border-radius:0; }
input::-webkit-slider-runnable-track { background:transparent; height:2px; }
input::-webkit-slider-thumb { appearance:none; background:var(--ice); border:2px solid #193d49; width:14px; height:14px; border-radius:50%; margin-top:-6px; box-shadow:0 0 9px #63c5ce83; }
input::-moz-range-thumb { background:var(--ice); border:2px solid #193d49; width:12px; height:12px; border-radius:50%; }
.rail { width:100%; height:2px; background:linear-gradient(to right,#466075,#a2b4c5 48%,#bfa17c); }
.rail:after { content:''; position:absolute; inset:11px 7px; background:repeating-linear-gradient(to right, #aabbcd60 0 1px,transparent 1px 10%); }
.profile { height:34px; width:calc(100% - 14px); margin:0 7px; overflow:visible; }
.profile path { fill:#d6ad7845; stroke:var(--amber); stroke-width:1.1; vector-effect:non-scaling-stroke; }
.probe input::-webkit-slider-thumb { width:3px; height:38px; margin-top:-18px; border:0; border-radius:0; }
.probe input { width:calc(100% - 11px); left:5.5px; }
.probe input::-moz-range-thumb { width:3px; height:38px; border:0; border-radius:0; }
.probe button { padding:0; border:0; border-bottom:1px dotted var(--muted); background:none; min-height:22px; border-radius:0; }
.probe output { letter-spacing:.01em; }
aside { position:absolute; top:86px; right:3.1%; background:#0d1828f5; border:1px solid var(--line); border-radius:12px; width:min(26rem,94%); padding:20px; box-shadow:0 10px 28px #02061180; max-height:calc(100% - 98px); overflow:auto; }
aside p { margin-bottom:13px; color:#d0dbea; line-height:1.65; }
aside b { color:var(--amber); }
.error { position:absolute; left:10%; top:45%; width:80%; text-align:center; color:#ffd79c; }
@container (max-width:900px) {
  .dock { gap:2%; padding-inline:2%; }
  .nav { gap:5px; }
  h1 small { display:none; }
  .stats p { display:none; }
  .stats { min-width:100px; }
  .stats span { display:block; }
  .probe output { font-size:11px; }
  .probe button { font-size:12px; }
}
@container (max-width:720px) {
  .shell { min-height:590px; }
  .dock { grid-template-columns:1fr 1fr; gap:10px 6%; padding:13px 5% 20px; }
  .probe { grid-column:1/-1; }
  .nav,.ruler { margin-top:4px; }
  .nav { gap:4px; }
  .nav button { width:18px; }
  .nav .mark { min-width:8px; }
  header { padding:14px 4%; gap:6px; }
  h1 { font-size:19px; }
  .brand { font-size:9px; }
  .logo { display:none; }
  .tag { font-size:11px; padding-left:7px; }
  header>div { gap:7px; }
  header button { font-size:12px; padding:0 10px; }
  .summary { padding:24px 5% 14px; display:block; }
  .stats { text-align:left; margin-top:7px; }
  .stats .mono { font-size:11px; }
  .stats span { display:inline; }
  .desc { font-size:13px; }
  .title { font-size:12px; }
  .idx { font-size:11px; }
  aside { top:70px; }
}
@container (max-width:425px) {
  .dock { padding-inline:4%; gap:7px 4%; }
  .nav { gap:3px; }
  .stats { margin-top:4px; }
  .title { font-size:11px; }
  .reset { font-size:11px; }
}
`;
