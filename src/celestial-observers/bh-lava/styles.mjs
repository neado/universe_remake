export const style=`
:host{all:initial;display:block;width:100%;height:100%;container-type:inline-size;background:#070b12;color:#f9f6f2;font:14px/1.45 "DejaVu Sans","Noto Sans CJK SC",sans-serif;--amber:#ffab73;--ice:#95e3e0}
*{box-sizing:border-box}
[hidden]{display:none!important}
section{display:flex;flex-direction:column;height:100%;overflow:auto}
main{flex:1;position:relative;min-height:370px;overflow:hidden;isolation:isolate}
canvas{display:block;position:absolute;width:100%;height:100%;cursor:crosshair;touch-action:none}
.leftBand{pointer-events:none;clip-path:inset(0 calc(100% - var(--split,50%)) 0 0)}
.split{position:absolute;inset:0;pointer-events:none}
.hair{position:absolute;inset:0 auto 0 var(--split,50%);width:1px;background:#ffffff87}
.split label{display:flex;align-items:center;gap:12px;position:absolute;bottom:5%;left:50%;transform:translateX(-50%);pointer-events:auto;background:#080d16dd;padding:0 10px;white-space:nowrap}
.split span:first-child{color:var(--amber)}
.split span:last-child{color:var(--ice)}
.legend[data-band="3"] i{height:16px;background:linear-gradient(to right,#080819,#2d154f,#88266b,#e8483b,#ffaf3a,#fffdb9) 0 0 / 100% 48% no-repeat,linear-gradient(to right,#040b1c,#0d2e5f,#0c7e9d,#20bdae,#c3e4a7,#ffffef) 0 100% / 100% 48% no-repeat}
canvas:focus-visible{outline:1px solid #ffb37a66;outline-offset:-2px}
header{position:absolute;inset:0 0 auto;display:flex;align-items:flex-start;justify-content:space-between;padding:31px 3.35%;background:linear-gradient(#020710da,transparent);pointer-events:none}
small,.view,.tag,.legend,label,em,.area,output,#delta,.probe span{font:12px/1.5 "DejaVu Sans Mono","Noto Sans CJK SC",monospace}
small,label{display:block;color:#b2bdc9;letter-spacing:1px}
header small{color:#ffd2aa;letter-spacing:2px}
b{display:inline-block;height:7px;width:7px;border-radius:50%;background:var(--amber);box-shadow:0 0 15px #ff7f2c}
h1{font-size:30px;font-weight:600;letter-spacing:3px;margin:8px 0 5px}
.tag{color:#c7d1dc;letter-spacing:1px}
.actions{pointer-events:auto;display:flex;gap:8px}
button{background:#0a101bd9;border:1px solid #43505e;color:#e0e6ed;cursor:pointer;font:inherit;white-space:nowrap;border-radius:5px;padding:9px 15px}
button:hover,button[aria-expanded=true]{border-color:var(--amber);color:white}
button:focus-visible,input:focus-visible{outline:2px solid white;outline-offset:2px}
button[aria-pressed=true]{background:#3a261f;border-color:#cf8553;color:#ffd9b7}
aside{position:absolute;right:3.35%;top:86px;z-index:3;width:min(375px,92%);max-height:calc(100% - 112px);overflow:auto;padding:20px;background:#071021f5;border:1px solid #485969;border-radius:8px;line-height:1.7}
aside p{color:#ced5de;margin:10px 0 0}
aside strong{color:var(--amber)}
article{position:absolute;bottom:5%;left:3.35%;padding:17px 19px;width:254px;background:#070b12e0;border-left:2px solid #eba36b;box-shadow:0 10px 35px #02091377}
.band,.area,.view,.legend{display:flex;justify-content:space-between;align-items:center;gap:10px}
.band{font:14px "DejaVu Sans Mono",monospace;margin:12px 0;color:var(--amber)}
.band:nth-of-type(2){color:var(--ice)}
.band strong{font-size:22px;font-weight:400}
.area{padding-top:9px;border-top:1px solid #314052;color:#c9ced5}
.area output{font-size:15px}
#pin{margin-top:12px;padding:6px 9px;font-size:12px}
#delta:not(:empty){display:block;font-size:11px;color:#e7f4ff;margin-top:6px}
.view,.legend{position:absolute;right:3.35%;bottom:5%;padding:7px 12px;color:#dee5ed;background:#080d16c4;gap:19px;letter-spacing:1px;pointer-events:none}
#zoom{color:var(--amber)}
.legend{bottom:calc(5% + 42px);gap:8px;font-size:11px}
.legend i{width:112px;height:7px;background:linear-gradient(to right,#080819,#2d154f,#88266b,#e8483b,#ffaf3a,#fffdb9)}
.legend[data-band="2"] i{background:linear-gradient(to right,#040b1c,#0d2e5f,#0c7e9d,#20bdae,#c3e4a7,#ffffef)}
.spot{position:absolute;transform:translate(-50%,-50%);pointer-events:none;border:1.5px solid white;border-radius:50%;box-shadow:0 0 3px black,inset 0 0 3px black}
.spot::before,.spot::after{position:absolute;content:"";left:50%;top:50%;transform:translate(-50%,-50%);background:white;width:11px;height:1px;box-shadow:0 0 2px #090d15}
.spot::after{height:11px;width:1px}
footer{border-top:1px solid #35404b;display:grid;grid-template-columns:2.38fr 1.31fr 1fr;gap:3%;align-items:center;padding:22px 3.35% 25px;background:#090f19}
nav{display:flex;gap:6px;margin-top:10px}
nav button{flex:1;padding:10px 5px}
em{color:#97a9ba;margin-right:6px;font-size:10px}
[aria-pressed=true] em{color:var(--amber)}
.probe span{color:#b7c3cf;font-size:11px}
input{accent-color:var(--amber);display:block;width:100%;margin:11px 0;cursor:pointer}
#size{float:right;color:var(--amber)}
@container(max-width:1280px){
  footer{gap:2.4%;grid-template-columns:1.67fr 1.15fr 1fr}
  em{display:none}
  nav button{font-size:13px}
  article{width:215px;padding:12px}
  .band strong{font-size:18px}
}
@container(max-width:960px){
  .split label{bottom:auto;top:110px}
  footer{grid-template-columns:1fr 1fr;gap:12px}
  .stations{grid-column:1/-1}
  .stations small,.modes small,.probe span{display:none}
  nav{margin-top:0}
  .probe input{margin:6px 0}
  article{width:176px}
  article small{display:none}
  .band{font-size:12px;margin:4px 0}
  .band strong{font-size:15px}
}
@container(max-width:680px){
  .stations nav{display:grid;grid-template-columns:repeat(4,1fr)}
  .split label{top:92px;gap:5px}
  main{min-height:530px}
  header{padding:17px 3.35%}
  header small{letter-spacing:.5px;font-size:10px}
  h1{font-size:19px;margin:5px 0}
  button{font-size:12px;padding:8px}
  .actions{gap:4px}
  article{bottom:12px;width:180px;padding:8px 10px}
  .band{margin:0 0 3px}
  .area{padding-top:4px}
  #pin{margin-top:4px;padding:4px 7px}
  .view,.legend{right:2%;gap:4px;letter-spacing:0;font-size:10px;bottom:12px;padding:4px;flex-direction:column}
  .legend{bottom:66px}
  .legend i{width:70px}
  footer{display:flex;flex-direction:column;align-items:stretch;gap:9px;padding:13px}
  nav{gap:4px}
  nav button{font-size:12px;padding:9px 4px}
}
`;
