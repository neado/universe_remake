export const style = `
:host{display:block;color-scheme:dark;--bg:#0f1219;--accent:#ecb27c;--line:#30343f;--quiet:#adb5c5;font:15px/1.5 "Noto Sans CJK SC",system-ui,sans-serif;color:#f4eee8}
*{box-sizing:border-box}
main{min-height:100%;background:radial-gradient(ellipse at 0 0,#22202a 0%,var(--bg) 49%);padding:20px 30px 24px}
header,.body{max-width:1320px;margin:auto}
header{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:16px}
h1,p,h2{margin:0}
.brand,.tag{font:700 11px/1.4 "Noto Sans CJK SC",system-ui,sans-serif;letter-spacing:.21em;color:var(--accent)}
.brand b{display:inline-block;width:7px;height:7px;background:var(--accent);border-radius:50%;margin:0 7px 1px 0;box-shadow:0 0 10px var(--accent)}
.brand span,.right small{color:var(--quiet)}
h1{font-weight:700;font-size:34px;line-height:1.25;margin-top:7px;letter-spacing:.02em}
h1 span{color:#cbbfb5;font-size:.54em;margin-left:.65em;font-weight:400}
.right{display:flex;align-items:center;gap:17px}
.right small,.stamp strong,.telemetry{font:700 11px/1.3 ui-monospace,monospace;letter-spacing:.12em}
button{font:inherit;color:inherit;border:1px solid var(--line);border-radius:4px;background:#181b24;cursor:pointer}
button:hover{background:#282536;border-color:#a58c7a}
.exit{padding:7px 13px;white-space:nowrap}
kbd{color:var(--quiet);font:11px ui-monospace,monospace;margin-left:7px}
button:focus-visible,canvas:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.body{display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:15px}
.screen{position:relative;overflow:hidden;min-height:480px;height:clamp(480px,calc(100dvh - 112px),830px);border:1px solid var(--line);border-radius:5px;background:#040711}
canvas{width:100%;height:100%;display:block;touch-action:none;cursor:grab}
canvas:active{cursor:grabbing}
canvas:focus-visible{outline-offset:-3px}
.stamp,.telemetry,.hint,.bracket{pointer-events:none;position:absolute}
.stamp{top:23px;left:23px;color:#f2e8df;text-shadow:0 2px 6px #02050b}
.stamp span{color:var(--accent);padding-right:6px}
.stamp small{display:block;color:#c4c9d2;margin:2px 0 0 16px;font-size:11px}
.telemetry{left:23px;bottom:23px;display:flex;gap:14px;color:#f0d8c3;text-shadow:0 2px 5px #02050b}
.hint{right:23px;bottom:22px;color:#d0c6bf;font-size:11px;text-shadow:0 2px 5px #02050b}
.bracket{display:block;opacity:.55;width:9px;height:9px;border-color:#8e8278;border-style:solid}
.tl{top:9px;left:9px;border-width:1px 0 0 1px}.tr{top:9px;right:9px;border-width:1px 1px 0 0}.bl{bottom:9px;left:9px;border-width:0 0 1px 1px}.br{bottom:9px;right:9px;border-width:0 1px 1px 0}
aside{border:1px solid var(--line);border-radius:5px;padding:15px;background:#151821;min-width:0}
.current{margin:2px 1px 12px;min-height:96px}
h2{font-size:21px;line-height:1.25;margin:8px 0 5px;letter-spacing:.03em}
.caption,.note{font-size:12px;color:#c2c3cb}
.scale{margin-top:8px}.scale i{display:block;height:4px;border-radius:2px;background:linear-gradient(90deg,#1b3b66,#80b4bc,#c9b891,#ba6555)}.scale[data-band="2"] i{background:linear-gradient(90deg,#242955,#863e74,#fa9d65,#fff1aa)}.scale div{font-size:10px;display:flex;justify-content:space-between}
nav{display:grid;gap:5px}
nav button{text-align:left;min-height:37px;padding:4px 10px;font-size:13px;display:flex;align-items:center;gap:10px}
nav button span{color:#a0a8bb;font:11px ui-monospace,monospace}
nav button[aria-pressed="true"]{border-color:#a47656;color:#ffe7cc;background:#372823}
nav button[aria-pressed="true"] span{color:#ecb27c}
.note{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);line-height:1.6}
.error{position:absolute;z-index:2;inset:40% 12% auto;background:#151821;padding:12px;border:1px solid var(--line)}
@media(max-width:650px){
main{padding:15px 10px}header{margin:0 4px 12px}h1{font-size:24px}h1 span{font-size:.53em;margin-left:.5em}
.right small,.exit kbd,.hint{display:none}.exit{font-size:12px;padding:7px 9px}
.body{grid-template-columns:1fr;gap:10px}.screen{height:clamp(270px,48dvh,450px);min-height:0}
aside{padding:11px 12px}.current{min-height:0;margin:0 0 9px}.current h2{font-size:18px;margin:4px 0}.stamp{top:15px;left:17px}.telemetry{bottom:16px;left:17px}
nav{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}nav button{min-height:35px}.note{margin-top:8px;padding-top:7px;font-size:11px}
}
@media(max-width:360px){h1 span{display:none}.brand span{display:none}}
`;
