export const styles = `
:host{all:initial;color-scheme:dark}
*,*::after,*::before{box-sizing:border-box}
dialog{--gold:#f1c284;--mint:#8edadb;--quiet:#93a4ba;--line:#29303f;
display:none;color:#f1f3f6;background:#0b0f19;max-width:none;max-height:none;padding:0;border:0;
width:100vw;height:100dvh;overflow:auto;overscroll-behavior:contain;line-height:1.5;
font:15px/1.5 "Liberation Sans","Noto Sans CJK SC","Microsoft YaHei",sans-serif}
dialog[open]{display:grid;grid-template-rows:auto 1fr auto}
:host([data-embedded]){display:block;height:100%}
:host([data-embedded]) dialog{position:relative;inset:auto;width:100%;height:100%;margin:0}
dialog::backdrop{background:#04070e}
button,input{font:inherit;color:inherit;cursor:pointer}
button{background:transparent;border:1px solid var(--line);border-radius:6px;padding:9px 16px;white-space:nowrap}
button:hover{background:#1c283a;color:white}
button:focus-visible,input:focus-visible,canvas:focus-visible{outline:2px solid var(--mint);outline-offset:-3px}
h1,h2,p,figure{margin:0}
header,footer,nav,.head,.row,.switch,.values,.measure{display:flex;align-items:center;gap:12px}
header,footer{justify-content:space-between;padding:18px 3vw;background:#0d111c}
header{border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:15px}
.brand svg{width:40px;height:40px;color:var(--gold)}
h1{font-size:21px;font-weight:600;letter-spacing:.02em}
.mono,small,output,b{font:12px/1.4 "DejaVu Sans Mono",monospace;letter-spacing:.06em}
small,.mono{color:var(--quiet)}
header .mono{display:block;font-size:11px}
.exit{font-size:14px;display:flex;align-items:center;gap:18px}
.exit span{font:20px/1 "DejaVu Sans",sans-serif;color:var(--gold)}
main{display:grid;grid-template-columns:minmax(0,1fr) clamp(320px,26vw,408px);min-height:535px}
figure{position:relative;overflow:hidden;isolation:isolate;background:#030810}
canvas{display:block;position:absolute;width:100%;height:100%;touch-action:manipulation;cursor:crosshair}
.mark{position:absolute;pointer-events:none;width:29px;height:29px;border:1px solid white;border-radius:100%;transform:translate(-50%,-50%);filter:drop-shadow(0 0 3px #000)}
.mark::before,.mark::after{content:'';position:absolute;inset:50% -6px auto;height:1px;background:linear-gradient(to right,#fff 0 23%,transparent 23% 77%,#fff 77%)}
.mark::after{transform:rotate(90deg)}
.mark i{position:absolute;border-radius:100%;width:5px;height:5px;background:var(--gold);top:11px;left:11px}
.caption{isolation:isolate;position:absolute;inset:0 0 auto;padding:26px 3vw 34px;pointer-events:none;
background:linear-gradient(#040610ac,transparent);text-shadow:0 1px 8px #08101d}
.caption::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse 300px 120px at 0% 0%,#090b18ae,transparent)}
.caption small{color:var(--gold);font-size:12px;letter-spacing:.15em}
.caption h2{font-size:29px;font-weight:500;letter-spacing:.09em;margin:2px 0}
.overlay{position:absolute;bottom:0;left:0;right:0;display:flex;align-items:end;justify-content:space-between;gap:15px;
padding:36px 3vw 23px;background:linear-gradient(transparent,#030611c7);pointer-events:none}
.overlay span{font-size:13px;text-shadow:0 1px 4px #010310;color:#d5dce8}
.overlay small{color:#ddeaf5;flex:none}
aside{display:flex;flex-direction:column;justify-content:center;gap:clamp(15px,2.55vh,32px);padding:25px clamp(20px,2.3vw,40px);
border-left:1px solid var(--line);background:linear-gradient(145deg,#111928,#0d1321)}
.row,.measure,.head,.values{justify-content:space-between}
.head{color:#e2e9f3;font-weight:600}
.head small{font-size:11px;color:var(--mint)}
.switch{gap:0;border:1px solid #344051;border-radius:7px;padding:3px}
.switch button{font-size:14px;flex:1;border:none;padding:7px}
.switch button[aria-pressed=true]{color:var(--gold);background:#292933;box-shadow:0 0 0 1px #67553c}
.measure{align-items:end;gap:4px;margin-top:12px}
.measure strong{font-size:clamp(36px,3.4vw,53px);font-weight:400;line-height:1.05;font-variant-numeric:tabular-nums;letter-spacing:-.04em}
.measure strong span:last-child{font-size:22px;margin-left:3px;color:var(--mint)}
.measure em{font-size:13px;color:var(--quiet);font-style:normal}
.plot{display:block;width:100%;height:70px;overflow:visible;margin:14px 0 6px}
.values{padding-bottom:16px;border-bottom:1px solid var(--line)}
.values p{color:#a7b6cc;font-size:13px}
.values b{display:block;margin-top:3px;font-size:17px;color:#f1f3fa}
.values p:last-child{text-align:right}
.row{font-size:14px}
output{color:var(--gold);font-size:14px}
input[type=range]{display:block;width:100%;accent-color:var(--gold);margin:5px 0;height:22px}
.note{font-size:13px;color:#afbfce;line-height:1.7;min-height:44px}
.note .badge{color:var(--mint);font-weight:600;margin-right:9px}
nav{gap:6px;justify-content:center}
nav button{font:13px/1 "DejaVu Sans Mono",monospace;min-width:38px;padding:12px 8px;color:#abbad0}
nav button[aria-current=true]{color:#18150f;background:#edc58a;border-color:#edc58a;font-weight:700}
footer{border-top:1px solid var(--line)}
footer p{font-size:13px;color:var(--quiet)}
footer p span{display:block;color:#e7eaf1;font-size:14px;margin-bottom:2px}
footer>button{font-size:14px;color:#e7effb}
.fault{padding:10px;position:absolute;top:40%;text-align:center;width:100%;background:#121a29}
@media(max-width:940px){
 main{grid-template-columns:minmax(0,1fr) 285px}
 nav button{min-width:32px;padding:11px 6px}
 aside{padding:17px 16px}
 .overlay{align-items:start;flex-direction:column;gap:5px}
}
@media(max-width:760px){
 dialog[open]{display:flex;flex-direction:column}
 header{padding:10px 15px}
 .brand{gap:8px}.brand svg{width:26px}
 h1{font-size:16px}header .mono{font-size:9px}
 .exit{gap:7px;padding:9px}
 main{min-height:0;display:flex;flex-direction:column;flex:1}
 figure{flex:none;height:clamp(280px,43dvh,465px)}
 .caption{padding:14px 17px}.caption h2{font-size:21px}.caption small{font-size:10px}
 .overlay{padding:20px 16px 12px;align-items:end;flex-direction:row}
 .overlay span,.overlay small{font-size:11px}
 aside{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:12px 17px;padding:13px 17px;border:0;border-top:1px solid var(--line)}
 .head{font-size:13px}.head small{font-size:10px}
 .switch button{font-size:12px;padding:7px 3px}
 .read{grid-column:1;align-self:center}
 .measure{margin:0;flex-wrap:wrap}.measure strong{font-size:30px}
 .plot{height:44px;margin:9px 0 2px}
 .values{flex-direction:column;align-items:stretch;border:0;justify-content:center;gap:8px;padding:0}
 .values p{display:flex;justify-content:space-between;align-items:center;gap:5px;font-size:12px}
 .values b{font-size:14px}
 .row,output{font-size:12px}
 .note{grid-column:1/-1;font-size:12px;min-height:0}
 footer{display:grid;grid-template-columns:1fr auto;gap:10px;padding:10px 15px}
 nav{grid-column:1/-1;grid-row:1;gap:4px}
 nav button{flex:1;min-width:25px}
 footer>button{padding:7px 12px;font-size:12px}
 footer p,footer p span{font-size:11px;margin:0}
}
@media(max-width:375px){.brand svg,.head small{display:none}.exit{padding:6px}.measure strong{font-size:25px}aside{gap:9px}.overlay small{font-size:10px}}
`;
