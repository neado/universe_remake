import { localLighting, DEFAULTS } from './model.js';
export const isCygnusBOrbit=(system,id)=>system==='cygnus-binary'&&id==='cygnus-b';
const mounts=new WeakMap();
const poses=[
  ['day','双星高挂',90,0],
  ['near','近重合',14,27],
  ['setting','单星落下',90,90],
  ['night','双星都落',90,132],
];
const css=[
  '.cygnus-b-launch{position:fixed;top:128px;left:max(72px,env(safe-area-inset-left));z-index:25;max-width:calc(100vw - 80px);min-height:44px;color:#fff0d8;background:#34251cf5;border:1px solid #ecb285;border-radius:8px;padding:.45em .72em;font:650 13px system-ui;cursor:pointer}',
  '#app:is(.hud-hidden,.clean-view,.warp-cinema,.approaching) .cygnus-b-launch{display:none}',
  '.cygnus-b-observer{box-sizing:border-box;width:min(860px,96vw);max-width:96vw;max-height:95dvh;overflow:auto;overscroll-behavior:contain;margin:auto;padding:clamp(12px,2.4vw,21px);border:1px solid #ad8064;border-radius:15px;background:radial-gradient(ellipse at 16% 0%,#2b2533,#101526 73%);color:#eef0fa;box-shadow:0 22px 80px #000b;font:14px/1.4 system-ui;text-align:left;letter-spacing:normal}',
  '.cygnus-b-observer::backdrop{background:#080913b3}',
  '.cygnus-b-observer header,.cygnus-b-control label{display:flex;align-items:center;justify-content:space-between;gap:7px}',
  '.cygnus-b-observer h2{font:700 clamp(17px,3.6vw,25px)/1.16 system-ui;margin:.2em 0 .37em;color:#ffe9cd}',
  '.cygnus-b-observer small{color:#efcaaa;letter-spacing:.08em}',
  '.cygnus-b-observer button{min-height:42px;padding:.33em .62em;color:#e6eefc;background:#222a41;border:1px solid #6c7792;border-radius:8px;cursor:pointer;font:inherit;white-space:nowrap}',
  '.cygnus-b-observer button[aria-pressed=true]{background:#654139;border-color:#ffc595;color:#fff2dd}',
  '.cygnus-b-observer :is(button,input,a):focus-visible,.cygnus-b-launch:focus-visible{outline:2px solid #9fe8ff;outline-offset:2px}',
  '.cygnus-b-view{display:grid;grid-template-columns:minmax(0,1.19fr) minmax(0,1fr);gap:12px;align-items:center;margin:.22em 0 .45em}',
  '.cygnus-b-view svg{width:100%;height:auto;display:block;max-height:340px}',
  '.cygnus-b-control label{margin-top:.33em}.cygnus-b-control output{color:#ffdcb5;font-variant-numeric:tabular-nums}',
  '.cygnus-b-observer input[type=range]{display:block;width:100%;height:30px;margin:0;accent-color:#f3b486;touch-action:pan-y}',
  '.cygnus-b-presets{display:flex;flex-wrap:wrap;gap:5px;margin:.36em 0}',
  '.cygnus-b-observer p{margin:.35em 0}',
  '.cygnus-b-readings{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:.4em}',
  '.cygnus-b-readings label{background:#1b283b;border:1px solid #4d627d;border-radius:8px;padding:.32em .5em;color:#cfdef2;font-size:12px}',
  '.cygnus-b-readings input{accent-color:#8dd8ff;margin:0 .35em 0 0;vertical-align:-2px}',
  '.cygnus-b-readings strong{display:block;color:#f6dbc2;font-size:14px;margin-top:.15em;font-variant-numeric:tabular-nums}',
  '.cygnus-b-readings label+label strong{color:#aee6ff}',
  '.cygnus-b-status{font-size:12.5px;color:#b9d5e7}.cygnus-b-status b{color:#f1d9ba}',
  '.cygnus-b-observer footer{border-top:1px solid #526480;margin-top:.42em;padding-top:.22em;color:#bfcee5;font-size:12px}',
  '.cygnus-b-observer footer a{color:#a5dcff;text-underline-offset:2px}',
  '@media(max-width:820px){.cygnus-b-launch{top:195px;left:max(9px,env(safe-area-inset-left))}}',
  '@media(max-height:520px){.cygnus-b-launch{top:109px;left:max(9px,env(safe-area-inset-left))}}',
  '@media(max-width:620px){.cygnus-b-view{grid-template-columns:minmax(0,1fr);gap:3px}.cygnus-b-view svg{height:min(205px,25dvh)}.cygnus-b-observer{font-size:13px}.cygnus-b-observer button{min-height:40px;padding:.32em .44em}.cygnus-b-control input[type=range]{height:27px}}',
].join('\n');
const num=(x,k=1)=>x.toFixed(k);
const fmt=x=>(x<-.049?'−':x>.049?'+':'')+num(Math.abs(x))+'°';
const ground={x:215,y:217,scaled:49,limit:2.45};
const screenXY=(arr)=>[ground.x+arr[0]*ground.scaled,ground.y-arr[1]*ground.scaled];
let seed=8416;
function uniform(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const dust=Array.from({length:530},()=>{
  const x=11+uniform()*408,y=118+uniform()*211,d=.18+uniform()*.92;
  return '<ellipse cx="'+num(x)+'" cy="'+num(y)+'" rx="'+num(d*1.4)+'" ry="'+num(d)+'" fill="'+(uniform()<.54?'#caa4aa':'#080e1c')+'" opacity="'+num(.07+uniform()*.27,2)+'"/>';
}).join('');
const fracture=Array.from({length:39},()=>{
  const x=10+uniform()*415,y=115+uniform()*205,a=uniform()*Math.PI,L=4+uniform()*29;
  let arms='M'+num(x)+' '+num(y);for(let i=1;i<4;i++)arms+='L'+num(x+i*L/3*Math.cos(a+.28*(uniform()-.52)))+' '+num(y+i*L/3*Math.sin(a+.48*(uniform()-.52)));
  return '<path d="'+arms+'" fill="none" stroke="'+(uniform()<.24?'#f18b55':'#101522')+'" stroke-width="'+num(.4+uniform()*1.2)+'" opacity=".25"/>';
}).join('');
const skyDust=Array.from({length:37},()=>{
  const x=12+uniform()*407,y=23+uniform()*82;
  return '<circle cx="'+num(x)+'" cy="'+num(y)+'" r="'+num(.4+uniform()*.45)+'" fill="#bfdcfb" opacity="'+num(.08+uniform()*.31,2)+'"/>';
}).join('');
function panelSVG(){
  return '<svg viewBox="0 0 430 342" role="img" aria-label="双星高度与玄武岩地面上的直射光和逆向投影">'+
    '<defs><linearGradient id="cgb-terrain" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#3b3039"/><stop offset=".43" stop-color="#24242d"/><stop offset="1" stop-color="#171a23"/></linearGradient>'+
    '<linearGradient id="cgb-sky" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#080b1c"/><stop offset="1" stop-color="#332935"/></linearGradient>'+
    '<radialGradient id="cgb-warm"><stop stop-color="#ffdac2" stop-opacity=".52"/><stop offset="1" stop-color="#ffb788" stop-opacity="0"/></radialGradient>'+
    '<radialGradient id="cgb-cold"><stop stop-color="#a2eaff" stop-opacity=".49"/><stop offset="1" stop-color="#68bbff" stop-opacity="0"/></radialGradient>'+
    '<clipPath id="cgb-board"><rect x="12" y="121" width="406" height="199" rx="8"/></clipPath></defs>'+
    '<rect x="1" y="1" width="428" height="340" rx="12" fill="#090f21" stroke="#726c89"/>'+
    '<rect x="12" y="12" width="406" height="94" rx="7" fill="url(#cgb-sky)" stroke="#625f7b"/>'+skyDust+
    '<path d="M20 77H410" stroke="#d1b09e" stroke-opacity=".61" stroke-dasharray="5 4"/>'+
    '<text x="24" y="29" fill="#bcccdf" font-size="12">两星高度 / 地平线</text><text x="400" y="88" text-anchor="end" fill="#c5adac" font-size="11.5">地平线以下</text>'+
    '<g data-cgb-sky></g>'+
    '<rect x="12" y="121" width="406" height="199" rx="8" fill="url(#cgb-terrain)" stroke="#645575"/><g clip-path="url(#cgb-board)">'+dust+fracture+
    '<path data-cgb-light="a" fill="#e89d64" fill-rule="evenodd" style="mix-blend-mode:screen"/>'+
    '<path data-cgb-light="b" fill="#6490cb" fill-rule="evenodd" style="mix-blend-mode:screen"/>'+
    '<g fill="none" stroke="#d2bbd2" stroke-opacity=".35" stroke-width=".7"><path d="M215 136V294M140 217H290" stroke-dasharray="2 4"/><circle cx="215" cy="217" r="49"/><circle cx="215" cy="217" r="98"/></g>'+
    '<g data-cgb-shadows></g><circle cx="215" cy="217" r="5" fill="#f4e2d4" stroke="#0b121f" stroke-width="2"/></g>'+
    '<g fill="#e2d4db" font-size="12"><text x="23" y="142">玄武岩试验台 / 俯视</text><text x="400" y="306" text-anchor="end">小圆半径 = 立柱高度</text><text x="406" y="330" text-anchor="end">示意配色 · 近地平线的影子可伸出视野</text></g></svg>';
}
// The compound polygon omits direct light in the swept capsule of the post.
function illuminationPath(tip){
  const board='M12 121H418V320H12Z';
  if(!tip)return board;
  const dx=tip[0]-ground.x, dy=tip[1]-ground.y,l=Math.hypot(dx,dy);
  if(l<1e-8)return board+'M220 217A5 5 0 1 0 210 217A5 5 0 1 0 220 217Z';
  const nx=-5*dy/l, ny=5*dx/l;
  const pt=(x,y)=>num(x)+','+num(y);
  return board+'M'+pt(ground.x+nx,ground.y+ny)+'L'+pt(tip[0]+nx,tip[1]+ny)+
    'A5 5 0 0 0 '+pt(tip[0]-nx,tip[1]-ny)+'L'+pt(ground.x-nx,ground.y-ny)+
    'A5 5 0 0 0 '+pt(ground.x+nx,ground.y+ny)+'Z';
}
function makePanel(doc){
  const p=doc.createElement('dialog');
  p.className='cygnus-b-observer';p.setAttribute('aria-labelledby','cgb-title');
  p.innerHTML='<header><div><small>虚构熔岩星 / 双光源实验</small><h2 id="cgb-title">Cygnus b · 一根柱子，为什么会有两道影子？</h2></div><button type="button" data-cgb-close>关闭</button></header>'+
    '<div class="cygnus-b-view">'+panelSVG()+'<div class="cygnus-b-control">'+
    '<label for="cgb-phase">双星轨道相位 <output data-cgb-phase for="cgb-phase"></output></label><input id="cgb-phase" type="range" min="0" max="359" value="'+DEFAULTS.phase+'" autofocus>'+
    '<label for="cgb-hour">地面位置：相对正午的角度 <output data-cgb-hour for="cgb-hour"></output></label><input id="cgb-hour" type="range" min="-180" max="180" value="'+DEFAULTS.hour+'">'+
    '<div class="cygnus-b-presets">'+poses.map(([k,txt])=>'<button type="button" data-cgb-preset="'+k+'" aria-pressed="false">'+txt+'</button>').join('')+'</div>'+
    '<div class="cygnus-b-readings"><label><input type="checkbox" data-cgb-use="a" checked> A 星 · 暖光<strong data-cgb-a></strong></label><label><input type="checkbox" data-cgb-use="b" checked> B 星 · 冷光<strong data-cgb-b></strong></label></div>'+
    '<p class="cygnus-b-status">影子夹角 <b data-cgb-angle></b>；相对直射总量 <b data-cgb-total></b>。<br>取消勾选可单独比较另一颗星投出的影子。</p></div></div>'+
    '<footer><p><b>模型与边界：</b>不同方向的光各自投出反向影子；一条影子仍能被另一颗星照亮。双星、熔岩地表、星距与颜色属于游戏设定。点光源模型不算大气散射、有限星面或互掩。</p>'+
    '<p><b>观测类比：</b>开普勒通过两颗星前的凌星确认 Kepler-16 b 绕双星运行，没拍到地表影子。真实 Cygnus X-1 是大质量伴星与黑洞，不是画面中的两颗可见星。<br>'+
    '<a href="https://doi.org/10.1126/science.1210923" target="_blank" rel="noopener noreferrer">Kepler-16 b 发现论文</a> · <a href="https://www.jpl.nasa.gov/news/nasas-kepler-discovery-confirms-first-planet-orbiting-two-stars/" target="_blank" rel="noopener noreferrer">NASA/JPL 双星凌星</a> · <a href="https://doi.org/10.1126/science.abb3363" target="_blank" rel="noopener noreferrer">Cygnus X-1 射电研究</a></p></footer>';
  const $=s=>p.querySelector(s), phase=$('#cgb-phase'),hour=$('#cgb-hour'),a=$('[data-cgb-use=a]'),b=$('[data-cgb-use=b]');
  function redraw(){
    const m=localLighting(+phase.value,+hour.value,[a.checked,b.checked]);
    const sky=[],shadows=[];
    m.stars.forEach((star,i)=>{
      const yy=77-Math.max(-33,Math.min(82,star.elevation))*.49,xx=i===0?132:299;
      const tag=star.key.toUpperCase(),c=star.color;
      // Positions in this upper strip encode altitude only. Stars each have
      // their own column to keep near conjunction readable; ground has azimuth.
      if(star.illuminating)sky.push('<circle cx="'+xx+'" cy="'+yy+'" r="20" fill="url(#cgb-'+(i?'cold':'warm')+')"/>');
      sky.push('<circle cx="'+xx+'" cy="'+yy+'" r="5.5" fill="'+(star.illuminating?c:'#292b48')+'" stroke="'+c+'" opacity="'+(star.illuminating?1:.69)+'"/>');
      sky.push('<text x="'+(xx+12)+'" y="'+(yy+4)+'" font-size="12" fill="'+c+'">'+tag+' '+fmt(star.elevation)+'</text>');
      let maskTip=null;
      if(star.tip){
        const f=star.length>ground.limit?ground.limit/star.length:1;
        const tip=screenXY(star.tip.map(v=>v*f)),e=tip.map(v=>num(v));
        // Keep extending the mask beyond the board. Only the dashed direction
        // marker is clipped to the indicative maximum readable length.
        maskTip=screenXY(star.tip.map(v=>v*Math.min(1,10/star.length)));
        shadows.push('<path d="M215,217L'+e.join(',')+'" fill="none" stroke="'+c+'" stroke-width="1.45" stroke-dasharray="5 4" stroke-opacity=".88"/>');
        shadows.push('<circle cx="'+e[0]+'" cy="'+e[1]+'" r="3.8" fill="#151d2a" stroke="'+c+'" stroke-width="1.25"/>');
      }
      const light=$('[data-cgb-light='+star.key+']');
      light.setAttribute('d',illuminationPath(maskTip));
      light.setAttribute('opacity',(.42*star.flux).toFixed(3));
      $('[data-cgb-'+star.key+']').textContent=star.illuminating
        ? '影长 '+(star.length>99?'＞99':num(star.length,2))+' 柱高 · '+num(star.flux,2)
        : star.above?'实验关灯 · 0.00':'地平线下 · 0.00';
    });
    $('[data-cgb-sky]').innerHTML=sky.join('');$('[data-cgb-shadows]').innerHTML=shadows.join('');
    $('[data-cgb-phase]').textContent=m.phase+'°'; phase.setAttribute('aria-valuetext',m.phase+' 度');
    $('[data-cgb-hour]').textContent=fmt(m.hour);hour.setAttribute('aria-valuetext',fmt(m.hour));
    $('[data-cgb-angle]').textContent=m.angle==null?'不适用':num(m.angle)+'°';
    $('[data-cgb-total]').textContent=num(m.total,2);
    for(const t of p.querySelectorAll('[data-cgb-preset]')){
      const [, ,z,h]=poses.find(q=>q[0]===t.dataset.cgbPreset);
      t.setAttribute('aria-pressed',String(z===m.phase&&h===m.hour&&a.checked&&b.checked));
    }
  }
  for(const t of [phase,hour])t.addEventListener('input',redraw);
  for(const t of [a,b])t.addEventListener('change',redraw);
  for(const t of p.querySelectorAll('[data-cgb-preset]'))t.addEventListener('click',()=>{
    const [, ,z,h]=poses.find(q=>q[0]===t.dataset.cgbPreset);phase.value=z;hour.value=h;a.checked=b.checked=true;redraw();
  });
  $('[data-cgb-close]').addEventListener('click',()=>p.close());p.addEventListener('keydown',e=>e.stopPropagation());
  redraw();return p;
}

export function syncCygnusBObservation(app,system,id,reset) {
  if(!app)return;
  const old=mounts.get(app),show=isCygnusBOrbit(system,id);
  if(old){if(show)return;old.panel?.close();old.launch.remove();mounts.delete(app);}
  if(!show)return;
  const doc=app.ownerDocument;
  if(!doc.getElementById('cygnus-b-style')){
    const s=doc.createElement('style');s.id='cygnus-b-style';s.textContent=css;doc.head.append(s);
  }
  const launch=doc.createElement('button');launch.type='button';launch.className='cygnus-b-launch';
  launch.dataset.cygnusBObservation=id;launch.setAttribute('aria-haspopup','dialog');
  launch.textContent='Cygnus b · 双影实验';
  const mount={launch,panel:null};
  launch.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation();});
  launch.addEventListener('click',()=>{
    if(mount.panel?.open)return;
    reset?.();const p=makePanel(doc);mount.panel=p;
    p.addEventListener('close',()=>{
      p.remove();if(mount.panel===p)mount.panel=null;
      if(launch.isConnected)launch.focus({preventScroll:true});
    },{once:true});
    doc.body.append(p);p.showModal();
  });
  mounts.set(app,mount);app.append(launch);
}
