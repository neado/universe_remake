export const styles = `
:host {
  position:relative; display:block; width:100%; height:100%;
  color:#eff8ff; background:#030915;
  font:14px/1.52 "Noto Sans CJK SC","Microsoft Yahei",sans-serif;
  --dim:#adbdce; --sea:#9debdc; --gold:#ffcf87; --line:#a7e7ff35;
  --data:"DejaVu Sans Mono",monospace;
  color-scheme:dark; contain:layout paint; isolation:isolate; container-type:inline-size;
}
* { box-sizing:border-box }
[hidden] { display:none!important }
main { height:100%; position:relative; overflow:auto; outline:0; overscroll-behavior:contain }
.frame { min-height:620px; height:100%; position:relative; overflow:hidden }
button,input { font:inherit; color:inherit; cursor:pointer; touch-action:manipulation }
button { border:1px solid transparent; background:none; padding:8px 15px; border-radius:5px; min-height:39px }
button:hover { background:#a7e7ff15 }
button:focus-visible, input:focus-visible, canvas:focus-visible { outline:2px solid var(--gold); outline-offset:3px }
button[aria-pressed=true] { background:#a9efe8; color:#092029; font-weight:650 }
.scene,.veil { position:absolute; inset:0; width:100%; height:100% }
.scene { touch-action:manipulation; cursor:crosshair }
.veil { pointer-events:none; background:linear-gradient(90deg,#020714b3,transparent 26%,transparent 62%,#02091582),linear-gradient(0deg,#020715 0%,#020715c4 10%,transparent 28%,transparent 83%,#020714a1) }
header,.readout,.controls,.exit,.stations,.loading { position:absolute }
header { left:4%; top:5.1%; pointer-events:none }
header .kicker, .small { font:11px/1.5 var(--data); letter-spacing:.16em; color:var(--sea) }
header .kicker { display:flex; align-items:center; gap:12px }
header svg { width:31px; height:31px }
h1,h2,p { margin:0 }
h1 { font:500 clamp(42px,4.3cqw,71px)/1.12 "OpenAI Sans","Arial",sans-serif; letter-spacing:-.055em; margin:14px 0 7px }
header p { color:#d8edff; font-size:15px; letter-spacing:.14em }
.exit { top:5%; right:4%; background:#071527a8; border-color:var(--line) }
.exit b { color:var(--sea); font:13px var(--data); padding-left:12px }
.stations { top:38%; left:4%; display:flex; flex-direction:column; gap:5px; align-items:flex-start; background:linear-gradient(90deg,#03101bc9,transparent); border-radius:7px }
.stations button { display:flex; align-items:center; gap:15px; min-height:43px; color:#c4d4e5; white-space:nowrap; text-shadow:0 1px 4px #000 }
.stations button span { font:12px var(--data); opacity:.8 }
.stations button[aria-pressed=true] { border-left:2px solid var(--sea); border-radius:0; background:linear-gradient(90deg,#8be4df30,transparent); color:var(--sea) }
.readout { bottom:22%; right:4%; width:clamp(245px,22cqw,325px); background:linear-gradient(120deg,#061223f5,#08192bca);
  border:1px solid var(--line); padding:22px; border-radius:10px; box-shadow:0 18px 56px #01071133 }
.readout .small { display:flex; justify-content:space-between; font-size:10px; letter-spacing:.12em }
h2 { font-size:23px; margin:10px 0 7px; font-weight:550; letter-spacing:.04em }
.tip { font-size:13px; color:#c6d6e3; min-height:3.2em; line-height:1.6 }
.chart { margin:15px 0; padding:13px 0 7px; border-block:1px solid var(--line) }
.chart label,.pair,.compare, .light label { display:flex; align-items:baseline; justify-content:space-between; gap:8px; color:var(--dim); font-size:13px }
output { color:#eef9ff; font:15px/1.4 var(--data); font-variant-numeric:tabular-nums }
.chart output,.heat { color:var(--gold) }
.chart canvas { display:block; width:100%; height:55px; margin-top:7px; background:repeating-linear-gradient(0deg,#abcedb18 0 1px,transparent 1px 18px) }
.pair + .pair { margin-top:6px; }
.compare { margin-top:17px; align-items:center }
.compare button { border-color:#89dcd86e; color:var(--sea); padding:5px 10px; min-height:35px; font-size:13px }
.compare span { font-size:12px }
.controls { bottom:4.2%; left:4%; right:4%; display:grid; grid-template-columns:minmax(320px,1.05fr) 1fr minmax(205px,.85fr); align-items:center; column-gap:4.5%; padding-top:19px; border-top:1px solid var(--line) }
.filters { display:flex; gap:4px; border:1px solid var(--line); background:#08162a; border-radius:7px; padding:4px; align-items:center }
.filters button { flex:1; padding:6px 2px; white-space:nowrap }
.light { position:relative }
.light label { font-size:13px; color:#c8deea }
.light input { accent-color:var(--sea); width:100%; margin:7px 0 0; height:18px }
.legend { font-size:12px; color:var(--dim) }
.legend i { display:block; height:4px; border-radius:4px; margin-bottom:7px }
.legend .albedo { background:linear-gradient(90deg,#121132,#273561,#188598,#5ed7c9,#eeffd3) }
.legend .heat { background:linear-gradient(90deg,#131834,#422e82,#973f8a,#ee695b,#ffb85c,#fffbc7) }
.legend .visual { background:linear-gradient(90deg,#0d1c31,#678598,#d2e8ec) }
.legend span { color:#d7e5f3 }
.loading { inset:0; display:grid; place-items:center; color:#bcf8ef; background:#020912eb; pointer-events:none; font-size:19px }
@container (max-width: 970px) {
  .readout { width:230px; padding:16px; right:3% }
  .controls { grid-template-columns:1.2fr 1fr 1fr; gap:2.5% }
  .stations { left:2% }
  .stations button { gap:8px; padding:7px 11px }
  h2 { font-size:19px }
  .legend { font-size:11px }
  .filters { font-size:13px }
}
@container (max-width: 719px) {
  .frame { min-height:815px; display:flex; flex-direction:column; justify-content:flex-end; padding:0 4% max(14px,env(safe-area-inset-bottom)); gap:8px }
  .veil { background:linear-gradient(0deg,#030c1b 0 30%,transparent 55%,transparent 81%,#020714b5) }
  header { top:3%; left:5% }
  header .kicker,.small { font-size:9px }
  header svg { width:21px; height:21px }
  header p { font-size:12px; letter-spacing:.06em }
  h1 { font-size:32px; margin:4px 0 3px }
  .exit { top:3%; padding:7px 13px; font-size:13px }
  .exit b { display:none }
  .readout,.controls,.stations { position:relative; width:100%; inset:auto; flex:none }
  .stations { flex-direction:row; gap:0; background:#071629e8; justify-content:space-around; border:1px solid var(--line) }
  .stations button { font-size:13px; padding:4px; gap:3px; justify-content:center }
  .stations button[aria-pressed=true] { border:0; box-shadow:inset 0 -2px var(--sea) }
  .stations button span,.readout .small,.readout h2 { display:none }
  .readout { padding:12px; display:grid; grid-template-columns:1fr 1fr; column-gap:17px; row-gap:6px }
  .chart { grid-row:2/4; margin:0; padding:0; border:none }
  .tip,.compare { grid-column:1/-1; min-height:0; font-size:12px }
  .compare { margin-top:0; justify-content:flex-start }
  .pair + .pair { margin-top:0 }
  .pair,.chart label { font-size:12px; gap:3px }
  .chart canvas { height:34px; margin-top:2px }
  output { font-size:13px }
  .controls { grid-template-columns:1.2fr 1fr; gap:10px; padding-top:0; border:0 }
  .filters { grid-column:1/-1 }
  .legend { font-size:11px }
}
`;
