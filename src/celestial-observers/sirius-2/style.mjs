export const style = `
:host{display:block;isolation:isolate;color-scheme:dark;--paper:#f6f4ef;--acid:#ffcf85;--dim:#b8c4d3;--edge:rgba(208,222,240,.27);font:15px/1.6 "Noto Sans CJK SC",system-ui,sans-serif;color:var(--paper)}
*{box-sizing:border-box}p,h2{margin:0}
main{position:relative;height:100dvh;min-height:550px;overflow:hidden;background:#050814;--margin:4.15%}
canvas,.shade{position:absolute;inset:0;width:100%;height:100%;display:block}
canvas{outline:none;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
.shade{pointer-events:none;background:linear-gradient(90deg,#02061794,transparent 40%),linear-gradient(#03081777,transparent 12%,transparent 84%,#030814df)}
header,footer{position:absolute;left:var(--margin);right:var(--margin)}
header,.brand,.toolbar,.actions,.solar,.bottombar,button,.slug,.telemetry{display:flex;align-items:center}
header,.bottombar{justify-content:space-between;gap:12px}
header{top:3.8%}
.brand{font:600 15px ui-sans-serif,system-ui,sans-serif;letter-spacing:.24em;gap:15px}
.brand span{font:400 13px "Noto Sans CJK SC",sans-serif;color:var(--dim);letter-spacing:.14em;padding-left:17px;border-left:1px solid var(--edge)}
.brand svg,.slug{color:var(--acid)}
.toolbar,.actions,.solar{gap:12px}
button{font:inherit;font-size:14px;letter-spacing:.04em;justify-content:center;gap:10px;background:#080f1db3;color:inherit;border:1px solid var(--edge);border-radius:5px;cursor:pointer;min-height:42px;padding:0 16px}
button:hover{background:#162136;color:var(--acid)}button:focus-visible,input:focus-visible{outline:2px solid var(--acid);outline-offset:3px}
kbd{font:11px monospace;color:var(--dim)}
.clean{padding:0;width:44px}
aside{position:absolute;left:var(--margin);width:min(29%,390px);top:48%;transform:translateY(-50%);text-shadow:0 2px 12px #030609,0 1px 4px #030609}
.slug{font:600 13px ui-sans-serif,system-ui,sans-serif;letter-spacing:.18em;gap:13px}
.slug span{font:500 14px "Noto Sans CJK SC",sans-serif;letter-spacing:.09em}
.slug i{display:inline-block;width:47px;height:1px;background:linear-gradient(90deg,#ffcf85,#ffcf8566)}
h2{font-size:clamp(38px,3.7vw,66px);line-height:1.26;margin:14px 0 20px;font-weight:700;letter-spacing:.055em}
.caption{line-height:1.8;letter-spacing:.05em;font-size:clamp(14px,1.04vw,17px);max-width:18em;color:#dfe4ee}
.actions{margin-top:30px}
.actions button{min-height:46px;padding-inline:21px}
.motion{background:var(--acid);border-color:transparent;color:#1a1723;font-weight:600}
.motion:hover{background:#ffe1b4;color:#1a1723}
.motion[aria-pressed="true"]{background:#a3eee6}
.solar{margin-top:18px;width:248px;color:var(--dim);font-size:13px}
.solar output{font:13px ui-monospace,monospace;min-width:36px;color:var(--paper)}
input{margin:0;accent-color:var(--acid);cursor:pointer;width:132px;max-width:54%;height:30px}
.scale{margin-top:18px;width:230px;max-width:85%}
.scale i{display:block;height:5px;border-radius:3px;background:linear-gradient(90deg,#051225,#078c8f,#f4ca81,#c7493b)}
.scale[data-band="2"] i{background:linear-gradient(90deg,#060a1c,#541869,#ed4a2d,#fff7a8)}
.scale div{display:flex;justify-content:space-between;margin-top:2px;font-size:11px}
.telemetry{position:absolute;right:var(--margin);gap:16px;bottom:17.7%;font:12px ui-monospace,monospace;color:#dde4ee;letter-spacing:.1em;text-shadow:0 1px 4px #000}
.zoom{border-left:1px solid var(--edge);padding-left:16px}
footer{bottom:3%}
nav{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));border-top:1px solid var(--edge);background:#060f1a66}
nav button{padding:4px 0;border:0;border-top:2px solid transparent;border-radius:0;margin-top:-1px;height:clamp(40px,7vh,66px);font-size:clamp(12px,1.04vw,16px);background:transparent}
nav span{color:#8e9cb3;font:12px ui-monospace,monospace}
nav button[aria-pressed=true]{color:var(--acid);border-color:var(--acid);background:linear-gradient(#fbb86623,transparent)}
nav button[aria-pressed=true] span{color:inherit}
.bottombar{font-size:12px;color:var(--dim);letter-spacing:.04em;margin-top:8px}
.band{color:var(--acid)}
.error{position:absolute;top:39%;right:10%;padding:15px;border:1px solid #8c6463;background:#150c14;max-width:70%;z-index:3}
.quiet>:not(canvas){display:none}
@media(max-width:1000px){
nav button{gap:5px}nav span{font-size:10px}
.brand span,.hint,kbd{display:none}
.actions{gap:8px}.actions button{padding:0 13px}
.solar{max-width:100%;gap:7px}
}
@media(max-aspect-ratio:118/100){
main{min-height:710px}
header{top:2.6%}.brand{font-size:12px;gap:9px}
.brand svg{width:23px}.toolbar{gap:7px}.exit{padding:0 9px;font-size:12px;gap:5px}.clean{width:36px}
aside{top:auto;transform:none;bottom:190px;width:calc(100% - 2*var(--margin))}
.shade{background:linear-gradient(#0308177a,transparent 13%,transparent 49%,#020511d9 69%,#020715f5 100%)}
.slug{font-size:11px}.slug span{font-size:12px}
h2{font-size:30px;margin:6px 0 8px}.caption{font-size:13px;max-width:none;line-height:1.55;max-height:3.1em}
.scale{position:absolute;right:0;top:15px;width:32%}
.actions{margin-top:11px}.actions button{font-size:12px;min-height:38px;padding:0 10px;gap:5px}
.solar{position:absolute;right:0;bottom:2px;margin:0;width:44%;justify-content:flex-end;gap:5px;font-size:12px;white-space:nowrap}
input{width:44%}.solar output{font-size:11px;min-width:27px}
.telemetry{top:10%;bottom:auto;left:var(--margin);right:auto;font-size:10px}
footer{bottom:2.4%}nav{grid-template-columns:repeat(4,1fr);gap:2px}
nav button{min-height:41px;height:44px;font-size:13px;gap:5px}nav span{display:none}
.bottombar{font-size:10px;flex-wrap:wrap;gap:4px 10px}
}
@media(max-width:380px){.brand{font-size:10px}.toolbar{gap:4px}.solar label{display:none}.solar input{width:66%}.actions button{padding-inline:8px}}
@media(min-aspect-ratio:118/100) and (max-height:650px){
  header{top:2.8%}footer{bottom:1.5%}.actions{margin-top:14px}
  .caption{font-size:13px}.bottombar{margin-top:3px}
  h2{font-size:34px;margin:9px 0 12px}.telemetry{font-size:11px}
}
`;
