export const styles = `
  :host{display:block;color:#ecf4fb;background:#0a111c;color-scheme:dark;font-family:system-ui,"PingFang SC","Microsoft Yahei",sans-serif;text-rendering:optimizeLegibility;--muted:#9aaec4;--edge:#27384d;--cyan:#97e9e0;--mono:ui-monospace,"Cascadia Mono",monospace}
  *{box-sizing:border-box}
  .studio{margin:auto;padding:24px 38px 18px;max-width:1220px}
  header,.hero,.notes,footer{display:flex;align-items:center;justify-content:space-between;gap:16px}
  header{border-bottom:1px solid var(--edge);padding-bottom:14px}
  .wordmark{display:flex;align-items:center;gap:12px;font:700 13px/1.05 var(--mono);letter-spacing:.2em}
  .wordmark small{display:block;font:500 9px/1.8 var(--mono);color:var(--muted);letter-spacing:.16em}
  .mark{font-size:22px;color:var(--cyan);line-height:1}
  b{color:var(--cyan)}
  .crumb,.mode,.eyebrow,.scope,.angles,.heading span,footer{font:500 10px/1.4 var(--mono);letter-spacing:.1em;color:var(--muted)}
  .mode,.scope{display:flex;align-items:center;gap:7px;color:var(--cyan);white-space:nowrap}
  i{display:inline-block;background:#86e4d1;border-radius:50%;width:7px;height:7px;box-shadow:0 0 8px #4de1c488}
  .hero{padding:18px 0}
  h1{font-size:clamp(30px,4.5vw,56px);font-weight:690;line-height:1.13;margin:3px 0 6px;letter-spacing:-.05em}
  h1 span{font:600 clamp(11px,2vw,21px)/1 var(--mono);letter-spacing:.13em;margin-left:13px;color:#a0b8d6;white-space:nowrap}
  p{margin:0;color:var(--muted);font-size:13px;line-height:1.55}
  .fact{font:500 11px/1.25 var(--mono);display:grid;gap:4px;border-left:1px solid var(--edge);padding-left:17px;color:var(--muted)}
  .fact strong{font-size:clamp(17px,3vw,29px);color:#deedfa;white-space:nowrap}
  .fact small{font-size:.55em}
  .stage{aspect-ratio:2.23;position:relative;border:1px solid #4c6079;isolation:isolate;touch-action:none;cursor:grab;background:#040813;overflow:hidden}
  .stage:active{cursor:grabbing}
  canvas{display:block;width:100%;height:100%;position:absolute;inset:0}
  .ticks{position:absolute;pointer-events:none;width:14px;height:14px;color:#96bccf;border:solid currentColor;border-width:0}
  .top-left{left:9px;top:9px;border-width:1px 0 0 1px}.top-right{right:9px;top:9px;border-width:1px 1px 0 0}
  .bottom-right{right:9px;bottom:9px;border-width:0 1px 1px 0}.bottom-left{left:9px;bottom:9px;border-width:0 0 1px 1px}
  .scope,.heading,.angles{position:absolute;pointer-events:none;text-shadow:0 1px 5px #050810,0 0 9px #050810}
  .scope{right:23px;top:22px}
  .heading{left:23px;bottom:17px;display:grid;gap:3px;color:#e2eefb}
  .heading span{color:#c1dae8}
  .heading strong{font:620 clamp(13px,2vw,26px)/1.05 var(--mono);letter-spacing:.025em}
  .angles{right:23px;bottom:20px;color:#a8d6e7}
  .error{position:absolute;inset:auto 10% 43%;background:#290808;padding:12px;border:1px solid #de6969}
  .actions{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin-top:10px}
  button{font:600 13px/1 system-ui,sans-serif;color:#e5f0fb;min-height:40px;background:#121f31;border:1px solid var(--edge);white-space:nowrap;cursor:pointer;padding:9px 8px;transition:background .15s}
  button span{font:600 10px var(--mono);color:var(--muted);margin-right:5px}
  button[aria-pressed=true]{background:#193944;border-color:#6dcac3;color:#c4fff5}
  button[aria-pressed=true] span{color:#a6ebdc}
  button:hover{background:#223d50}
  button:focus-visible,.stage:focus-visible{outline:2px solid #9cfff0;outline-offset:2px}
  .notes{margin:12px 0;align-items:flex-end}
  .notes strong{font-size:14px;color:#d0eee9}
  .hint{font-size:11px;color:var(--muted);margin-top:3px}
  .exit{color:#f2f6fc;border-color:#547088}
  .exit span{margin-right:0;margin-left:5px}
  footer{border-top:1px solid var(--edge);padding-top:9px;flex-wrap:wrap;gap:5px 14px}
  @media(max-width:700px){.studio{padding:13px 15px}.actions{grid-template-columns:repeat(4,1fr)}.crumb{display:none}.stage{aspect-ratio:1.28}h1 span{display:block;margin:5px 0 0}}
  @media(max-width:380px){.studio{padding:12px 10px}.fact{padding-left:9px}.notes{gap:5px}.actions{gap:4px}.exit{padding:7px}}
  @media(prefers-reduced-motion:reduce){button{transition:none}}
`;
