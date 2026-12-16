export const css=`
:host {display:block;width:100%;height:100%;color-scheme:dark;container-type:size;background:#080b17}
*{box-sizing:border-box}
main{--gold:#f5c48b;--dim:#b6b9cf;--faint:rgba(224,218,255,.21);--edge:4.1cqw;position:relative;isolation:isolate;width:100%;height:100%;overflow:hidden;color:#f8f5f0;font:15px/1.5 Inter,Arial,"Noto Sans CJK SC",sans-serif;letter-spacing:.02em}
main:before {content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(to right,rgba(5,7,18,.8),rgba(7,8,17,.42) 21%,transparent 50%),linear-gradient(0deg,rgba(4,6,16,.95),transparent 23%,transparent 85%,rgba(5,7,15,.46));z-index:-1}
canvas{width:100%;height:100%;position:absolute;inset:0;z-index:-2;cursor:grab;touch-action:none;display:block}
canvas:active{cursor:grabbing}
button{appearance:none;color:inherit;font:inherit;letter-spacing:inherit;cursor:pointer;background:transparent;border:0;padding:0;min-height:34px}
button:hover{color:var(--gold)}
button:focus-visible,input:focus-visible,canvas:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
button svg{width:17px;height:17px;vertical-align:middle;fill:none;stroke:currentColor;stroke-width:1.5}
nav,header,.row,.tools,.trace,.brand,.numbers,.level{display:flex;align-items:center}
header{position:absolute;left:var(--edge);right:var(--edge);top:4.1cqh;justify-content:space-between}
.brand{gap:13px;font-size:12px;letter-spacing:.21em;font-weight:600}
.brand svg{width:38px;stroke:var(--gold);fill:none;stroke-width:1.4}
.brand span{color:var(--dim);font-size:12px;font-weight:400;letter-spacing:.15em;border-left:1px solid var(--faint);margin-left:5px;padding-left:18px}
.close{border:1px solid #bbb7dc61;background:#0c112387;padding:6px 16px;border-radius:30px;font-size:13px}
.close svg{margin-left:14px}
article{position:absolute;left:var(--edge);width:25cqw;top:21cqh;max-width:370px;pointer-events:none}
.loc,.trace,.measure,.controls{font-family:ui-monospace,"Liberation Mono",monospace;font-variant-numeric:tabular-nums}
.loc,.trace{font-size:12px;letter-spacing:.14em;color:var(--gold)}
.loc{display:flex;align-items:center;gap:10px}
.loc:before{content:'';height:1px;width:28px;background:var(--gold)}
h1{font:normal clamp(45px,6.05cqw,104px)/1.04 Georgia,"Liberation Serif",serif;letter-spacing:-.045em;margin:.14em 0 .1em}
.meta{color:var(--dim);font-size:13px;letter-spacing:.09em}
.trace{margin-top:6.9cqh;gap:10px}
.trace i{display:block;height:1px;width:22px;background:#e5c29c80}
h2{font-size:clamp(21px,2.02cqw,35px);line-height:1.3;font-weight:500;letter-spacing:.07em;margin:10px 0}
p{margin:0;font-size:clamp(13px,1.1cqw,16px);line-height:1.85;color:#cacbdf;max-width:23em}
footer{position:absolute;left:var(--edge);right:var(--edge);bottom:4.5cqh}
.row{justify-content:space-between}
.tools{gap:20px;flex-wrap:wrap;font-size:13px}
.tools button{color:#d8d9e6}
.tools button:hover,.tools button[aria-pressed=true]{color:var(--gold)}
.tools button svg{margin-right:7px}
.level{gap:13px;font-size:13px}
input{cursor:pointer;accent-color:var(--gold);width:clamp(72px,11cqw,185px);height:5px}
.measure{min-width:4ch;text-align:right;color:var(--gold);font-size:14px}
.controls{display:flex;justify-content:space-between;align-items:center;gap:3cqw;margin-top:2.8cqh;padding-top:2.6cqh;border-top:1px solid var(--faint)}
nav{gap:12px}
.round{border:1px solid #cccbe557;height:38px;width:38px;border-radius:100%}
.numbers{gap:1cqw}
.numbers button{position:relative;min-width:34px;color:#a3aacb;font-size:13px}
.numbers button[aria-pressed=true]{color:var(--gold)}
.numbers button:after{content:'';left:12%;width:76%;height:1px;background:transparent;position:absolute;bottom:0}
.numbers button[aria-pressed=true]:after{background:var(--gold)}
.hint{color:var(--dim);font-size:12px;letter-spacing:.06em}
.extent{color:#cfd0ea;font-size:12px}
.key{display:none;gap:7px;align-items:center;font-size:12px;color:var(--dim);margin-top:14px}
.key.visible{display:flex}
.key b{width:99px;height:6px;background:linear-gradient(90deg,#153459,#4ccbc8,#ffaa4c);border-radius:10px}
@container (max-aspect-ratio: 92/100){
  main{--edge:5.5cqw}
  main:before{background:linear-gradient(0deg,#070917 1%,#070916d9 23%,transparent 40%,transparent 74%,#070917dd)}
  header{top:2.1cqh}.brand{font-size:11px;gap:8px}.brand span{display:none}.brand svg{width:30px}
  .close{font-size:12px;padding:4px 11px}.close svg{margin-left:6px}
  article{width:89cqw;max-width:none;top:0;height:100%}
  .heading{position:absolute;top:10.2cqh}
  h1{font-size:min(14cqw,7cqh);margin:0 0 .02em}
  .meta{font-size:12px}.loc{font-size:10px}
  .note{position:absolute;bottom:18.5cqh;width:100%;text-shadow:0 1px 4px #000}
  .trace{margin-top:0;font-size:10px}
  h2{font-size:21px;margin:4px 0}
  p{font-size:13px;line-height:1.6;max-width:none}
  .key{position:absolute;top:12px;right:0;margin:0}.key b{width:62px}
  .tools{gap:10px;font-size:12px}.tools button svg{margin-right:4px;width:14px}
  .measure{font-size:12px}
  footer{bottom:2.5cqh}.level{gap:4px;font-size:12px}
  .controls{margin-top:1.1cqh;padding-top:1.2cqh}
  .hint,.extent{display:none}
  .numbers{flex:1;justify-content:space-between;gap:0}
  .numbers button{font-size:12px;min-width:21px}
  nav{width:100%;gap:3cqw}
  .round{width:33px;height:33px}
}
@container (max-height:570px){
  .hint,.extent,.meta{display:none}
  article{top:17cqh;width:30cqw}
  .heading,.note{position:static}
  h1{font-size:10cqh}
  .trace{margin-top:3cqh;font-size:10px}
  h2{font-size:18px;margin:4px 0}p{font-size:12px;line-height:1.5}
  .controls{margin-top:0;padding-top:1cqh}
  footer{bottom:1.2cqh}
  .key{display:none}
  .numbers{gap:0}
}
`;
