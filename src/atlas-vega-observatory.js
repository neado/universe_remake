import { VEGA_MIRI_JPEG } from './atlas-vega-observation-image.js';

// Monnier et al. 2012 Table 2 concordance fit, not direct image photometry.
const R_EQ = 2.726, R_POLE = 2.418, T_POLE = 10070, T_EQ = 8910;
const V_EQ = 2 * Math.PI * R_EQ * 695700 / (.71 * 86400);
const Q = R_POLE / R_EQ, K = 1 / (Q * Q) - 1;
const OBS_URL = 'https://science.nasa.gov/asset/hubble/vega-webb-compass-image/';
const CREDIT = 'NASA, ESA, CSA, STScI, K. Su (University of Arizona), A. Gáspár (University of Arizona)';
const state = new WeakMap();
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const radians = d => clamp(d,0,90) * Math.PI / 180;

export function vegaProjection(degrees) {
  const angle = radians(degrees), sin = Math.sin(angle), cos = Math.cos(angle);
  return { sin, cos, ratio: Math.hypot(cos, Q * sin), projectedVelocity: V_EQ * sin };
}
export function vegaSurfaceSample(x, y, basis) {
  // Solve the front intersection of an orthographic sightline and an oblate
  // ellipsoid whose rotation axis projects vertically onto the screen.
  const {sin, cos} = basis, a = 1 + K*cos*cos, b = K*y*sin*cos;
  const c = x*x + y*y + K*y*y*sin*sin - 1, disc = b*b - a*c;
  if(disc<0)return null;
  const z = (Math.sqrt(disc)-b)/a, p = y*sin+z*cos, lat = clamp(p*p/(Q*Q),0,1);
  const gy = y+K*p*sin, gz = z+K*p*cos, limb = clamp(gz/Math.hypot(x,gy,gz),0,1);
  const t4 = T_EQ**4 + lat*(T_POLE**4-T_EQ**4);
  return { temperature: t4 ** .25, brightness: t4 / T_POLE**4 * (.49 + .51*limb**.60) };
}
const smooth = (a,b,x) => { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
export function vegaDustSketch(r) {
  // A toy illustrative warm component and broad belt with a shallow dip.
  // These relative weights are not inferred surface brightness or a fit.
  const warm = .73*Math.exp(-r/49);
  const belt = .32*smooth(73,95,r)*(1-smooth(150,179,r));
  const dip = 1-.27*Math.exp(-.5*((r-60)/7)**2);
  return (warm+belt+.09*Math.exp(-r/128))*dip*(1-smooth(193,250,r));
}

function drawVega(canvas, mode, value, darkening) {
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const {width:w,height:h}=canvas;
  const cx=w*.5, cy=h*.485;
  const pixels=ctx.createImageData(w,h);
  const star = mode==='star';
  const basis=vegaProjection(value), diskAspect=Math.max(.15,Math.cos(radians(value)));
  const starPx=w*.306, diskPx=w*.445;
  for(let j=0;j<h;j++) {
    const y = cy-j-.5;
    for(let i=0;i<w;i++) {
      const x=i+.5-cx, p=(j*w+i)*4;
      const a=Math.hypot(x/w,y/h), backdrop=Math.max(0,1-a*2);
      let r=5+7*backdrop,g=11+14*backdrop,b=22+18*backdrop;
      if(star){
        const sample=vegaSurfaceSample(x/starPx,y/starPx,basis);
        if(sample){
          const hbw = darkening ? sample.brightness : .78;
          const hot = darkening ? clamp((sample.temperature-T_EQ)/(T_POLE-T_EQ),0,1) : .45;
          r=(211-11*hot)*Math.sqrt(hbw);
          g=(217+14*hot)*Math.sqrt(hbw);
          b=(244+11*hot)*Math.sqrt(hbw);
        } else {
          const dist=Math.hypot(x,y/basis.ratio)/starPx;
          const glow=Math.exp(-31*Math.max(0,dist-1));
          r+=34*glow; g+=57*glow; b+=101*glow;
        }
      } else {
        const dist=Math.hypot(x,y/diskAspect)*250/diskPx;
        const dust=vegaDustSketch(dist);
        const haze=Math.pow(Math.max(0,dust),.78);
        r+=252*haze; g+=148*haze; b+=73*haze;
        if(Math.hypot(x,y)<7){r=230;g=239;b=255;}
      }
      pixels.data[p]=r; pixels.data[p+1]=g; pixels.data[p+2]=b; pixels.data[p+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  function marker(text,x,y){
    ctx.font='15px system-ui,sans-serif';
    ctx.fillStyle='#e9f1ff';
    ctx.fillText(text,x,y);
  }
  if(star){
    if(value>=1){
      ctx.strokeStyle='#9fbcd8a8';ctx.setLineDash([5,5]);
      ctx.beginPath();ctx.moveTo(cx,cy-166);ctx.lineTo(cx,cy+166);ctx.stroke();
      ctx.setLineDash([]);
      marker('投影自转轴',cx+8,cy-154);
    }else marker('极轴与视线近重合',18,25);
    marker('形状与色调为模型',18,h-18);
  } else {
    ctx.strokeStyle='#d4e1f0aa';ctx.setLineDash([5,5]);
    for(const r of [60,80,170]){
      const px=diskPx * r / 250;
      ctx.beginPath();ctx.ellipse(cx,cy,px,px*diskAspect,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.setLineDash([]);
    marker('60 AU',cx+diskPx*60/250+8,cy-15);
    marker('80–170 AU 尘带',18,h-42);
    marker('轴向和亮度为几何示意',18,h-18);
  }
}

const css=[
  '.vega-launch{position:absolute;z-index:7;left:max(14px,env(safe-area-inset-left));top:55%;min-height:44px;padding:8px 12px;border-radius:8px;border:1px solid #abc6e0;background:#101d32ec;color:#edf4ff;pointer-events:auto}',
  '#app:is(.hud-hidden,.clean-view,.warp-active) .vega-launch{display:none}',
  '.vega-observatory{box-sizing:border-box;width:min(680px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:94dvh;overflow:auto;overflow-wrap:anywhere;overscroll-behavior:contain;background:linear-gradient(140deg,#182b46,#0a1527 72%);color:#edf4ff;border:1px solid #748ba6;border-radius:15px;padding:clamp(13px,2.4vw,23px);font:14px/1.5 system-ui,sans-serif}',
  '.vega-observatory::backdrop{background:#020610c9}',
  '.vega-observatory header,.vega-observatory .vega-controls{display:flex;align-items:center;justify-content:space-between;gap:8px}',
  '.vega-observatory header>div{min-width:0}.vega-observatory h2{font-size:clamp(18px,3vw,23px);margin:2px 0 4px}',
  '.vega-observatory p,.vega-observatory figcaption,.vega-observatory footer{margin:4px 0;color:#c9d9ec}',
  '.vega-observatory small{color:#ffdf9d}.vega-observatory button{min-height:42px;padding:6px 10px;border:1px solid #6a829e;border-radius:6px;color:#edf4ff;background:#101e32}',
  '.vega-observatory button[aria-pressed=true]{border-color:#ffdc91;color:#ffdc91;background:#24334a}',
  '.vega-observatory :is(button,input,a):focus-visible{outline:2px solid #ffe7b1;outline-offset:2px}',
  '.vega-observatory nav{display:flex;flex-wrap:wrap;gap:6px;margin:11px 0 8px}.vega-observatory nav button{flex:1 1 auto;max-width:100%;min-width:0;white-space:normal}',
  '.vega-observatory figure{margin:0}.vega-observatory :is(img,canvas){display:block;box-sizing:border-box;width:min(100%,435px,44dvh);height:auto;margin:auto;background:#081326;border:1px solid #4b6381;border-radius:9px}',
  '.vega-observatory .vega-controls{flex-wrap:wrap;margin:5px 0}.vega-observatory input[type=range]{flex:1;min-width:50px;height:36px;accent-color:#ffe09c;touch-action:pan-y}',
  '.vega-observatory output{color:#ffe2a6;font-variant-numeric:tabular-nums}',
  '.vega-observatory footer{border-top:1px solid #435873;padding-top:6px;margin-top:8px;font-size:13px}',
  '.vega-observatory a{color:#aadaff;text-underline-offset:2px}',
  '.vega-observatory [hidden]{display:none!important}',
  '@media(max-width:680px){.vega-launch{font-size:12px;top:57%}.vega-observatory{font-size:13px}.vega-observatory button{min-height:44px}.vega-observatory :is(img,canvas){width:min(100%,32dvh)}}',
].join('\n');

function openVega(slot) {
  const doc=slot.button.ownerDocument, panel=doc.createElement('dialog');
  panel.className='vega-observatory'; panel.dataset.vegaPanel='vega-star';
  panel.setAttribute('aria-labelledby','vega-observation-heading');
  panel.innerHTML='<header><div><small>实有恒星 · A0 V 主序星 · 约 25 光年</small><h2 id="vega-observation-heading">织女星 · 自转与碎屑盘</h2></div><button type="button" data-close autofocus>关闭</button></header><nav aria-label="织女星观测模式"></nav><figure><canvas width="464" height="420" role="img"></canvas><img hidden width="700" height="700" alt="JWST MIRI F2550W 织女星周围的暖尘和中央饱和掩模"><figcaption hidden></figcaption></figure><div class="vega-controls"><input type="range" min="0" max="90" step=".1" aria-label="从极轴看过去的视角"><output></output><button type="button" data-secondary>均匀亮度</button></div><p data-note role="status"></p><footer></footer>';
  const $=s=>panel.querySelector(s), canvas=$('canvas'), photo=$('img'), caption=$('figcaption'), slider=$('input');
  const modes=[['star','光球自转模型'],['observed','Webb 碎屑盘实拍'],['dust','碎屑盘倾角示意'],['facts','观测与设定']];
  const links=[
    ['CHARA/MIRC 拟合','https://arxiv.org/abs/1211.6055'],
    ['JWST/MIRI 论文','https://doi.org/10.3847/1538-4357/ad8cde'],
    ['NASA·哈勃和韦布对照','https://science.nasa.gov/asset/hubble/hubble-and-webb-observations-of-vega-circumstellar-disk/'],
  ];
  for(const [name,url] of links){
    const link=doc.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=name;
    if($('footer').childNodes.length)$('footer').append(' · ');$('footer').append(link);
  }
  const cc=doc.createElement('a');cc.href=OBS_URL;cc.target='_blank';cc.rel='noopener noreferrer';cc.textContent=CREDIT;
  caption.append(cc);
  let mode='star', gravity=true, frame=0;
  const secondary=$('[data-secondary]');
  function paint(){
    frame=0;
    drawVega(canvas,mode,Number(slider.value),gravity);
  }
  function update(){
    const value=Number(slider.value), note=$('[data-note]');
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.vegaMode===mode));
    canvas.hidden=mode==='observed'||mode==='facts';
    photo.hidden=caption.hidden=mode!=='observed';
    $('.vega-controls').hidden=canvas.hidden;
    secondary.hidden=mode!=='star';
    secondary.setAttribute('aria-pressed',String(!gravity));
    secondary.textContent=gravity?'均匀亮度':'重力昏暗';
    if(mode==='star'){
      const p=vegaProjection(value);
      canvas.setAttribute('aria-label','织女星扁球光球 · '+value.toFixed(1)+' 度视角示意');
      slider.setAttribute('aria-label','模型中相对恒星极轴的视角');
      $('output').textContent=value.toFixed(1)+'° · v sin i ≈ '+p.projectedVelocity.toFixed(1)+' km/s';
      note.textContent='干涉测量联合拟合：地球视角约 6.2°，赤道半径约 2.726、极半径约 2.418 倍太阳。极区较热；可转到侧视比较。画面和速度投影是示意，并非实拍。';
    }else if(mode==='dust'){
      canvas.setAttribute('aria-label','同一尘带假想几何 · '+value.toFixed(1)+' 度示意');
      slider.setAttribute('aria-label','与恒星极轴无关的虚拟尘埃盘倾角');
      $('output').textContent='虚拟倾角 '+value.toFixed(1)+'°';
      note.textContent='约 60 AU 处有浅弱亮度凹陷，80–170 AU 是宽外尘带。虚拟倾角只比较同一盘的投影，不是实测盘倾角、恒星自转轴对齐证据或行星位置。';
    }else if(mode==='observed'){
      if(!photo.getAttribute('src'))photo.src=VEGA_MIRI_JPEG;
      note.textContent='实拍数据的假色展示 · JWST/MIRI F2550W（25.5 µm）。中央黑区是饱和导致数据缺失，不能读成真实空洞。约 60 AU 的浅弱凹陷也不是已确认行星。';
    }else{
      note.textContent='真实：快速自转的织女星和它的碎屑盘。观测没有发现游戏中的 Vega b/c/d 或其卫星；不能把平滑盘当作排除一切行星。游戏近轨体积、光环和任务为设定。';
    }
    slider.setAttribute('aria-valuetext',$('output').textContent);
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(!canvas.hidden)frame=requestAnimationFrame(paint);
  }
  const buttons=modes.map(([id,label])=>{
    const b=doc.createElement('button');b.type='button';b.textContent=label;b.dataset.vegaMode=id;
    b.addEventListener('click',()=>{
      mode=id;slider.max=mode==='dust'?'80':'90';slider.value=mode==='star'?'6.2':'0';gravity=true;update();
    });$('nav').append(b);return b;
  });
  photo.addEventListener('error',()=>{
    if(mode==='observed')$('[data-note]').textContent='离线图像暂未加载。通过实拍署名链接查看 NASA 原图。';
  });
  slider.value='6.2';
  slider.addEventListener('input',update);
  secondary.addEventListener('click',()=>{gravity=!gravity;update();});
  $('[data-close]').addEventListener('click',()=>panel.close());
  panel.addEventListener('keydown',e=>e.stopPropagation());
  panel.addEventListener('close',()=>{
    if(frame)cancelAnimationFrame(frame);
    panel.remove();if(slot.panel===panel)slot.panel=null;
  },{once:true});
  doc.body.append(panel);slot.panel=panel;panel.showModal();update();
}

export function syncVegaObservation(app,systemId,bodyId,reset) {
  const valid=systemId==='vega'&&bodyId==='vega-star', existing=state.get(app);
  if(existing){
    if(valid)return;
    existing.panel?.close();existing.button.remove();state.delete(app);
  }
  if(!valid)return;
  const doc=app.ownerDocument;
  if(!doc.getElementById('vega-observatory-css')){
    const style=doc.createElement('style');style.id='vega-observatory-css';style.textContent=css;doc.head.append(style);
  }
  const button=doc.createElement('button');button.type='button';button.className='vega-launch';button.dataset.vegaObservation='vega-star';
  button.textContent='织女星观测台';button.setAttribute('aria-haspopup','dialog');
  const slot={button,panel:null};
  button.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter')e.stopPropagation();});
  button.addEventListener('click',()=>{if(!slot.panel){reset?.();openVega(slot);}});
  app.append(button);state.set(app,slot);
}
