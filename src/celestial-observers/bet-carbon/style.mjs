export const styles=`
:host{--warm:#ffca82;--ice:#99dcff;--edge:clamp(22px,3vw,64px);position:absolute;inset:0;display:block;
color:#f6f8fc;user-select:none;font:15px/1.55 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;letter-spacing:.05em}
*{box-sizing:border-box}
[hidden]{display:none!important}
canvas,.hud{position:absolute;inset:0;width:100%;height:100%}
canvas{touch-action:none;cursor:grab;outline:0}
canvas:active{cursor:grabbing}
.hud{pointer-events:none;background:linear-gradient(#020610b3,transparent 14%,transparent 72%,#020610da);
display:flex;flex-direction:column;justify-content:space-between;padding:max(env(safe-area-inset-top),24px) var(--edge) max(env(safe-area-inset-bottom),26px)}
button,.article{pointer-events:auto}
button{font:inherit;font-size:14px;letter-spacing:.08em;line-height:1.2;border:0;border-radius:3px;background:transparent;
color:#e0e7ef;min-width:44px;min-height:44px;cursor:pointer;touch-action:manipulation;padding:0 13px;text-shadow:0 1px 4px #000}
button:hover{color:white;background:#ffffff21}
button:focus-visible,a:focus-visible{outline:2px solid var(--ice);outline-offset:2px}
button:disabled{opacity:.42;cursor:auto}
header,footer,.brand,nav,.title,.bar,.zoom,.controls,.measure{display:flex;align-items:center}
header,footer,.measure{justify-content:space-between;gap:16px}
.brand{gap:15px}
svg{color:var(--warm);width:36px;height:42px;flex:none}
h1,h2,p{margin:0;text-shadow:0 1px 12px #000}
h1{font-size:19px;letter-spacing:.18em;font-weight:500}
small,.seq,.scale{font:12px/1.5 ui-monospace,monospace;letter-spacing:.12em}
small{color:#d4dce8}
nav,.bar,.zoom{border:1px solid #bbd4ec42;border-radius:6px;background:#040b17a6;backdrop-filter:blur(10px);gap:2px;padding:2px}
nav button:last-child{border-left:1px solid #ffffff26}
footer{align-items:end}
.title{gap:16px;margin-bottom:6px}
h2{font-size:clamp(21px,2vw,38px);font-weight:500;letter-spacing:.13em}
.seq{color:var(--warm);border-left:2px solid;padding-left:10px;white-space:nowrap}
.readout{max-width:39vw}
.readout p{color:#d7e0ec;font-size:14px;line-height:1.75}
.controls{flex-direction:column;align-items:end;gap:11px}
.measure{width:100%}
.bar button[aria-pressed=true]{color:var(--warm);background:#e5aa5826;box-shadow:inset 0 -2px var(--warm)}
.lens button[aria-pressed=true]{color:var(--ice);background:#8ed2ff21;box-shadow:inset 0 -2px var(--ice)}
.scale{color:#bfd0e1;text-shadow:0 1px 4px black}
.zoom button{font-size:15px}
.zoom .scale{min-width:50px;text-align:center}
.deck{display:flex;align-items:center;gap:12px}
.article{position:absolute;right:var(--edge);top:96px;width:min(422px,calc(100% - var(--edge)*2));
max-height:calc(100% - 114px);overflow:auto;background:#070e1af5;border:1px solid #98aaba59;border-radius:8px;
box-shadow:0 12px 40px #0006;padding:22px 24px;user-select:text;overscroll-behavior:contain}
.article h2{font-size:19px}
.article p{font-size:14px;color:#d5e3f0;margin:13px 0;line-height:1.8}
.article strong{font-weight:500;color:var(--warm);margin-right:12px}
a{color:var(--ice);text-underline-offset:4px}
.error{position:absolute;top:40%;left:12%;right:12%;line-height:2;text-align:center;background:#0a111e;padding:20px}
@media(max-width:1140px){
 footer{align-items:start;flex-direction:column}
 .readout{max-width:100%}
 .controls{flex-direction:row;justify-content:space-between;width:100%}
 .measure{width:auto}
 .measure>.scale{display:none}
 .deck{gap:10px}
 .bar button{padding:0 9px}
}
@media(max-width:875px){
 :host{--edge:14px}
 .hud{padding-top:max(env(safe-area-inset-top),12px);padding-bottom:max(env(safe-area-inset-bottom),12px)}
 .controls{flex-direction:column;align-items:start;gap:6px}
 .measure{width:100%}
 .measure>.scale{display:block}
 .deck{width:100%;justify-content:space-between}
 .bar button,.zoom button{font-size:13px;padding:0 8px}
 footer{gap:8px}
 h1{font-size:16px;letter-spacing:.06em}
 .brand{gap:6px}
 nav button{font-size:13px;padding:0 7px}
 small{font-size:10px;letter-spacing:0}
 .readout p{font-size:13px}
 svg{width:24px}
}
@media(max-width:654px){
 .controls,.deck{display:grid;grid-template-columns:1fr auto}
 .deck{display:contents}
 .measure{grid-area:2/2}
 .measure>.scale{display:none}
 .bar{justify-content:space-evenly}
 .bar button{flex:1}
 .views{grid-column:1/3}
 .lens{grid-column:1}
 .zoom .scale{display:none}
 .brand svg{display:none}
 nav button,.bar button{padding:0 4px}
 nav,.bar,.zoom{gap:0}
 nav button{font-size:12px}
 h1{font-size:15px}
 .article{top:78px;max-height:calc(100% - 92px);padding:14px}
}
@media(max-width:362px){
 :host{--edge:6px}
 .zoom button,.lens button{min-width:40px}
 header{gap:4px}
 nav button{min-width:40px;padding:0 2px}
}
@media(max-height:530px) and (min-width:655px){
 .hud{padding-block:6px}
 .readout p,.measure,.title .seq{display:none}
 .title{margin:0}
 footer{gap:4px}
 .readout h2{font-size:18px}
 .deck{flex-wrap:wrap;justify-content:start}
 .article{top:64px;max-height:calc(100% - 70px)}
}
`;
