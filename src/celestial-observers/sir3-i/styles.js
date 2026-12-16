export const styles = `
:host{display:block;inline-size:100%;block-size:100%;contain:layout style;--blue:#c3e9f4;--muted:#8da6bc;--gold:#f8d7a5;--panel:#07131dea;color:#ecf8ff;font-family:system-ui,'Noto Sans CJK SC',sans-serif}
*{box-sizing:border-box}
[hidden]{display:none!important}
.frame{position:relative;isolation:isolate;inline-size:100%;block-size:100%;min-block-size:270px;overflow:hidden;background:radial-gradient(ellipse at 74% 44%,#193952 0, #081624 33%, #030710 68%);display:grid;align-content:end}
.frame:before{content:"";position:absolute;pointer-events:none;inset:14px;border:1px solid #accfe52e;z-index:3}
.frame:after{content:"";pointer-events:none;position:absolute;inset:14px;z-index:4;background:linear-gradient(90deg,var(--blue) 28px,transparent 28px) top left / 67px 1px no-repeat,linear-gradient(0deg,var(--blue) 27px,transparent 27px) bottom right / 1px 67px no-repeat}
canvas,.fade{position:absolute;inset:0;inline-size:100%;block-size:100%;z-index:-1}
.fade{background:linear-gradient(to top,#02070d 0%,#02070dba 12%,transparent 34%),linear-gradient(to bottom,#040b14 0,transparent 17%)}
header{position:absolute;inset:27px 30px auto;display:flex;justify-content:space-between;align-items:center;color:var(--blue);font:600 11px/1.2 ui-monospace,monospace;letter-spacing:.22em;gap:15px}
header i{display:inline-block;inline-size:5px;block-size:5px;background:var(--gold);margin:0 6px 2px;transform:rotate(45deg)}
.track{position:absolute;inset:56px 31px auto;block-size:6px;background:linear-gradient(90deg,#87bcce20,#87bcce00),repeating-linear-gradient(90deg,#87bcce66 0 1px,transparent 1px 32px);mask-image:linear-gradient(90deg,#000,transparent 86%);max-inline-size:600px}
main{align-self:center;position:absolute;inset-inline:8% 8%;inset-block-start:28%}
.index{margin:0 0 8px;font:600 10px/1.35 ui-monospace,monospace;letter-spacing:.19em;color:var(--gold)}
h1,h2,p{margin:0}h1{font:450 clamp(47px,10vw,146px)/.96 system-ui,sans-serif;letter-spacing:.025em}h1 em{font-style:normal;color:var(--blue)}
.base{font-size:clamp(14px,2.2vw,22px);color:var(--blue);margin-block:11px 8px}.disclaimer{color:var(--muted);font-size:12px;margin-block-end:24px}
.readout{position:absolute;inset:0 auto 100px 30px;align-content:end;max-inline-size:min(420px,56%);pointer-events:none}.readout h2{font-size:clamp(18px,3vw,28px);letter-spacing:.055em}.detail{color:var(--blue);font-size:12px;line-height:1.65;text-wrap:balance;margin-top:4px}
.actions{position:absolute;inset:auto 30px 104px auto;display:grid;gap:7px}.arrows{display:flex;justify-content:space-between;gap:7px}
button{color:var(--blue);font-weight:600;line-height:1.1;font-family:inherit;font-size:12px;min-block-size:36px;cursor:pointer;background:#0b1c29f2;border:1px solid #90b9ce68;padding:8px 10px;transition:background 150ms,color 150ms}
button:is(:hover,:focus-visible){background:#25435b}button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
button[aria-pressed=true]{color:#051522;background:var(--blue);border-color:var(--blue)}
.start{color:#04131e;background:var(--blue);padding-inline:18px 12px}.start span,.exit span{margin-inline-start:11px;color:#7db4cb;font:600 10px ui-monospace,monospace}.start span{color:#15364b}.start:hover,.start:focus-visible{color:#fff}.start:hover span{color:#fff}
footer{display:grid;gap:7px;padding:4px 30px 26px}
.source{color:var(--muted);font-size:10px;letter-spacing:.12em}
nav{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:5px}
nav button{white-space:nowrap;min-inline-size:0;font:600 10px ui-monospace,monospace;letter-spacing:.025em;padding:6px 1px}
nav span{padding-inline-start:4px;font-family:system-ui}
.instrument{display:none;pointer-events:none;position:absolute;left:50%;top:43%;width:120px;height:120px;transform:translate(-50%,-50%);border:1px solid #b3f2ff78;border-radius:50%}
[data-instrument=on] .instrument{display:block}
.instrument i,.instrument b,.instrument u{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:block}
.instrument b{height:1px;width:150px;background:#b3f2ff58}.instrument i{height:150px;width:1px;background:#b3f2ff58}.instrument u{height:20px;width:20px;border:1px solid #dcf8ffb5;border-radius:50%}
.sr{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden;white-space:nowrap}
@media(max-width:620px){header{inset:23px 24px auto;font-size:9px}.track{inset:46px 24px auto}.readout{inset:auto 24px 134px;max-inline-size:none}.detail{font-size:11px}nav{grid-template-columns:repeat(8,minmax(24px,1fr));gap:4px}nav button{min-block-size:42px}nav span{display:none}.actions{inset:auto 24px 84px;display:flex;justify-content:space-between}.arrows button{min-inline-size:42px}.frame:before,.frame:after{inset:10px}footer{padding:0 24px 24px}}
@media(prefers-reduced-motion:reduce){button{transition:none}}
`;
