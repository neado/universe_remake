export const styles=`
  :host{display:block;background:#020712;color:#f7faff;font-family:system-ui,"Noto Sans CJK SC",sans-serif;
    --warm:#ffda94;--frost:#b2ccdf;--hair:rgba(209,224,255,.24);--panel:rgba(8,15,27,.74)}
  *{box-sizing:border-box}
  [hidden]{display:none!important}
  .studio{position:relative;isolation:isolate;overflow:hidden;container-type:inline-size;height:100vh;
    height:100dvh;min-height:350px;--pad:clamp(20px,4vw,80px)}
  .stage,.shade,canvas{position:absolute;inset:0;width:100%;height:100%}
  .stage{touch-action:none;outline:none;cursor:grab}
  .stage:active{cursor:grabbing}
  .shade{pointer-events:none;background:
    linear-gradient(180deg,rgba(3,7,14,.83),transparent 16%,transparent 65%,rgba(1,7,16,.36) 78%,rgba(2,7,15,.96)),
    radial-gradient(ellipse 48% 36% at left bottom,rgba(3,7,16,.95) 24%,transparent 100%)}
  header,.actions,.legend,.navigation,aside,.error{position:absolute;z-index:1}
  header,.actions{left:var(--pad);right:var(--pad);display:flex;align-items:center;justify-content:space-between}
  header{top:clamp(15px,3.7vh,40px)}
  .identity,.top,.buttons,.zoom,button,.serial{display:flex;align-items:center}
  button{color:inherit;background:transparent;font:inherit;font-size:14px;justify-content:center;gap:9px;
    border:none;letter-spacing:.04em;cursor:pointer;min-height:41px;white-space:nowrap}
  button:disabled{opacity:.82;cursor:progress}
  button:focus-visible{outline:2px solid var(--warm);outline-offset:3px}
  button:hover{color:var(--warm)}
  svg{width:20px;height:20px;display:block;flex-shrink:0}
  .identity{gap:15px;white-space:nowrap}
  .identity svg{color:var(--warm);width:35px;height:35px}
  .word{font-size:16px;font-weight:580;letter-spacing:.24em}
  .body{font-size:16px;border-left:1px solid var(--hair);padding-left:23px;margin-left:6px;letter-spacing:.095em}
  .status{color:#b5cedf;font-size:12px;letter-spacing:.09em}
  .top{gap:12px}
  .top .exit,.buttons>button,.zoom{background:var(--panel);border:1px solid var(--hair);border-radius:6px}
  .top .exit{padding:0 17px;margin-left:4px}
  .info,.clean{color:#d5e0ef;min-width:40px;padding:4px;justify-content:center}
  .legend,.navigation{bottom:clamp(96px,13.5vh,140px);text-shadow:0 2px 12px #000}
  .legend{left:var(--pad);pointer-events:none;max-width:48%}
  .serial{gap:15px;font-size:12px;letter-spacing:.19em;color:var(--warm)}
  .serial i{width:36px;height:1px;background:currentColor}
  .serial b{font-size:14px;font-weight:500;font-variant-numeric:tabular-nums}
  h1{font-size:clamp(30px,3.08vw,62px);font-weight:600;letter-spacing:.085em;line-height:1.25;margin:13px 0 12px}
  p{margin:0;font-size:15px;line-height:1.7;letter-spacing:.045em;color:#d8e6f3}
  .navigation{right:var(--pad);text-align:right}
  .telemetry{color:#c2d5e7;font-size:13px;white-space:pre;font-variant-numeric:tabular-nums;
    letter-spacing:.08em;margin-bottom:16px}
  .buttons{gap:10px}
  .buttons>button{padding:0 16px;min-width:126px}
  .buttons .orbit{background:var(--warm);color:#201808;border-color:var(--warm);font-weight:550}
  .buttons .orbit:hover{background:#ffe5b8}
  .orbit[aria-pressed=true]{background:#feebc7}
  .zoom button{min-height:39px;padding:0 8px;font-size:13px;font-variant-numeric:tabular-nums}
  .zoom svg{width:17px}
  .actions{bottom:clamp(12px,2.55vh,32px);border-top:1px solid var(--hair)}
  .actions button{position:relative;padding:17px 2px 6px;flex:1 1 0;font-size:15px;color:#c3cfe0;gap:10px;
    min-width:0;line-height:1.5}
  .actions button span{font-size:11px;letter-spacing:.1em;color:#91a0b2}
  .actions button[aria-pressed=true],.actions button:hover,.actions button[aria-pressed=true] span{color:var(--warm)}
  .actions button[aria-pressed=true]::before{content:"";position:absolute;top:-1px;left:14%;right:14%;height:2px;
    background:var(--warm);box-shadow:0 0 13px #ffd07899}
  aside{right:var(--pad);top:clamp(72px,10vh,97px);max-width:min(390px,92%);padding:23px;
    background:rgba(5,13,26,.96);border:1px solid var(--hair);border-radius:8px;max-height:70%;overflow:auto;z-index:3}
  h2{margin:0;font-size:20px;font-weight:550;letter-spacing:.08em}
  h2 small{font-size:11px;color:var(--frost);margin-left:8px}
  aside p{margin-top:13px;font-size:14px}
  aside strong{color:var(--warm);font-weight:500;margin-right:12px}
  hr{border:none;border-top:1px solid var(--hair);margin:16px 0 0}
  .error{left:10%;top:38%;background:#09101e;color:#ffb898;padding:22px;max-width:76%;overflow-wrap:anywhere}
  .pure .legend,.pure .navigation,.pure nav,.pure .identity,.pure .info,.pure .exit,.pure .shade{display:none}
  .pure header{left:auto}
  .pure .clean{color:rgba(220,237,255,.42)}
  .pure .clean:hover{color:white}
  @container(max-width:920px){
    .word,.info span{display:none}
    .identity{gap:10px}.body{border:0;padding:0;margin:0}
    .actions button{font-size:14px;gap:5px}
    .legend p{font-size:13px}.legend{max-width:44%}
    .buttons>button{min-width:auto;padding:0 12px}
    .buttons>button svg{display:none}
  }
  @container(max-width:690px){
    .studio>*{--pad:15px}
    .top{gap:1px}.top .exit{padding:0 10px;min-width:40px}.exit span{display:none}
    .identity svg{width:27px;height:27px}.identity{gap:7px}.status{font-size:11px}
    .legend{max-width:92%;bottom:144px}.serial{font-size:11px}
    .legend h1{font-size:26px;margin:8px 0 5px}
    .navigation{left:var(--pad);right:var(--pad);bottom:78px}
    .buttons{justify-content:space-between;gap:5px}
    .buttons>button{padding:0 7px;min-width:0;font-size:13px;flex:1}
    .zoom button{padding:0 5px}.telemetry{display:none}
    .actions button{flex-direction:column;gap:2px;padding:7px 0 0;font-size:13px}
    .actions button span{font-size:10px}.actions{bottom:10px}
    .shade{background:linear-gradient(180deg,rgba(2,7,16,.86),transparent 22%,transparent 58%,rgba(2,7,16,.95) 90%)}
  }
  @media(max-height:590px){
    .legend p,.telemetry,.serial,.status{display:none}
    .legend,.navigation{bottom:69px}.legend h1{margin:0;font-size:24px}
    .actions button{font-size:13px;padding:7px 1px 0}.actions{bottom:6px}header{top:9px}
    .navigation{left:auto}.buttons{gap:4px}
    .buttons>button{padding:0 6px;font-size:12px;min-width:auto}
    .buttons>button svg{display:none}
    .zoom button{padding:0 4px}.zoom svg{width:16px}
    .navigation .buttons button{min-height:34px}
  }
  @media(max-height:590px) and (max-width:430px){.legend{bottom:116px}.navigation{left:var(--pad)}}
`;
