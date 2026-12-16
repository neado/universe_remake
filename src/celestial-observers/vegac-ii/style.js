export const style = `
:host { color-scheme:dark; color:#eff8fb; background:#040b13; font:15px/1.4 system-ui,"Noto Sans CJK SC",sans-serif; }
* { box-sizing:border-box; }
section { width:100%; height:100%; min-height:550px; display:flex; flex-direction:column; container-type:inline-size; }
.stage { flex:1 0 318px; position:relative; isolation:isolate; background:#050b14; overflow:hidden; }
.stage canvas { width:100%; height:100%; position:absolute; inset:0; }
header,.lower,.line,.sides,.shortcuts,.lens { display:flex; align-items:center; justify-content:space-between; gap:8px; }
header,.lower { position:absolute; width:100%; padding:22px clamp(18px,4cqw,74px); }
header { top:0; align-items:flex-start; background:linear-gradient(#030812b8,transparent); }
.lower { bottom:0; align-items:center; background:linear-gradient(transparent,#030812aa); }
small,.label { font:12px/1.4 monospace; letter-spacing:0.12em; color:#abe3ea; }
h2 { margin:6px 0; font:500 clamp(22px,2.4cqw,36px)/1.12 "Noto Serif CJK SC",serif; letter-spacing:0.09em; text-shadow:0 2px 9px #000; }
button { font:inherit; letter-spacing:0.035em; color:#b7cbd6; background:none; border:none; border-radius:6px; padding:8px 13px; cursor:pointer; min-height:38px; touch-action:manipulation; }
button:hover { color:white; background:#8fc8e21f; }
button:focus-visible,input:focus-visible { outline:2px solid #ffcf92; outline-offset:3px; }
#exit { background:#08172294; color:#e2f0f1; font-size:14px; border:1px solid #deedf33d; }
#exit span { margin-left:9px; color:#fece91; }
.lens,.sides { background:#07101ee6; border:1px solid #d9f3ff36; border-radius:9px; padding:3px; gap:0; }
.lens button,.sides button { flex:1; white-space:nowrap; }
button[aria-pressed="true"] { color:#071721; background:#c2e9ed; font-weight:600; }
.label { color:#eddcbd; letter-spacing:0.02em; font:13px/1.5 system-ui,sans-serif; text-shadow:0 1px 5px #000; }
.console { display:grid; grid-template-columns:0.75fr 2fr 1fr; gap:14px clamp(20px,4cqw,66px); padding:22px clamp(18px,4cqw,74px) max(14px, env(safe-area-inset-bottom)); background:linear-gradient(120deg,#0c1d2b,#071019 70%); border-top:1px solid #95adbd38; }
.reading,.track,.angle { min-width:0; }
.reading small { color:#b4c6cf; letter-spacing:0.06em; }
output { display:block; font:clamp(34px,3.6cqw,52px)/1.22 "DejaVu Sans",sans-serif; letter-spacing:-.06em; color:#ffdb9f; font-variant-numeric:tabular-nums; }
.depth { font-size:13px; color:#aec2cd; }
.depth b,.line b,#radial { color:#abe3ea; font:15px monospace; }
#pin { margin-top:9px; font-size:13px; color:#f2d6a6; border:1px solid #fae3ad66; }
.line { font-size:15px; min-height:21px; }
.line strong { font-weight:500; }
.graph { height:66px; position:relative; margin:9px 0 7px; }
#plot,#radius { position:absolute; width:100%; height:100%; inset:0; }
input { cursor:pointer; accent-color:#d0eef2; width:100%; margin:0; }
#radius { appearance:none; background:transparent; touch-action:pan-y; }
#radius::-webkit-slider-thumb { appearance:none; width:8px; background:transparent; height:55px; }
#radius::-moz-range-thumb { border:0; width:8px; background:transparent; height:55px; }
#opening { height:66px; margin:9px 0 4px; }
.sides { padding:2px; }
.sides button { padding:5px 12px; min-height:33px; }
.shortcuts button { padding:4px 12px; font-size:14px; min-height:36px; border:1px solid #9ac5d529; background:#7cc5e109; }
.shortcuts button[aria-pressed="true"] { background:#ffdc9e17; border-color:#eccf9273; color:#f5d094; }
.hint { grid-column:1/-1; border-top:1px solid #95adbd24; color:#b1c4d2; padding-top:11px; font-size:13px; }
@container (max-width:700px) {
  header,.lower { padding:16px 14px; }
  small { font-size:10px; }
  #exit { padding:5px 9px; font-size:12px; }
  #exit span { margin-left:3px; }
  .lower { flex-direction:column-reverse; gap:7px; align-items:flex-start; }
  .lens { width:100%; }
  .lens button { font-size:14px; padding:8px; }
  .label { font-size:11px; }
  .console { grid-template-columns:1fr 1.18fr; gap:12px 16px; padding:14px; }
  .track { grid-row:1; grid-column:1/-1; }
  .graph { height:47px; margin:6px 0; }
  .shortcuts button { flex:1; padding:4px; }
  .line { font-size:14px; }
  #opening { height:39px; margin:5px 0 6px; }
  #pin { min-height:33px; padding:4px 11px; margin-top:6px; }
  .hint { font-size:12px; min-height:43px; padding-top:7px; }
  .depth,.depth b { font-size:12px; }
  .sides button { padding:5px 6px; min-height:33px; font-size:13px; }
}
`;
