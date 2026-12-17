export const css=`
:host{display:block;position:relative;box-sizing:border-box;isolation:isolate;container-type:inline-size;color-scheme:dark;background:#03070d;color:#f8fbff;height:var(--oceanica-height,100dvh);min-height:320px;overflow:hidden;font:14px/1.55 'Noto Sans CJK SC',system-ui,sans-serif;--x:clamp(15px,3.8vw,74px);--a:#8ce6fc;--g:#f5c488;--ease:#d2e4ed}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,input{font:inherit;color:inherit;accent-color:var(--a);cursor:pointer}
button{padding:9px 15px;border-radius:25px;min-height:40px;border:1px solid #bed5ec4a;background:#05111cb5;white-space:nowrap}
button:hover,button[aria-pressed=true],button[aria-expanded=true]{background:#192d3a;border-color:var(--a);color:var(--a)}
button:focus-visible,input:focus-visible,canvas:focus-visible{outline:2px solid var(--a);outline-offset:3px}
button[data-exit]{color:#120d07;background:#f3d7af;border-color:transparent}
canvas{width:100%;height:100%;touch-action:none;cursor:grab;display:block}
canvas:active{cursor:grabbing}
.hud,canvas{position:absolute;inset:0}
.hud{pointer-events:none;background:linear-gradient(#01050be8,transparent 17%,transparent 65%,#020711dd 93%,#030712);text-shadow:0 2px 8px #020811}
header,footer{position:absolute;left:var(--x);right:var(--x);display:flex;align-items:center;justify-content:space-between;gap:14px}
header{top:clamp(16px,3.8vh,47px);align-items:start}
small,.code,output,.step b,.viewread,.graph{color:var(--a);font:11px/1.6 'DejaVu Sans Mono','Noto Sans CJK SC',monospace;letter-spacing:.09em}
small{display:flex;align-items:center;gap:9px;letter-spacing:.2em;color:var(--g)}
small svg{width:24px;height:21px}
h1,h2,h3,p,figure{margin:0}
h1{font-weight:500;font-size:clamp(20px,2vw,34px);letter-spacing:.035em;margin-top:3px;line-height:1.4}
h2{font-size:clamp(23px,2.25vw,44px);font-weight:500;letter-spacing:.06em;line-height:1.5}
code{font-family:'DejaVu Sans Mono',monospace}
.actions,nav,.group{display:flex;gap:8px;align-items:center;pointer-events:auto}
.actions button,.group button{font-size:13px}
footer{bottom:clamp(17px,4vh,48px);align-items:end}
.copy{max-width:50%}
.copy p{font-size:14px;color:var(--ease);margin-top:6px}
.code{display:flex;align-items:center;gap:12px}
.code:before{content:'';width:32px;border-bottom:1px solid var(--a)}
nav{justify-content:flex-end;gap:4px}
nav button{width:44px;height:51px;padding:0;border-radius:0;border:none;border-top:1px solid #a6c7d963;background:transparent;color:#aac5d5;font:14px 'DejaVu Sans Mono',monospace}
nav button[aria-pressed=true]{background:linear-gradient(#79f0ff42,transparent);color:white;border-top:2px solid var(--a)}
nav button:hover{background:#7af2ff30}
.viewread{display:flex;align-items:center;gap:12px;justify-content:end;margin-bottom:12px;color:#bbd6e8}
.viewread b{color:var(--g);font-weight:400}
aside{pointer-events:auto;position:absolute;top:clamp(70px,13vh,140px);right:var(--x);width:min(355px,calc(100% - 2*var(--x)));max-height:calc(100% - clamp(70px,13vh,140px) - 16px);overflow:auto;overscroll-behavior:contain;background:#041221f5;border:1px solid #789bb653;padding:19px;border-radius:15px;text-shadow:none;scrollbar-width:thin}
h3{font-weight:500;font-size:18px}
aside p{color:var(--ease);font-size:13px;margin-top:12px}
aside p b{color:var(--g);font-weight:500}
aside label{display:grid;grid-template-columns:55px minmax(60px,1fr) 70px;align-items:center;gap:6px;margin-top:12px;font-size:13px}
input{width:100%;margin:0;min-height:21px}
output{text-align:right}
figure{margin-top:15px}
figure svg{width:100%;height:68px;display:block;border-bottom:1px solid #6292a3}
.graph{display:flex;justify-content:space-between;align-items:center}
.graph b{color:var(--g);font-weight:500}
.group{margin-top:15px;justify-content:space-between;gap:6px}
.group button{padding:7px 11px;flex:1}
.loading{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:#0b1d2c;border-radius:12px;padding:13px 19px;max-width:85%;font-size:14px}
@container(max-width:890px){
footer{flex-direction:column;align-items:start;gap:16px}.copy{max-width:none}
.viewread{justify-content:start;gap:8px;margin-bottom:7px}
nav button{height:40px;width:clamp(32px,8.6vw,44px)}
.actions{gap:5px;flex-wrap:wrap;justify-content:end;max-width:52%}
.actions button{padding:8px 12px}
}
@container(max-width:600px){
header{display:block;top:14px}
h1{font-size:19px;margin-top:3px}
small{font-size:10px;letter-spacing:.08em}
.actions{max-width:none;margin-top:10px;justify-content:start}
.actions button{padding:7px 12px;font-size:12px;min-height:36px}
button[data-exit]{position:absolute;right:0;top:5px}
footer{bottom:9px;gap:10px}
.copy p{font-size:12px;margin-top:2px}
.viewread{font-size:10px}.hint{display:none}
aside{top:122px;max-height:calc(100% - 132px);padding:15px}
.hud{background:linear-gradient(#01050bec,transparent 25%,transparent 60%,#020711ef 92%)}
}
@media(max-height:540px){
footer{bottom:6px;flex-direction:row;align-items:end;gap:6px}
.copy p,.hint,.code{display:none}
h1,h2{font-size:18px}
header{top:10px}
nav button{height:32px;min-height:32px;width:32px}
.viewread{margin-bottom:4px}
}
`;
