export const style=`
:host{display:block;position:absolute;inset:0;background:#030613;color:#f3faff;container-type:size;overflow:hidden;isolation:isolate;--ice:#80e2ff;--mute:#b1c5d7;--line:#a3ceef47;--mono:'DejaVu Sans Mono',monospace;--pad:clamp(14px,3.1cqw,60px);font:14px/1.5 'DejaVu Sans','Noto Sans CJK SC',sans-serif}
*{box-sizing:border-box}.small{display:none}
[hidden]{display:none!important}
main,canvas,.scope,.veil{position:absolute;inset:0;width:100%;height:100%}
main{outline:0}
canvas{touch-action:none;cursor:ew-resize}
.scope,.veil{pointer-events:none}
.veil{background:linear-gradient(#020712bd,transparent 20%,transparent 65%,#020714d9 89%,#020714)}
header,.nav,.field,.brand,footer,.controls,.mark{display:flex;align-items:center;gap:16px}
header,.field,footer{position:absolute;left:var(--pad);right:var(--pad);justify-content:space-between}
header{top:clamp(14px,3.8cqh,42px)}
.brand{gap:17px}
.title{font-size:clamp(16px,1.34cqw,23px);letter-spacing:.075em;font-weight:500}
.brand>svg{border-right:1px solid var(--line);padding-right:15px;width:64px;height:45px;color:var(--ice)}
.mono,.number{font:11px/1.65 var(--mono);letter-spacing:.16em;color:var(--mute)}
.mono{white-space:nowrap}
.number{color:var(--ice);font-size:12px;letter-spacing:.04em}
button{font:inherit;color:inherit;border:1px solid var(--line);background:#0d1d3099;cursor:pointer;padding:9px 16px;border-radius:4px}
button:hover,button[aria-pressed=true]{border-color:#94e7ff;background:#1e425fcc;color:#b4efff}
button:focus-visible,input:focus-visible{outline:2px solid #ffda93;outline-offset:4px}
.mark{gap:7px;color:var(--mute);font-size:12px}
.mark:before{content:"";display:inline-block;width:6px;height:6px;background:#efcb92;transform:rotate(45deg)}
.field{bottom:clamp(120px,16cqh,163px);align-items:flex-end;pointer-events:none;text-shadow:0 1px 6px #020918}
h2{font-size:clamp(25px,2.7cqw,40px);letter-spacing:.12em;margin:.08em 0;font-weight:500}
.hint{font-size:14px;color:#d4e2f2;max-width:43cqw}
footer{bottom:0;border-top:1px solid var(--line);height:clamp(94px,12cqh,132px)}
.controls{gap:18px}
.choices{display:flex;gap:6px}
.choices button{display:grid;justify-items:center;gap:4px;padding:8px 0;min-width:clamp(54px,5.5cqw,96px);border:1px solid transparent;color:var(--mute);background:none}
.choices button:hover,.choices button[aria-pressed=true]{color:var(--ice);background:#14375499;border:1px solid #609ab378}
.choices svg{width:31px;height:23px;overflow:visible}
label{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;width:clamp(115px,13cqw,251px);gap:6px;font-size:12px}
input[type=range]{width:100%;accent-color:var(--ice);height:18px;margin:0;cursor:pointer}
.controls button{font-size:13px}
aside{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(86cqw,510px);max-height:74cqh;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:26px;background:#071323fa;box-shadow:0 0 0 150vmax #030712a8}
aside h3{font-size:21px;margin:0 0 18px}
aside p{color:#d3e0ec;line-height:1.8;margin:16px 0}
aside b{font-weight:500;color:var(--ice)}
.summary{text-align:right}
.summary strong{display:block;font:clamp(22px,2.4cqw,38px)/1.45 var(--mono);letter-spacing:-.03em;color:#fff}
.note{color:var(--mute);font-size:12px}
@container(width<930px){
  footer{height:146px;flex-direction:column;align-items:stretch;justify-content:space-evenly}
  .choices{justify-content:space-between;gap:2px}.choices button{min-width:0;flex:1;font-size:13px;padding:5px}
  .controls{justify-content:center;gap:16px}label{width:26cqw}
  .field{bottom:162px}.hint{max-width:56cqw;font-size:13px}.mark{display:none}.small{display:inline}
}
@container(width<610px){
  .nav{gap:7px}.nav button,.controls button{font-size:12px;padding:8px}
  .brand>svg{display:none}.mono{font-size:9px;letter-spacing:.09em}
  .field{gap:4px} .summary .mono{white-space:normal}
  .choices svg{width:24px;height:18px}.choices button{font-size:12px;padding:5px 0}
  label{width:29cqw;gap:3px}.controls{gap:11px}
}
@container(height<510px) and (width>610px){
  .small{display:inline}
  header{top:8px}.brand>svg,.hint,.choices svg,.mark{display:none}
  .field{bottom:68px}.field h2,.summary strong{font-size:20px}
  footer{height:61px;flex-direction:row;align-items:center;justify-content:space-between}
  .controls{gap:7px}label{width:104px}.choices{gap:0}.choices button{min-width:48px;font-size:12px;padding:8px 2px}
  .controls button{padding:5px}
}
`;
