export const styles=`
:host{display:block;container-type:inline-size;box-sizing:border-box;width:100%;height:100%;color-scheme:dark;--amber:#ffbe83;--ink:#def0f6;--dim:#98acbc;--rule:#2b3b48;--teal:#81e6de}
*{box-sizing:border-box}
section{position:relative;isolation:isolate;height:100%;overflow:auto;background:#071119;color:var(--ink);font:15px/1.5 "Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif;display:grid;grid-template-columns:minmax(0,1fr) 308px;grid-template-rows:74px minmax(500px,1fr) auto;grid-template-areas:"head head" "sky controls" "nav nav"}
h1,h2,p{margin:0}button,input{font:inherit;accent-color:var(--amber);color:inherit}
button{display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--rule);background:#0d1a25;min-height:42px;border-radius:7px;cursor:pointer;padding:7px 13px;gap:8px;white-space:nowrap}
button:hover{background:#1b3446}button:active{transform:translateY(1px)}
button[aria-pressed=true]{color:var(--amber);background:#33251e;border-color:#bd8053}
:focus-visible{outline:2px solid var(--teal);outline-offset:-2px}
header{grid-area:head;display:flex;align-items:center;gap:17px;border-bottom:1px solid var(--rule);padding:0 24px}
header svg{width:44px;height:44px;color:var(--amber)}h1{font:500 27px/1.15 system-ui;letter-spacing:.04em}header small{display:block;font-size:12px;color:var(--dim);line-height:1.65}
header .category{display:block;border-left:1px solid var(--rule);padding-left:20px;font-size:14px}
header .end{margin-left:auto}header button{min-width:74px}
main{grid-area:sky;position:relative;min-width:0;background:#07111c;overflow:hidden}
canvas{width:100%;height:100%;display:block;cursor:grab;touch-action:none}
canvas:active{cursor:grabbing}main>div{pointer-events:none;position:absolute}
.sight{inset:0;background:linear-gradient(180deg,#01071279,transparent 17%,transparent 81%,#010712ae);padding:24px 28px;display:flex;flex-direction:column;justify-content:space-between}
.sight>div{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;text-shadow:0 1px 4px #000,0 0 10px #000}
.caption{max-width:460px}.caption b{display:block;font-size:24px;font-weight:500;letter-spacing:.05em;line-height:1.65}
.caption span{font-size:13px;color:#d4e0e7}
.axis{border-left:2px solid var(--teal);padding-left:11px;font-size:12px}
.mono,.tag,output,nav span{font-family:"SFMono-Regular",Consolas,"Liberation Mono",monospace;font-variant-numeric:tabular-nums}
.mono{color:#c3d3dc;font-size:12px;letter-spacing:.035em}
.tag{font-size:11px;letter-spacing:.16em;color:var(--teal);font-weight:600}
.sight .tag{color:#fcd3ae}
.legend{color:var(--ink);font-size:12px;text-align:right;padding:5px 10px;border:1px solid #8099a36b;border-radius:5px;background:#03131d91}
.legend i{display:block;background:linear-gradient(90deg,#0e2845,#1392a2,#acc8b8,#ffaf42,#c14d29);height:5px;margin:4px 0}
.controls{grid-area:controls;background:#0b1721;padding:24px;display:flex;flex-direction:column;gap:19px;justify-content:center;border-left:1px solid var(--rule)}
.title{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.title b{font-size:15px;font-weight:500}.title output{color:var(--amber);font-size:18px}
h2{font-size:20px;font-weight:500;margin-top:3px;letter-spacing:.035em}
input[type=range]{width:100%;margin:0;display:block;height:27px;cursor:pointer}
.graph{display:block;background:linear-gradient(180deg,#071019,#101f2c);border:1px solid #293b49;border-radius:7px;padding:8px 12px}
.graph svg{display:block;width:100%;height:auto;color:var(--amber)}
.graph output{color:var(--teal);font-size:16px}.graph .line{font-size:13px;display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--rule);padding-top:8px}
.note{display:block;color:var(--dim);font-size:12px;line-height:1.7;margin-top:5px}
.modes,.actions{display:flex;justify-content:stretch;gap:6px}
.controls button{flex:1;padding:7px 8px;font-size:14px}
nav{grid-area:nav;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));padding:15px 22px;gap:9px;border-top:1px solid var(--rule)}
nav button{flex-direction:column;gap:5px;padding:10px 4px 9px;min-height:69px;text-align:center;font-size:14px}
nav span{color:var(--dim);font-size:11px;letter-spacing:.06em}
nav button[aria-pressed=true] span{color:var(--amber)}
dialog{width:min(510px,91%);background:#0c1c29;color:var(--ink);border:1px solid #4c6677;border-radius:12px;padding:24px}
dialog::backdrop{background:#030a12cd}dialog p{margin:15px 0 20px;font-size:14px;line-height:1.8}
dialog b{color:var(--amber)}dialog a{color:var(--teal)}dialog button{float:right}
@container (max-width:990px) {
 section{grid-template-columns:minmax(0,1fr) 254px;grid-template-rows:68px minmax(495px,1fr) auto}
 .controls{padding:18px;gap:14px}header{padding:0 14px;gap:11px}nav{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:10px}
 nav button{min-height:44px;flex-direction:row}nav span{font-size:10px}.sight{padding:17px}
}
@container (max-width:730px) {
 section{grid-template-areas:"head" "sky" "nav" "controls";grid-template-columns:100%;grid-template-rows:61px minmax(290px,1fr) auto auto}
 header{gap:7px;padding:0 10px}header svg{width:32px;height:32px}header .category{display:none}h1{font-size:20px}header small{font-size:10px}
 header button{min-width:auto;font-size:12px;padding:6px 9px;min-height:38px}.sight{padding:12px 13px}
 .sight .short,.controls .short,nav span,.graph svg{display:none}
 .caption b{font-size:19px}.caption span,.axis,.mono,.tag{font-size:11px}.legend{font-size:10px;padding:4px 7px}
 nav{padding:8px;gap:5px}nav button{font-size:12px;padding:6px 2px;min-height:41px}
 .controls{padding:11px 13px 16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px;border-left:0}
 .graph{grid-column:1/-1;padding:8px 10px}.graph .line{border:none;padding:0}.graph output{font-size:15px}
 .title{margin:0}.title b,.controls button{font-size:12px}.title output{font-size:14px}
 .modes,.actions{gap:4px;grid-column:1/-1}.controls button{padding:6px 3px;min-height:39px}.note{font-size:11px;margin:1px 0}
}
@container (max-width:355px){.controls{gap:9px}.controls button{font-size:11px}.modes{grid-column:1/-1}.actions{grid-column:1/-1}header svg{display:none}}
`;
