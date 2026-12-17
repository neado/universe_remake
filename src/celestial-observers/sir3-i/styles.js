// Embedded styles are scoped by the observer's ShadowRoot.
export const styles = `
:host{display:block;width:100%;height:100%;contain:layout style;container-type:size;--gold:#ffd99b;--light:#f2f6f8;color:var(--light);font-family:system-ui,"Noto Sans CJK SC",sans-serif}
*{box-sizing:border-box}
[hidden]{display:none!important}
p,h1,h2{margin:0}
.frame{position:relative;width:100%;height:100%;isolation:isolate;overflow:hidden;background:#03070d;--edge:clamp(18px,4.2cqw,76px);--bottom:clamp(82px,12cqh,123px)}
canvas,.fade{display:block;position:absolute;inset:0;width:100%;height:100%;z-index:-1}
canvas{touch-action:none;outline:none}
[data-state=observing] canvas{cursor:grab}
canvas:active{cursor:grabbing}
.fade{pointer-events:none;background:linear-gradient(180deg,#010712a1 0%,transparent 13%,transparent 61%,#010611c2 88%,#030813fb 100%),radial-gradient(ellipse at 17% 88%,#0009198a,transparent 35%)}
[data-clean=true] :is(.fade,header,.observe){display:none}
header{position:absolute;top:clamp(18px,3.8cqh,45px);left:var(--edge);right:var(--edge);display:flex;align-items:center;justify-content:space-between;gap:16px;pointer-events:none}
.identity{display:flex;align-items:center;gap:15px;font:600 16px/1.2 system-ui,sans-serif;letter-spacing:.24em;text-shadow:0 1px 5px #000}
.identity i{display:block;width:22px;height:22px;border-radius:50%;box-shadow:inset 6px -2px 0 var(--gold);border:1px solid #ffd99b77;transform:rotate(32deg)}
.identity span{font-size:12px;font-weight:400;letter-spacing:.16em;padding-left:16px;border-left:1px solid #ffffff60}
.right,.controls{display:flex;align-items:center;gap:8px;pointer-events:auto}
button{display:inline-flex;align-items:center;justify-content:center;gap:11px;min-height:40px;min-width:40px;color:#f3f5fa;font:500 14px/1 system-ui,"Noto Sans CJK SC",sans-serif;background:#030b18ae;border:1px solid #d8ebff4d;cursor:pointer;padding:9px 14px;border-radius:5px;white-space:nowrap}
button:disabled{opacity:.5}
button:is(:hover,:focus-visible){color:var(--gold);background:#121f2fce}
button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
kbd{color:#b4c7df;font:12px ui-monospace,monospace}
main,.readout,.lens{position:absolute;bottom:var(--bottom);left:var(--edge);text-shadow:0 2px 7px #020918}
main{bottom:13%}
.index{display:flex;align-items:center;gap:9px;font:500 12px/1.4 ui-monospace,"Noto Sans CJK SC",monospace;letter-spacing:.1em;color:var(--gold);margin-bottom:11px}
.index:before{content:"";height:1px;width:25px;background:var(--gold)}
h1,h2{font:600 clamp(26px,3cqw,54px)/1.23 system-ui,sans-serif;margin:0 0 11px;letter-spacing:.04em}
h1{font-size:clamp(38px,4.5cqw,86px)}
main p,.detail{font-size:clamp(13px,1.1cqw,17px);color:#e0eaf4;line-height:1.65}
main p{margin-bottom:22px}
.start{padding:15px 24px;color:#131820;background:var(--gold);border-color:transparent;font-weight:600}
.start span{font-size:18px}
.readout{pointer-events:none;max-width:min(51%,630px);bottom:calc(var(--bottom) + 3.6cqh)}
.lens{left:auto;right:var(--edge);bottom:calc(var(--bottom) + 3.6cqh);text-align:right}
.pose{font:13px/1.5 ui-monospace,monospace;letter-spacing:.08em;color:#dce9f5;margin-bottom:11px;pointer-events:none}
.controls{gap:0}
.controls button{border-radius:0}
.controls [data-zoom]{font-size:20px}
.controls [data-zoom="-1"]{border-radius:5px 0 0 5px}
.controls [data-zoom="1"]{border-radius:0 5px 5px 0}
.controls .reset{width:74px;border-inline:0;font:500 14px system-ui,"Noto Sans CJK SC",sans-serif;font-variant-numeric:tabular-nums}
.controls .map{margin-right:10px;border-radius:5px}
.map[aria-pressed=true]{color:var(--gold);border-color:#ffda9577;background:#2b2622db}
.legend{position:absolute;top:clamp(79px,10cqh,103px);left:var(--edge);display:flex;align-items:center;gap:7px;font-size:12px;color:#fff;background:#050c16be;padding:7px 10px;border-radius:3px}
.legend i{width:82px;height:6px;background:linear-gradient(90deg,#082147,#45bfcf,#ff942a)}
footer{position:absolute;bottom:2.6cqh;left:var(--edge);right:var(--edge);height:calc(var(--bottom) - 2.6cqh);display:grid;align-content:space-between}
nav{display:grid;grid-template-columns:44px repeat(8,minmax(0,1fr)) 44px}
nav button{font-size:14px;min-width:0;border:0;border-radius:0;border-top:1px solid #c5d6e24a;background:transparent;color:#d7dfeb;gap:9px;padding:13px 0 11px}
nav button[aria-pressed=true]{color:var(--gold);border-color:var(--gold);background:linear-gradient(#ffd99b1c,#ffd99b00)}
nav button small{font:12px/1 ui-monospace,monospace;opacity:.72}
nav [data-step]{font-size:19px;padding-block:7px}
.footnotes{display:flex;align-items:center;justify-content:space-between;color:#adbccf;font-size:12px;letter-spacing:.04em}
[role=alert]{position:absolute;left:5%;right:5%;top:21%;color:#fff;background:#511414;padding:13px}
.sr{position:absolute;clip-path:inset(50%);overflow:hidden;width:1px;height:1px;white-space:nowrap}
@container (width<850px){
  .identity span,nav small,kbd{display:none}
  .identity{gap:9px;font-size:14px}
  .right button,.controls button{font-size:13px;padding:9px 10px}
}
@container (width<640px){
  .frame{--edge:18px;--bottom:132px}
  .fade{background:linear-gradient(180deg,#030715be,transparent 14%,transparent 45%,#020914d7 71%,#030714 100%)}
  h2{font-size:24px;margin-bottom:5px}
  .index{margin-bottom:6px;font-size:10px}
  .detail{font-size:12px;line-height:1.55}
  .readout{max-width:none;right:var(--edge);bottom:calc(var(--bottom) + 84px)}
  .lens{display:flex;flex-direction:column;align-items:flex-start;left:var(--edge);bottom:calc(var(--bottom) + 9px)}
  .pose{font-size:10px;margin-bottom:4px}
  .controls{width:100%}
  .controls button{min-height:42px}
  .controls .map{margin-right:auto}
  footer{bottom:15px;height:calc(var(--bottom) - 15px)}
  nav{grid-template-columns:repeat(4,minmax(0,1fr))}
  nav [data-step]{display:none}
  nav button{padding-block:11px;font-size:13px;min-height:42px}
  .footnotes{font-size:10px;letter-spacing:0}
  .footnotes span:last-child{display:none}
  .legend{top:74px}
}
@container (height<630px){
  .frame{--bottom:75px}
  header{top:11px}
  .detail,.index,.pose,.footnotes{display:none}
  .readout,.lens{bottom:var(--bottom)}
  h2{font-size:22px}
  footer{bottom:9px;height:auto}
  .legend{top:56px}
  nav{grid-template-columns:repeat(8,minmax(0,1fr))}
  nav [data-step]{display:none}
  nav button{font-size:12px}
}
@container (height<630px) and (width<640px){
  .readout{bottom:112px}
  .lens{bottom:60px}
  .legend{font-size:10px}
  .controls button{min-height:36px}
}
`;
