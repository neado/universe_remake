export const M2 = Object.freeze({
  id:'cygd-ii', name:'Cygnus M2', systemId:'cygnus-binary', parentId:'cygnus-d',
  route:'atlas-orbit:cygd-ii', classification:'fictional-satellite'
});
export function isCygnusM2Orbit({view,systemId,body}={}) {
  return view==='orbit' && systemId===M2.systemId && body?.id===M2.id
    && body.isMoon===true && body.parentId===M2.parentId;
}
export const ELEVATIONS=Object.freeze([14,34,60]);
export const STATIONS=Object.freeze([
  {percent:5,label:'环外校准'},{percent:12,label:'外环薄幕'},{percent:19,label:'狭缝'},
  {percent:25,label:'密环'},{percent:50,label:'母星遮挡'},{percent:76,label:'出掩'}].map(Object.freeze));
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const tau=Math.PI*2;
const hash=(i,k)=>{const h=Math.sin(i*127.1+k*311.7)*43758.5453;return h-Math.floor(h)};
const bump=(r,c,w)=>Math.exp(-((r-c)*(r-c))/(w*w));
export function sampleOccultation(percent,elevation=34) {
  if(!Number.isFinite(percent)||!Number.isFinite(elevation)) throw new TypeError('Finite position and elevation required');
  const position=clamp(percent,0,100), alpha=clamp(elevation,10,80), x=2.8*(position/50-1);
  const radius=Math.hypot(x,.47);
  if(radius<=1) return {position,elevation:alpha,x,radius,kind:'disk',vertical:null,transmission:0};
  if(radius<1.27||radius>2.39) return {position,elevation:alpha,x,radius,kind:'clear',vertical:0,transmission:1};
  const gap=bump(radius,1.805,.039);
  const vertical=(.11+.45*bump(radius,1.42,.11)+.92*bump(radius,1.57,.115)
    +.34*bump(radius,1.94,.095)+.24*bump(radius,2.23,.123)
    +.047*Math.cos((radius-1.27)*78)**2)*(1-.974*gap);
  const transmission=Math.exp(-vertical/Math.sin(alpha*Math.PI/180));
  return {position,elevation:alpha,x,radius,kind:vertical<.066?'gap':'ring',vertical,transmission};
}
export function sampleCurve(elevation,segments=192) {
  if(!Number.isInteger(segments)||segments<2||segments>4096)throw new RangeError('2–4096 curve intervals expected');
  return Array.from({length:segments+1},(_,i)=>sampleOccultation(i*100/segments,elevation));
}
const groups=Object.freeze({
  clear:['无环阻挡','unobscured'],
  ring:['环粒子衰减','attenuated'],
  gap:['低光深环隙','gap'],
  disk:['母星不透明遮挡','opaque']
});
const modes=Object.freeze({light:'透过率',depth:'法向光深',geometry:'几何校准'});
const phaseColor={clear:'#a6f4d7',ring:'#edc1ff',gap:'#88f0e1',disk:'#f3ab97'};

function makeCanvas(doc,w,h) {
  const canvas=doc.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas 2D unavailable');
  return [canvas,ctx];
}
function gradient(ctx,x,y,a,b,stops){
  const g=ctx.createRadialGradient(x,y,a,x,y,b);
  stops.forEach(([at,color])=>g.addColorStop(at,color));return g;
}
function text(ctx,s,x,y,fill='#a4b6d1',size=13) {
  ctx.font='600 '+size+'px ui-monospace, monospace';ctx.fillStyle=fill;ctx.fillText(s,x,y);
}
function sphere(doc,size,moon=false) {
  const [canvas,ctx]=makeCanvas(doc,size,size), d=ctx.createImageData(size,size), p=d.data;
  const craters=[[-.48,.33,.23],[.22,.47,.105],[.44,-.42,.19],[-.36,-.49,.17],[.01,-.11,.27],[-.57,.01,.08]];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
    const x=(i+.5-size/2)/(size/2-.4), y=(size/2-j-.5)/(size/2-.4);
    const r=x*x+y*y;if(r>=1)continue;
    const z=Math.sqrt(1-r), k=(i+j*size)*4;
    const grit=Math.sin(x*145+y*123+z*300)*Math.sin(x*91-y*209)*.08;
    const light=.10+.90*Math.max(0,-.63*x+.34*y+.70*z)**.9;
    let value, frost;
    if(moon){
      let scar=0;
      for(const [u,v,w] of craters){
        const a=Math.hypot((x-u)*.93,y-v)/(w*(.88+.12*z));
        if(a>.7&&a<1.31)scar+=bump(a,1,.095)*.17;
        if(a<1)scar-=.15*(1-a*.55);
      }
      const canyon=bump(y+.19*Math.sin(x*8+z*5)+.18,0,.029)+.52*bump(y-.39+.15*Math.sin(x*15+z*3),0,.020);
      const terrain=.73+.11*Math.sin(13*x+18*z+.5*Math.sin(17*y))+.07*Math.cos(22*y+3*x)+grit+scar-.28*canyon;
      value=terrain*light;
      frost=(1-light)*(.13+.14*(1-z));
      p[k]=15+194*value+26*frost;p[k+1]=11+173*value+50*frost;p[k+2]=22+186*value+125*frost;
    }else{
      const lane=.43+.15*Math.sin((y+.08*Math.sin(x*5+z*3))*30)+.08*Math.sin(y*109+z*2)+grit*.28;
      const storm=bump(x+.28,0,.18)*bump(y+.19,0,.068)*.18;
      value=(lane+storm)*light;
      frost=(1-z)**4*.09;
      p[k]=13+191*value+110*frost;p[k+1]=15+201*value+152*frost;p[k+2]=32+237*value+102*frost;
    }
    p[k+3]=Math.min(255,(1-r)*size*185);
  }
  ctx.putImageData(d,0,0);return canvas;
}

const W=1024,H=430, PLANET_X=585, PLANET_Y=220, PLANET_R=92;
function createSky(canvas,doc) {
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas 2D unavailable');
  const [layer,bg]=makeCanvas(doc,W,H);
  bg.fillStyle=gradient(bg,345,70,15,820,[[0,'#322244'],[.37,'#20192d'],[.68,'#11192c'],[1,'#090d1a']]);bg.fillRect(0,0,W,H);
  bg.save();bg.translate(531,126);bg.rotate(-.24);bg.scale(1,.30);
  for(let j=0;j<7;j++){
    const x=-225+j*73,y=-32+j*3,r=162+j*16;
    bg.fillStyle=gradient(bg,x,y,0,r,[[0,'#b0678e33'],[.3,'#a05e9125'],[.66,'#724dc017'],[1,'#5d449900']]);bg.fillRect(x-r,y-r,r*2,r*2);
  }
  bg.restore();
  for(let i=0;i<230;i++){
    const x=W*hash(i,2),y=H*hash(i,7),v=hash(i,13);
    bg.fillStyle='rgba('+(i%6?'177,198,226,':'246,187,209,')+(.10+.54*v*v).toFixed(2)+')';
    bg.beginPath();bg.arc(x,y,.30+v*v*.95,0,tau);bg.fill();
  }
  const planet=sphere(doc,240,false), moon=sphere(doc,240,true);
  bg.save();bg.translate(PLANET_X,PLANET_Y);bg.rotate(-.246);
  const rings=(mode)=>{
    for(let i=0;i<92;i++){
      const r=1.275+i*.0122;
      const gap=bump(r,1.805,.04);
      if(gap>.82)continue;
      const band=bump(r,1.46,.103)*.26+bump(r,1.59,.099)*.29+bump(r,2.15,.17)*.21;
      const v=(.15+band+.10*hash(i,30))* (1-gap*.92)*(mode==='front'?1:.69);
      bg.strokeStyle='rgba('+(i%5===0?'227,180,218,':'147,184,233,')+v.toFixed(3)+')';
      bg.lineWidth=1.15;bg.beginPath();
      bg.ellipse(0,0,PLANET_R*r,PLANET_R*r*.37,0,mode==='front'?0:Math.PI,mode==='front'?Math.PI:tau);
      bg.stroke();
    }
  };
  rings('back');
  bg.drawImage(planet,-PLANET_R,-PLANET_R,PLANET_R*2,PLANET_R*2);
  rings('front');
  bg.restore();
  bg.drawImage(moon,-68,193,258,258);
  bg.strokeStyle='#c0acc74d';bg.lineWidth=1;bg.beginPath();
  bg.moveTo(117,323);bg.lineTo(194,353);bg.lineTo(304,353);bg.stroke();
  text(bg,'CYGNUS M2  /  OBSERVER',191,376,'#dbbcd8',12);
  text(bg,'CYGNUS d',785,291,'#c6cbe5',15);
  text(bg,'PROJECTED RINGS',785,309,'#9cabc5',11);
  text(bg,'SYNTHETIC OPTICS LAB',29,31,'#dfd1ec',13);
  text(bg,'NOT TO SCALE',867,398,'#a9b3ca',12);
  bg.strokeStyle='#a6abc160';bg.beginPath();bg.moveTo(29,402);bg.lineTo(132,402);bg.stroke();
  return (reading,mode) => {
    ctx.drawImage(layer,0,0);
    const trackY=PLANET_Y+43, markX=PLANET_X+reading.x*PLANET_R;
    ctx.lineWidth=1;ctx.setLineDash([3,6]);ctx.strokeStyle='#d6cae979';ctx.beginPath();
    ctx.moveTo(PLANET_X-258,trackY);ctx.lineTo(PLANET_X+258,trackY);ctx.stroke();ctx.setLineDash([]);
    const c=phaseColor[reading.kind];
    if(mode==='geometry'){
      ctx.strokeStyle='#ad92ddaa';ctx.lineWidth=1;ctx.setLineDash([4,5]);ctx.beginPath();
      ctx.moveTo(PLANET_X,PLANET_Y);ctx.lineTo(PLANET_X,trackY);ctx.lineTo(markX,trackY);ctx.closePath();ctx.stroke();ctx.setLineDash([]);
      text(ctx,'R / b / x',PLANET_X-27,PLANET_Y-18,'#ecd5ff');
    }
    ctx.fillStyle=gradient(ctx,markX,trackY,0,26,[[0,c+'96'],[.26,c+'51'],[1,c+'00']]);ctx.fillRect(markX-27,trackY-27,54,54);
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(markX,trackY,3.5,0,tau);ctx.fill();
    ctx.strokeStyle=c;ctx.lineWidth=1;ctx.beginPath();ctx.arc(markX,trackY,11,0,tau);ctx.stroke();
    ctx.beginPath();ctx.moveTo(markX,trackY-15);ctx.lineTo(markX,trackY-37);ctx.stroke();
    text(ctx,'BACKGROUND STAR',clamp(markX-52,328,835),trackY-44,c,12);
    text(ctx,reading.position.toFixed(0).padStart(3,'0')+'%  /  '+groups[reading.kind][1].toUpperCase(),329,398,c,13);
  };
}

const CW=1024,CH=164;
function createPlot(canvas,doc) {
  const ctx=canvas.getContext('2d');
  const [layer,bg]=makeCanvas(doc,CW,CH);const left=48,right=1003,top=25,bottom=130,w=right-left,h=bottom-top;
  let cache='', rebuilds=0;
  const value=(d,m)=>m==='depth'?(d.vertical===null?null:clamp(d.vertical/1.28)):m==='geometry'?clamp(d.radius/2.9):d.transmission;
  return {
    paint(reading,mode){
      const key=mode+':'+(mode==='light'?reading.elevation:'static');
      if(key!==cache){
        rebuilds++;cache=key;
        bg.fillStyle='#111525';bg.fillRect(0,0,CW,CH);
        bg.strokeStyle='#8c8db63c';bg.lineWidth=1;
        for(let i=0;i<=4;i++){const y=top+i*h*.25;bg.beginPath();bg.moveTo(left,y);bg.lineTo(right,y);bg.stroke()}
        for(let i=0;i<=10;i++){const x=left+i*w*.1;bg.beginPath();bg.moveTo(x,top);bg.lineTo(x,bottom);bg.stroke()}
        const samples=sampleCurve(reading.elevation);let drawing=false;bg.beginPath();bg.lineWidth=2;
        bg.strokeStyle=mode==='depth'?'#efbfff':mode==='geometry'?'#ecb18d':'#8af3d5';
        for(const p of samples){
          const v=value(p,mode),x=left+w*p.position/100;
          if(v===null){drawing=false;continue}
          const y=bottom-h*v;
          if(drawing)bg.lineTo(x,y);else{bg.moveTo(x,y);drawing=true}
        }
        bg.stroke();
        text(bg,mode==='depth'?'TAU':mode==='geometry'?'R / Rplanet':'T / T0',left,15,'#ddd2ec',12);
        text(bg,'0%',left,151);text(bg,'50%',left+w*.5-13,151);text(bg,'100%',right-36,151);
        text(bg,mode==='depth'?'1.28':mode==='geometry'?'2.9':'1.0',5,top+5);
        text(bg,'0',14,bottom+3);
      }
      ctx.drawImage(layer,0,0);
      const x=left+w*reading.position/100;ctx.strokeStyle=phaseColor[reading.kind];
      ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();
      const v=value(reading,mode);
      if(v!==null){ctx.fillStyle=phaseColor[reading.kind];ctx.beginPath();ctx.arc(x,bottom-h*v,4.5,0,tau);ctx.fill()}
    },
    get rebuilds(){return rebuilds}
  };
}

const CSS=":host{display:block;font:14px/1.5 system-ui,\"Noto Sans SC\",sans-serif;color:#f4eafa;--muted:#beaecb;--accent:#efe0fc}\n*{box-sizing:border-box}\narticle{max-width:1080px;margin:auto;border:1px solid #543d5e;border-radius:14px;background:linear-gradient(154deg,#2b2035,#171629 50%);padding:clamp(12px,2.4vw,25px);box-shadow:0 14px 52px #080710b0}\nheader,footer{display:flex;justify-content:space-between;align-items:center;gap:8px}\np,h2,figure,dl,dd{margin:0}.micro,footer span{color:#eab2d6;letter-spacing:.12em;font:600 11px/1.5 ui-monospace,monospace}\nh2{font-size:clamp(23px,4.2vw,46px);line-height:1.08;margin:6px 0 12px;letter-spacing:-.025em}\nh2 span{font-size:.46em;color:#c7afd6;vertical-align:.18em;letter-spacing:.04em}\n.disclaim{display:flex;flex-wrap:wrap;gap:4px 14px;background:#3b2842;color:#ead8ee;padding:8px 11px;border-left:3px solid #d79bbc;margin-bottom:11px;font-size:12px}\n.disclaim strong{color:#f6cfdf}.sky,.plot{overflow:hidden;border:1px solid #50415f;border-radius:8px;background:#171625}\ncanvas{width:100%;height:auto;display:block}figcaption{padding:5px 9px;color:var(--muted);font-size:11px}\n.instruments{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:9px 0}\nfieldset{border:none;margin:0;padding:0;min-width:0}legend,.slider{color:#e5d5ef;font-size:12px;font-weight:700}\n.chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}button{color:var(--accent);font:inherit;font-size:12px;border:1px solid #72597e;background:#30263c;border-radius:5px;padding:5px 8px;cursor:pointer;white-space:nowrap}\nbutton:hover{border-color:#e5b8ec}button[aria-pressed=true]{background:#e9bfe5;border-color:#f7dafa;color:#321d35;font-weight:750}\nbutton:focus-visible,input:focus-visible{outline:2px solid #bbf8e8;outline-offset:2px}\n.slider{display:flex;gap:12px;align-items:center;margin:8px 0 0;white-space:nowrap}\n.slider input{width:100%;margin:0;accent-color:#f0c3eb}\n.readings{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:5px;margin:8px 0}\n.readings div{min-width:0;padding:4px 8px;background:#2f243b;border:1px solid #493754;border-radius:4px}\ndt{color:var(--muted);font-size:11px}dd{min-height:1.5em;font-weight:720;font-size:clamp(12px,1.6vw,16px);color:#eee2f3}\n.hint{color:var(--muted);font-size:12px;min-height:2em}\n@media(max-width:530px){h2 span{display:block;font-size:.54em;margin-top:4px}.instruments{gap:5px}.readings{grid-template-columns:1fr 1fr}.sky figcaption{font-size:10px}article{padding:10px}.micro,footer span{font-size:9px}}";
export function mountCygnusM2(host,{onExit,returnFocus,focus=true}={}) {
  if(!host?.ownerDocument||typeof host.append!=='function')throw TypeError('M2 requires a DOM host');
  const doc=host.ownerDocument, el=doc.createElement('section'), isFocus=returnFocus??doc.activeElement;
  const root=el.attachShadow({mode:'open'});el.setAttribute('aria-label','Cygnus M2 外环掩星台');
  root.innerHTML='<style>'+CSS+'</style><article><header><div><p class="micro">ATLAS DRIFT / CYGNUS BINARY / EXTREME</p>'+
  '<h2>Cygnus M2 <span>外环掩星台</span></h2></div><button type="button" data-exit>退出观测 ↗</button></header>'+
  '<div class="disclaim"><strong>虚构卫星 · 合成测光</strong><span>不是实测星历、天文照片或预报</span></div>'+
  '<figure class="sky"><canvas width="1024" height="430" role="img" aria-label="虚构 Cygnus d 环、Cygnus M2 月面和背景恒星连线示意"></canvas>'+
  '<figcaption>M2 近轨仪器视场 / 亮点是扫过环平面的背景星；构图不按比例。</figcaption></figure>'+
  '<div class="instruments"><fieldset><legend>图层</legend><div class="chips">'+
  Object.entries(modes).map(([id,label])=>'<button type="button" data-mode="'+id+'">'+label+'</button>').join('')+
  '</div></fieldset><fieldset><legend>视线仰角</legend><div class="chips">'+ELEVATIONS.map(a=>'<button type="button" data-angle="'+a+'">'+a+'°</button>').join('')+
  '</div></fieldset></div><figure class="plot"><canvas width="1024" height="164" role="img" aria-label="背景星光在虚构环和盘面上的模型剖面；下方显示当前读数"></canvas></figure>'+
  '<label class="slider">扫线位置 <input type="range" min="0" max="100" step="1" value="25"></label>'+
  '<div class="chips stops">'+STATIONS.map(x=>'<button type="button" data-percent="'+x.percent+'">'+x.label+'</button>').join('')+'</div>'+
  '<dl class="readings" role="status" aria-live="polite"><div><dt>状态</dt><dd data-kind></dd></div>'+
  '<div><dt>透过率</dt><dd data-transmit></dd></div><div><dt>光深 τ</dt><dd data-depth></dd></div><div><dt>径向距离</dt><dd data-radius></dd></div></dl>'+
  '<p class="hint"></p><footer><span>CYGD-II / LOCAL MODEL ONLY</span><button type="button" data-reset>复位仪器</button></footer></article>';
  const [sky,plot]=[...root.querySelectorAll('canvas')];
  const paintSky=createSky(sky,doc),scope=createPlot(plot,doc);
  const slider=root.querySelector('input'), closeButton=root.querySelector('[data-exit]');
  const buttonList=[...root.querySelectorAll('[data-mode],[data-angle],[data-percent]')];
  let position=25,elevation=34,mode='light',active=true;
  const ctl=new AbortController(), signal=ctl.signal;
  const update=()=>{
    const r=sampleOccultation(position,elevation);paintSky(r,mode);scope.paint(r,mode);
    const k=groups[r.kind][0], t=(r.transmission*100).toFixed(1)+'%';
    slider.value=position;slider.setAttribute('aria-valuetext',position+'%，'+k+'，透过率 '+t);
    for(const b of buttonList){
      b.setAttribute('aria-pressed',String(b.dataset.mode===mode||b.dataset.angle===String(elevation)||b.dataset.percent===String(position)));
    }
    root.querySelector('[data-kind]').textContent=k;root.querySelector('[data-transmit]').textContent=t;
    root.querySelector('[data-depth]').textContent=r.vertical===null?'—':r.vertical.toFixed(3);
    root.querySelector('[data-radius]').textContent=r.radius.toFixed(2)+' R';
    root.querySelector('.hint').textContent=mode==='depth'?'粉色是模型法向光深；母星盘面不使用环粒子参数。':mode==='geometry'?'R 为环面中模拟径向距离（母星半径单位）；仰角控制透过率而非轨道。':'低仰角让光在粒子层中走得更长。密环让背景星变暗，环隙与环外可看见恢复。';
  };
  const remove=restore=>{
    if(!active)return;
    active=false;ctl.abort();el.remove();
    if(restore&&isFocus?.isConnected&&typeof isFocus.focus==='function')isFocus.focus({preventScroll:true});
  };
  const dispose=()=>remove(Boolean(root.activeElement)||el.matches(':focus'));
  const close=()=>{if(!active)return;remove(true);onExit?.()};
  for(const b of buttonList)b.addEventListener('click',()=>{
    if(b.dataset.mode)mode=b.dataset.mode;
    else if(b.dataset.angle)elevation=Number(b.dataset.angle);
    else position=Number(b.dataset.percent);
    update();
  },{signal});
  slider.addEventListener('input',()=>{position=Number(slider.value);update()},{signal});
  root.querySelector('[data-reset]').addEventListener('click',()=>{position=25;elevation=34;mode='light';update()},{signal});
  closeButton.addEventListener('click',close,{signal});
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close()}
  },{signal});
  update();host.append(el);if(focus)closeButton.focus({preventScroll:true});
  return Object.freeze({element:el,dispose,diagnostics:()=>Object.freeze({plotRebuilds:scope.rebuilds})});
}
