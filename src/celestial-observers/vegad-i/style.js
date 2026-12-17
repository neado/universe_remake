export default `
:host{display:block;position:relative;width:100%;height:100%;container-type:size;isolation:isolate;
  font:15px/1.6 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;color:#f2f5fa;background:#060b15;
  --gold:#ffd592;--sea:#87ceca;--line:rgba(213,230,251,.22);--pad:clamp(20px,4.5cqw,84px)}
*{box-sizing:border-box}
section{position:absolute;inset:0;overflow:hidden}
canvas,.shade{position:absolute;inset:0;width:100%;height:100%;outline:none}
canvas{cursor:grab;touch-action:none}canvas:active{cursor:grabbing}
canvas:focus-visible{outline:2px solid var(--gold);outline-offset:-3px}
.shade{background:linear-gradient(90deg,rgba(3,9,21,.88),rgba(5,11,22,.60) 24%,transparent 46%),
  linear-gradient(0deg,rgba(3,9,19,.96),rgba(3,9,19,.71) 13%,transparent 30%,transparent 80%,rgba(3,9,19,.93));pointer-events:none}
header, footer, article, .zoom, .loading{position:absolute}
header,footer,.brand,.right,.meter,.zoom,.capture,.scale{display:flex;align-items:center}
header,footer{left:var(--pad);right:var(--pad);justify-content:space-between}
header{top:max(env(safe-area-inset-top),3.8cqh);gap:12px}
.brand{gap:14px}.logo{width:40px;height:40px;fill:none;stroke:var(--gold);stroke-width:1.5}
b,.mono,.micro,output{font-family:"DejaVu Sans Mono",Consolas,monospace;font-weight:400;font-variant-numeric:tabular-nums}
.brand b{font:600 19px/1.1 system-ui,sans-serif;letter-spacing:2px}.brand small{display:block;margin-top:5px;color:#bacbd8;font-size:12px;letter-spacing:2px}
.right{gap:20px}#guide{color:#d9e4ed;font-size:14px}
dialog{color:#f2f5fa;background:#0b1626;border:1px solid var(--line);width:min(480px,88vw);max-height:84vh;border-radius:16px;padding:26px}
dialog::backdrop{background:#030815ab}dialog p{font-size:14px;margin:14px 0}dialog strong{color:var(--sea)}
dialog h2{margin:0;font-size:21px}#dismiss{color:var(--gold);font-size:15px;padding:8px 0}
#again{margin-left:8px;font-size:12px;color:var(--sea);text-decoration:underline}
@container (max-width:480px){.right{gap:9px}#guide{font-size:12px}}
.micro{font-size:12px;letter-spacing:1.6px;color:var(--gold)}
button{font:inherit;cursor:pointer;color:inherit;white-space:nowrap;padding:0;background:none;border:none}
button:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:4px}
button:hover{color:var(--gold)}
.exit{padding:8px 18px;border:1px solid var(--line);border-radius:24px;background:#07122361;font-size:14px}
article{top:38%;left:var(--pad);width:min(26cqw,330px);text-shadow:0 1px 5px #050912}
h1{font-size:clamp(32px,3.62cqw,59px);font-weight:600;line-height:1.28;letter-spacing:.065em;margin:10px 0 16px}
p{margin:0;font-size:clamp(14px,1.12cqw,18px);line-height:1.86;color:#d9e2ed}
.coordinates{color:#a8bfd1;margin:18px 0 0;font-size:12px}
.exposure{margin-top:26px;width:min(25cqw,296px)}
.meter{justify-content:space-between;line-height:1.2;gap:8px}
.meter label{color:#d9e2ed;font-size:14px}.meter output{font-size:14px;color:var(--gold)}
input{width:100%;height:34px;cursor:ew-resize;accent-color:var(--gold);margin:0;background:none}
input[type=range]{appearance:none}input[type=range]::-webkit-slider-runnable-track{height:2px;background:linear-gradient(90deg,#ffdb9b,#899eac 64%,#203745)}
input[type=range]::-webkit-slider-thumb{appearance:none;background:var(--gold);margin-top:-6px;border-radius:50%;width:14px;height:14px;box-shadow:0 0 0 5px #ffdb9b23}
input[type=range]::-moz-range-track{height:2px;background:#aac2d5}
.capture{gap:15px;margin-top:5px}
#sample{background:var(--gold);color:#172033;border-radius:6px;font-size:14px;font-weight:600;padding:10px 20px}
#sample:hover{background:#ffe4b9}
#sample.done{background:var(--sea)}
#hint{font-size:12px;line-height:1.55;color:#d9e7fa;max-width:176px}
.zoom{right:var(--pad);bottom:23%;flex-direction:column;gap:3px;border:1px solid var(--line);background:#060e1b9e;border-radius:24px}
.zoom button{width:46px;height:44px;font-size:23px}.zoom output{font-size:12px}
.zoom #reset{font-size:20px;border-top:1px solid var(--line)}
footer{bottom:max(env(safe-area-inset-bottom),3.8cqh);border-top:1px solid var(--line);padding-top:16px;gap:16px}
nav{display:grid;grid-template-columns:repeat(8,minmax(55px,1fr));flex:1;gap:5px}
nav button{display:flex;justify-content:center;align-items:center;gap:9px;position:relative;color:#b8c8da;height:48px}
nav button b{font-size:12px;opacity:.77}
nav button[aria-pressed=true]{color:var(--gold);background:linear-gradient(180deg,#ffd59e1a,transparent)}
nav button[aria-pressed=true]::before{position:absolute;top:-17px;right:0;left:0;height:2px;background:var(--gold);content:''}
nav button.saved::after{content:'';height:5px;width:5px;position:absolute;bottom:0;border-radius:50%;background:var(--sea)}
.help{color:#b5c8d8;font-size:12px;line-height:1.85;letter-spacing:.7px}
#count{color:var(--sea)}
.loading{top:45%;left:50%;transform:translate(-50%,-50%);padding:16px;background:#102039;border-radius:8px}
[hidden]{display:none!important}
@container (max-width:759px) or (aspect-ratio < 1.08){
 .shade{background:linear-gradient(0deg,#040812 0%,#040812d9 28%,transparent 54%,transparent 82%,#040812cc)}
 .brand{gap:8px}.brand small,.right .micro,.coordinates,.help,nav button b{display:none}
 .brand b{font-size:15px}.logo{width:30px;height:30px}
 header{top:max(env(safe-area-inset-top),18px)}.exit{padding:6px 15px}
 article{top:auto;bottom:133px;left:var(--pad);width:calc(100% - 2 * var(--pad));pointer-events:none}
 article>*{pointer-events:auto}.micro{font-size:11px}h1{font-size:29px;margin:2px 0 6px}
 p{font-size:13px;line-height:1.7;max-width:440px}
 .exposure{margin-top:11px;width:100%;display:grid;grid-template-columns:1fr auto;gap:0 16px;align-items:center}
 .capture{display:contents}.capture>span{grid-column:1/3;min-height:18px;line-height:1.3}.meter{grid-column:1;grid-row:1}.meter output,.meter label{font-size:12px}
 input{grid-column:1}#sample{grid-column:2;grid-row:1/3;font-size:13px;padding:10px 15px}
 #hint{max-width:none}
 .zoom{bottom:auto;top:18%;right:12px}.zoom button{height:38px;width:40px}
 footer{bottom:max(env(safe-area-inset-bottom),12px);padding-top:6px}
 nav{grid-template-columns:repeat(4,1fr);gap:2px}
 nav button{height:42px;font-size:14px}nav button[aria-pressed=true]::before{top:0}
}
@container (max-height:700px) and (min-width:760px){
 article{top:26%;width:32cqw}h1{font-size:32px;margin:4px 0 8px}
 p{font-size:13px;line-height:1.6}.coordinates{display:none}.exposure{margin-top:13px;width:32cqw}
 .help{display:none}footer{padding-top:5px;bottom:10px}nav button[aria-pressed=true]::before{top:-6px}
}
@container (max-height:590px){
 h1{font-size:23px;margin:1px 0}p{font-size:12px;line-height:1.55}
 .logo,.coordinates,.help,.right .micro,.brand small{display:none}
 article{top:18%;bottom:auto;width:45%;left:var(--pad)}
 .exposure{width:100%;margin-top:6px}.zoom{top:18%;bottom:auto}
 header{top:7px}.exit{padding:5px 14px}footer{bottom:5px;padding-top:4px}
 nav{grid-template-columns:repeat(8,1fr);gap:1px}nav button{height:36px;font-size:12px}
 nav button b{display:none}nav button[aria-pressed=true]::before{top:-5px}
 #sample{padding:7px 11px}#hint{font-size:11px}
}
`;
