import { DIPOLE_PRESET as D, axisZ, dipoleFrame, fieldLine, project } from './dipole.js';

export const isVelaCOrbit=(system,id)=>system==='vela-pulsar'&&id==='vela-c';
const mounts=new WeakMap(), PI=Math.PI;
const presets=[
  ['parallel','对齐 · 居中',0,38,false],
  ['tilted','倾斜 · 居中',59,38,false],
  ['offset','倾斜 · 离心',59,38,true],
  ['turned','转过半圈',59,218,true],
];
const css=[
  '.vela-c-launch{position:fixed;top:128px;left:max(72px,env(safe-area-inset-left));z-index:25;max-width:calc(100vw - 82px);min-height:44px;padding:.45em .72em;background:#132b42f5;color:#d4efff;border:1px solid #7bc2e9;border-radius:8px;cursor:pointer;font:650 13px system-ui}',
  '#app:is(.hud-hidden,.clean-view,.warp-cinema,.approaching) .vela-c-launch{display:none}',
  '.vela-c-observer{box-sizing:border-box;width:min(800px,96vw);max-width:96vw;max-height:95dvh;overflow:auto;margin:auto;overscroll-behavior:contain;background:radial-gradient(ellipse at 15% 1%,#193356,#0b1424 69%);color:#e8eef9;border:1px solid #82a2cb;border-radius:15px;padding:clamp(12px,2.5vw,22px);box-shadow:0 24px 98px #000b;font:14px/1.38 system-ui;letter-spacing:normal;text-align:left}',
  '.vela-c-observer::backdrop{background:#060c18b3}',
  '.vela-c-observer header,.vela-c-settings label{display:flex;align-items:center;justify-content:space-between;gap:7px}',
  '.vela-c-observer header small{color:#a4d8f6;letter-spacing:.08em}',
  '.vela-c-observer h2{font:700 clamp(18px,3.6vw,25px)/1.16 system-ui;margin:.2em 0 .38em;color:#d9f4ff}',
  '.vela-c-observer button{min-height:42px;padding:.3em .62em;color:#deedff;background:#1e2c47;border:1px solid #587697;border-radius:8px;cursor:pointer;font:inherit;white-space:nowrap}',
  '.vela-c-observer button[aria-pressed=true]{color:white;background:#385977;border-color:#9af4ff}',
  '.vela-c-observer :is(button,input,a):focus-visible,.vela-c-launch:focus-visible{outline:2px solid #9be9ff;outline-offset:3px}',
  '.vela-c-view{display:grid;grid-template-columns:minmax(0,1.22fr) minmax(0,1fr);gap:12px;align-items:center;margin:.1em 0 .5em}',
  '.vela-c-view svg{width:100%;height:auto;display:block;max-height:330px}',
  '.vela-c-legend{font-size:12px;color:#bad3e9;text-align:center;display:flex;justify-content:center;flex-wrap:wrap;gap:4px 13px;margin:.32em 0}',
  '.vela-c-legend i{display:inline-block;width:16px;border-top:2px solid #80cfed;margin-right:4px;vertical-align:.22em}.vela-c-legend span+span i{border-color:#fbd6a0;border-top-style:dashed}',
  '.vela-c-settings label{margin-top:.36em}.vela-c-settings output,.vela-c-figures strong{font-variant-numeric:tabular-nums;color:#afedff}',
  '.vela-c-observer input[type=range]{width:100%;height:31px;display:block;margin:0;accent-color:#87d5ff;touch-action:pan-y}',
  '.vela-c-actions{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:.37em 0}',
  '.vela-c-switch{display:flex;align-items:center;gap:.4em;min-height:33px}.vela-c-switch input{width:17px;height:17px;accent-color:#89dcff}',
  '.vela-c-observer p{margin:.4em 0}',
  '.vela-c-figures{display:grid;grid-template-columns:1fr 1fr;gap:6px;color:#c7dbec;font-size:12px}',
  '.vela-c-figures span{background:#192941;border:1px solid #415e83;border-radius:7px;padding:.35em .55em}.vela-c-figures strong{display:block;font-size:15px}',
  '.vela-c-observer footer{border-top:1px solid #546f8e;margin-top:.45em;padding-top:.15em;color:#bfd1e7;font-size:12px}',
  '.vela-c-observer footer a{color:#90d7fa;text-underline-offset:2px}',
  '@media(max-width:820px){.vela-c-launch{top:152px;left:max(9px,env(safe-area-inset-left))}}',
  '@media(max-height:520px){.vela-c-launch{top:108px;left:max(9px,env(safe-area-inset-left))}}',
  '@media(max-width:590px){.vela-c-observer{font-size:13px}.vela-c-view{grid-template-columns:minmax(0,1fr);gap:2px}.vela-c-view svg{height:min(210px,25dvh)}.vela-c-legend{margin:0}.vela-c-observer button{min-height:40px;padding:.3em .48em}.vela-c-settings label{margin-top:.25em}.vela-c-settings input[type=range]{height:29px}}',
].join('\n');
const sky=Array.from({length:62},(_,i)=>{
  const x=(i*173+29)%399,y=(i*77+24)%307;
  return '<circle cx="'+x+'" cy="'+y+'" r="'+(i%11===0?1.2:.56)+'" fill="#c8e2fe" opacity="'+(.085+(i%5)*.08)+'"/>';
}).join('');
const cloud=Array.from({length:45},(_,i)=>{
  const y=106+i*2.29, f=Math.sin(i*1.47), col=['#b2e8f4','#afd6f1','#426da0','#65a2e4'][i%4];
  return '<path d="M137 '+(y+2)+' Q161 '+(y-4+f*4)+' 203 '+(y+f*3)+' T261 '+(y-2)+'" fill="none" stroke="'+col+'" stroke-width="'+(i%6===0?2.4:.7)+'" opacity="'+(.09+.20*Math.sin(i*.61)**2)+'"/>';
}).join('');
const X=x=>201+49*x,Y=y=>160-49*y;
const n=x=>x.toFixed(3), join=pt=>n(X(pt.x))+','+n(Y(pt.y));
const caps=(a,b)=>{
  const out=[];
  for(let i=0;i<=64;i++){
    const t=(a+(b-a)*i/64)*PI/180;
    out.push(project([1.63*Math.cos(t),1.63*Math.sin(t),0]));
  }
  return 'M'+out.map(join).join('L');
};
function scene() {
  return '<svg viewBox="0 0 402 324" role="img" aria-label="虚构冰巨星的倾斜磁偶极；蓝色磁力线与行星表面交会形成两个足点环">'+
    '<defs><radialGradient id="vcm-disk" cx="34%" cy="24%" r="81%"><stop stop-color="#c1edf5"/><stop offset=".3" stop-color="#629ed7"/><stop offset=".63" stop-color="#2b548f"/><stop offset=".91" stop-color="#142b56"/><stop offset="1" stop-color="#08182e"/></radialGradient>'+
    '<radialGradient id="vcm-limb"><stop offset=".68" stop-color="#77bbff" stop-opacity="0"/><stop offset=".83" stop-color="#6ddcff" stop-opacity=".23"/><stop offset="1" stop-color="#5f9eec" stop-opacity="0"/></radialGradient>'+
    '<radialGradient id="vcm-patch"><stop stop-color="#d8fff8" stop-opacity=".48"/><stop offset="1" stop-color="#5aeccf" stop-opacity="0"/></radialGradient>'+
    '<clipPath id="vcm-clip"><circle cx="201" cy="160" r="49"/></clipPath>'+
    '<linearGradient id="vcm-path" x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#76d8ee"/><stop offset=".51" stop-color="#638cfc"/><stop offset="1" stop-color="#c8aaff"/></linearGradient></defs>'+
    '<rect x="1" y="1" width="400" height="322" rx="10" fill="#081222" stroke="#536d91"/>'+sky+
    '<circle cx="201" cy="160" r="115" fill="none" stroke="#526a9c4f" stroke-dasharray="2 6"/>'+
    '<path d="'+caps(0,180)+'" stroke="#94aac3" stroke-opacity=".38" fill="none" stroke-width="3"/>'+
    '<g data-vc-back></g><circle cx="201" cy="160" r="61" fill="url(#vcm-limb)"/>'+
    '<circle cx="201" cy="160" r="49" fill="url(#vcm-disk)" stroke="#9ccff387" stroke-width=".9"/>'+
    '<g clip-path="url(#vcm-clip)">'+cloud+
    '<path d="M163 143Q181 135 197 142T238 144M160 154Q185 148 213 155T248 153M174 126Q185 131 198 129" fill="none" stroke="#d2f6ff" stroke-opacity=".23" stroke-width="1.2"/></g>'+
    '<path d="'+caps(180,360)+'" stroke="#abbdd5" stroke-opacity=".51" fill="none" stroke-width="3"/>'+
    '<g data-vc-front></g>'+
    '<path data-vc-spin-axis stroke="#fbd6a0" stroke-opacity=".81" stroke-dasharray="4 5" fill="none"/>'+
    '<path data-vc-magnetic-axis stroke="#8be2f2" stroke-opacity=".85" stroke-dasharray="3 4" fill="none"/>'+
    '<g data-vc-feet clip-path="url(#vcm-clip)"></g>'+
    '<g data-vc-centers></g>'+
    '<text x="15" y="24" fill="#c6e2f3" font-size="13">外部磁场线 / 磁足点</text>'+
    '<text x="388" y="308" fill="#a9c7e1" font-size="12" text-anchor="end">示意色 · 正投影</text></svg>';
}
function linePoints(points,front) {
  let open=false,s='';
  for (const q of points){
    if(q.hidden||(q.depth>=0)!==front){open=false;continue;}
    s+=(open?'L':'M')+join(q);open=true;
  }
  return s;
}
function makePanel(doc) {
  const p=doc.createElement('dialog');p.className='vela-c-observer';
  p.setAttribute('aria-labelledby','vcm-title');
  p.innerHTML='<header><div><small>虚构蓝冰环星 / 磁场几何实验</small><h2 id="vcm-title">Vela c · 磁轴不一定指向自转极</h2></div><button type="button" data-vc-close>关闭</button></header>'+
    '<div class="vela-c-view"><div>'+scene()+'<div class="vela-c-legend"><span><i></i>磁轴 / 磁力线</span><span><i></i>自转轴</span><span>青色标记：磁力线足点</span></div></div>'+
    '<div class="vela-c-settings"><label for="vcm-tilt">磁轴与自转轴夹角 <output data-vc-tilt for="vcm-tilt"></output></label>'+
    '<input type="range" id="vcm-tilt" min="0" max="75" value="59" autofocus>'+
    '<label for="vcm-phase">自转相位 <output data-vc-phase for="vcm-phase"></output></label>'+
    '<input type="range" id="vcm-phase" min="0" max="359" value="38">'+
    '<label class="vela-c-switch"><input type="checkbox" data-vc-offset checked> 把磁偶极中心沿自转轴移开 0.30 Rₚ</label>'+
    '<div class="vela-c-actions">'+presets.map(([id,word])=>'<button type="button" data-vc-preset="'+id+'" aria-pressed="false">'+word+'</button>').join('')+'</div>'+
    '<p>同一条示例磁力线两端的足点纬度（相对自转赤道）：</p>'+
    '<div class="vela-c-figures"><span>磁北端 <strong data-vc-north></strong></span><span>磁南端 <strong data-vc-south></strong></span></div></div></div>'+
    '<footer><p><b>模型：</b>磁足点是磁力线与球体的交点，不是极光亮度。Vela c、环与磁场均为虚构。真实 Vela 脉冲星的 X 射线风云与本实验无关。</p>'+
    '<p><b>观测类比：</b>旅行者 2 号测得天王星强烈倾斜、偏心的磁场；哈勃另在紫外波段观测到天王星极光。<br>'+
    '<a href="https://doi.org/10.1126/science.233.4759.85" target="_blank" rel="noopener noreferrer">旅行者 2 号磁场论文</a> · '+
    '<a href="https://doi.org/10.1029/2012GL051312" target="_blank" rel="noopener noreferrer">哈勃紫外极光论文</a> · '+
    '<a href="https://chandra.si.edu/photo/2003/vela_pulsar/" target="_blank" rel="noopener noreferrer">钱德拉 Vela 风云</a></p></footer>';
  const $=q=>p.querySelector(q), tilt=$('#vcm-tilt'), phase=$('#vcm-phase'), off=$('[data-vc-offset]');
  const latitude=v=>(v<-.049?'−':v>.049?'+':'')+Math.abs(v).toFixed(1)+'°';
  function redraw(){
    const s=dipoleFrame(+tilt.value,+phase.value,off.checked?D.offset:0);
    const main=fieldLine(s,D.L,D.meridian);
    const meridians=Array.from({length:10},(_,i)=>fieldLine(s,D.L,2*PI*i/10,67));
    const decoration=Array.from({length:4},(_,i)=>fieldLine(s,1.97,(i+.3)*2*PI/4,57));
    for(const [selector,front] of [['[data-vc-back]',false],['[data-vc-front]',true]]) {
      const line=(curve,col,w,o)=>'<path d="'+linePoints(curve.points.map(project),front)+'" fill="none" stroke="'+col+'" stroke-width="'+w+'" stroke-opacity="'+o+'" stroke-linecap="round"/>';
      $(selector).innerHTML=decoration.map(q=>line(q,'#7194c4',.78,front?.3:.21)).join('')+
        meridians.map(q=>line(q,'url(#vcm-path)',1.12,front?.62:.36)).join('')+
        line(main,'#b9f8ff',2.3,front?.92:.53);
    }
    const axis=(center,direction,len)=>{
      const ends=[-len,len].map(t=>project(center.map((x,i)=>x+t*direction[i])));
      return 'M'+ends.map(join).join('L');
    };
    $('[data-vc-spin-axis]').setAttribute('d',axis([0,0,0],axisZ,2.66));
    $('[data-vc-magnetic-axis]').setAttribute('d',axis(s.center,s.m,2.42));
    const trace=[];
    for(const pole of ['north','south']){
      const feet=Array.from({length:66},(_,i)=>project(fieldLine(s,D.L,2*PI*i/65,2)[pole].position));
      trace.push('<path d="'+linePoints(feet,true)+'" fill="none" stroke="#73f3db" stroke-width="2.1" stroke-opacity=".87"/>');
      const here=project(main[pole].position);
      if(here.depth>=0)trace.push('<circle cx="'+X(here.x)+'" cy="'+Y(here.y)+'" r="10" fill="url(#vcm-patch)"/><circle cx="'+X(here.x)+'" cy="'+Y(here.y)+'" r="2.75" fill="#c7ffff"/>');
      $('[data-vc-'+pole+']').textContent=latitude(main[pole].latitude);
    }
    $('[data-vc-feet]').innerHTML=trace.join('');
    const mark=project(s.center);
    $('[data-vc-centers]').innerHTML='<circle cx="201" cy="160" r="2.5" fill="#f7d9ae"/><circle cx="'+X(mark.x)+'" cy="'+Y(mark.y)+'" r="3.4" fill="none" stroke="#99f3ff" stroke-width="1.2"/>';
    $('[data-vc-tilt]').textContent=s.tilt+'°';tilt.setAttribute('aria-valuetext',s.tilt+' 度');
    $('[data-vc-phase]').textContent=s.phase+'°';phase.setAttribute('aria-valuetext',s.phase+' 度');
    for(const b of p.querySelectorAll('[data-vc-preset]')){
      const [, ,a,t,o]=presets.find(q=>q[0]===b.dataset.vcPreset);
      b.setAttribute('aria-pressed',String(a===s.tilt&&t===s.phase&&o===off.checked));
    }
  }
  for(const c of [tilt,phase])c.addEventListener('input',redraw);
  off.addEventListener('change',redraw);
  for(const b of p.querySelectorAll('[data-vc-preset]'))b.addEventListener('click',()=>{
    const [, ,a,t,o]=presets.find(q=>q[0]===b.dataset.vcPreset);tilt.value=a;phase.value=t;off.checked=o;redraw();
  });
  $('[data-vc-close]').addEventListener('click',()=>p.close());
  p.addEventListener('keydown',e=>e.stopPropagation());
  redraw();return p;
}
export function syncVelaCObservation(app,system,id,reset) {
  if(!app)return;
  const current=mounts.get(app),show=isVelaCOrbit(system,id);
  if(current){if(show)return;current.panel?.close();current.launch.remove();mounts.delete(app);}
  if(!show)return;
  const doc=app.ownerDocument;
  if(!doc.getElementById('vela-c-style')){
    const s=doc.createElement('style');s.id='vela-c-style';s.textContent=css;doc.head.append(s);
  }
  const launch=doc.createElement('button');launch.className='vela-c-launch';launch.type='button';
  launch.dataset.velaCObservation=id;launch.textContent='Vela c（虚构）· 磁场与足点';
  launch.setAttribute('aria-haspopup','dialog');
  const mount={launch,panel:null};
  launch.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  launch.addEventListener('click',()=>{
    if(mount.panel?.open)return;
    reset?.();const panel=makePanel(doc);mount.panel=panel;
    panel.addEventListener('close',()=>{
      panel.remove();if(mount.panel===panel)mount.panel=null;
      if(launch.isConnected)launch.focus({preventScroll:true});
    },{once:true});
    doc.body.append(panel);panel.showModal();
  });
  mounts.set(app,mount);app.append(launch);
}
