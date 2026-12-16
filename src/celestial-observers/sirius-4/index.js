// Sirius IV's native orbital instrument; all cloud geometry and opacity are fictional.
export const sources = Object.freeze({
  neptune: 'https://science.nasa.gov/asset/webb/neptune-close-up-nircam/',
  physics: 'https://doi.org/10.1016/j.icarus.2003.07.006',
  sirius: 'https://science.nasa.gov/missions/hubble/measuring-a-white-dwarf-star/',
});
const depths = Object.freeze({ high: .13, middle: .48, deep: .87 });
const views = Object.freeze({ direct: 1, slant: .42 });
const opticalDepth = Object.freeze({ window: .13, band: 2.18 });
const defaultState = Object.freeze({ layer: 'high', view: 'direct', methane: true });
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t); };

export function isSiriusIV(spec, body) {
  const authored = body?.body ?? body; // native G wraps the authored record
  return spec?.id === 'sirius' && spec.isCatalogPreset === true && body?.id === 'sirius-4' &&
    (body.systemId == null || body.systemId === spec.id) && authored?.id === body.id && authored.landable === false;
}

// Normalized teaching geometry, not a retrieval: incoming light is vertical,
// outgoing light uses μ; divide by two to make the straight two-way path 1.
export function cloudLayerModel(state = defaultState) {
  const depth = depths[state.layer] ?? depths.high;
  const mu = views[state.view] ?? views.direct;
  const airmass = (1 + 1/mu)/2;
  const factors = band => {
    const path = airmass * (state.methane === false ? 0 : opticalDepth[band]);
    return { cloud: Math.exp(-depth*path), deck: Math.exp(-path) };
  };
  const window = factors('window'), band = factors('band');
  const ratios = transfer => transfer.cloud/transfer.deck;
  return { depth, mu, airmass, window, band, contrastRatio: ratios(band)/ratios(window) };
}

// Same reflectance, covering fraction and fixed calibration in both frames;
// methane attenuates each reflected component by its overlying column.
export function cloudRadiance(deckAlbedo, cloudAlbedo, coverage, transfer) {
  return (1-coverage)*deckAlbedo*transfer.deck + coverage*cloudAlbedo*transfer.cloud;
}

function hash(x, y) {
  let v = Math.imul(x, 198491317) ^ Math.imul(y, 6542989) ^ 0x664d3f;
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
  return ((v ^ (v >>> 15)) >>> 0)/4294967295;
}
function noise(x, y) {
  const ix=Math.floor(x), iy=Math.floor(y);
  const u=smooth(0,1,x-ix), v=smooth(0,1,y-iy);
  return lerp(lerp(hash(ix,iy),hash(ix+1,iy),u),lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v);
}
function markCloud(x,y,cx,cy,sx,sy,tilt) {
  const m=x-cx, n=y-cy+tilt*m+.36*m*m;
  return Math.exp(-((m/sx)**2 + (n/sy)**2));
}
function fields(x,y,z) {
  const warp=(noise(4.5*x+7,7*y-4)-.5)*.25+(noise(11*x-4,15*y+9)-.5)*.09;
  const tx=x+.10*Math.sin(7*y)+.12*(1-z), ty=y+warp+.044*Math.sin(6*x+5*y);
  const mild=noise(8*tx+14,19*ty-2);
  const fibre=.43*noise(15*tx+9,43*ty-5)+.36*noise(31*tx-7,104*ty+12)+.21*noise(64*tx+1,166*ty-19);
  const curl=.50+.50*Math.sin(29*ty+7*noise(tx*2+8,ty*4));
  const shadow=markCloud(x,ty,-.31,.02,.24,.09,-.49);
  const deck=clamp(.38+curl*.19 + (mild-.5)*.22 + (fibre-.5)*.24 - .21*shadow);
  const threads=clamp((fibre-.18)*1.68);
  // Inferred only from Neptune's patchy high clouds as a morphology cue.
  const patch=markCloud(x,y,.37,.29,.36,.064,-.18);
  const plume=markCloud(x,y,-.50,-.20,.28,.079,.23);
  const polar=markCloud(x,y,.05,-.67,.65,.077,-.02);
  const streak=markCloud(x,y,-.13,.56,.57,.033,.03);
  const tail=markCloud(x,y,.43,.21,.30,.036,.48);
  const cloud=clamp((patch*.94 + plume*.66 +polar*.69+streak*.37+tail*.34)*
    (.57+.82*threads)*(.74+.24*mild),0,.96);
  return [deck,cloud,.82+.17*threads];
}

const esc = Object.freeze({ w:356, h:248, r:111 });
function sampleDisk() {
  const {w,h,r}=esc, stamp=new Float32Array(w*h*4);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){
    const x=(i-w/2)/r, y=(j-h/2)/r, rho=Math.hypot(x,y);
    const k=4*(j*w+i);
    if(rho>=1)continue;
    const z=Math.sqrt(1-rho*rho);
    const [deck,cov,cloud]=fields(x,y,z);
    stamp[k]=deck; stamp[k+1]=cov; stamp[k+2]=cloud;
    stamp[k+3]=(0.35+0.65*z**.42)*smooth(1,0.986,rho);
  }
  return stamp;
}
function renderDisk(canvas,stamp,transfer) {
  const {w,h,r}=esc, ctx=canvas.getContext('2d');
  if(!ctx)return;
  const frame=ctx.createImageData(w,h);
  for(let k=0;k<frame.data.length;k+=4){
    if(!stamp[k+3])continue;
    const I=clamp(cloudRadiance(stamp[k],stamp[k+2],stamp[k+1],transfer)*stamp[k+3]);
    // Fixed absolute gain (no auto-stretch between filters or states).
    const v=Math.pow(I,.72);
    frame.data[k]=6+(234*v**1.24);
    frame.data[k+1]=10+(244*v);
    frame.data[k+2]=23+(230*v**.76);
    frame.data[k+3]=255;
  }
  ctx.putImageData(frame,0,0);
  ctx.strokeStyle='#65899f';ctx.lineWidth=.8;
  ctx.beginPath();ctx.arc(w/2,h/2,r+.5,0,Math.PI*2);ctx.stroke();
  for(const [x,y,label] of [[.37,.29,'A'],[-.04,-.35,'B']]){
    const X=w/2+x*r,Y=h/2+y*r;
    ctx.strokeStyle=label==='A'?'#f8cc8f':'#85dae5';
    ctx.lineWidth=1;ctx.setLineDash([2,3]);ctx.beginPath();ctx.arc(X,Y,14,0,Math.PI*2);ctx.stroke();
    ctx.setLineDash([]);ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 13px monospace';ctx.fillText(label,X+17,Y+4);
  }
}

const css = `
button[data-sirius-depth-entry] {position:fixed;top:84px;left:50%;transform:translateX(-50%);z-index:15;background:#101f30;color:#e5f6ff;border:1px solid #5c98aa;padding:8px 14px;border-radius:99px;cursor:pointer;font:600 13px/1.3 system-ui,sans-serif;letter-spacing:.04em;white-space:nowrap}
dialog[data-sirius-depth-dialog]{width:min(824px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;box-sizing:border-box;padding:clamp(12px,2.2vw,23px);color:#edf6fb;background:linear-gradient(138deg,#152a3b,#0d1729 53%,#131b28);border:1px solid #4c7184;border-radius:16px;overflow:auto;overscroll-behavior:contain;font:14px/1.46 system-ui,sans-serif;box-shadow:0 15px 85px #010713c9}
dialog[data-sirius-depth-dialog]::backdrop{background:#050a14b8}
.sirius-depth-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
.sirius-depth-kicker{color:#84d6de;font-size:11px;font-weight:750;letter-spacing:.16em}
.sirius-depth-head h2{font-size:clamp(20px,4.8vw,31px);line-height:1.17;margin:.18em 0 .25em;letter-spacing:.024em}
.sirius-depth-hint,.sirius-depth-boundary{margin:0 0 10px;color:#c1d8e4}
.sirius-depth-boundary{padding:7px 9px;background:#26364083;border-left:2px solid #f6c48e;font-size:12px}
.sirius-depth-viewports{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.sirius-depth-viewports figure{position:relative;box-sizing:border-box;border:1px solid #3b6278;border-radius:10px;margin:0;background:radial-gradient(ellipse at center,#1a2b3f,#090f1d 75%);overflow:hidden}
.sirius-depth-viewports figcaption{color:#a4e1ed;font-weight:700;font-size:12px;background:#192e41;padding:5px 8px}
.sirius-depth-viewports figure:last-child figcaption{color:#ffd5a3;background:#312b38}
.sirius-depth-viewports canvas{width:100%;height:auto;display:block}
.sirius-depth-controls{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:center;margin:10px 0}
.sirius-depth-controls [role=group]{display:flex;gap:4px;align-items:center;flex-wrap:wrap}
.sirius-depth-controls b{font-size:12px;color:#b9d5e2;margin-right:3px}
dialog[data-sirius-depth-dialog] button{color:#c8deec;background:#17293c;border:1px solid #47657c;border-radius:6px;padding:5px 8px;font:600 12px/1.35 system-ui,sans-serif;cursor:pointer}
dialog[data-sirius-depth-dialog] button[aria-pressed=true]{background:#a2dadb;color:#101c2c;border-color:#bfeded}
.sirius-depth-data{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:stretch;gap:8px}
.sirius-depth-read{display:grid;align-content:center;gap:2px;min-width:0;padding:7px 9px;border:1px solid #365565;border-radius:8px;background:#071320a8;font-size:12px}
.sirius-depth-read strong{font-size:15px;color:#ffdaac}
.sirius-depth-geometry{border:1px solid #365565;border-radius:8px;background:#071320a8;box-sizing:border-box;padding:3px 5px;width:100%;height:84px}
.sirius-depth-note{color:#a9c2d4;margin:7px 0 0;font-size:11px}
.sirius-depth-note a{color:#abdee9;text-decoration:underline}
dialog[data-sirius-depth-dialog] :is(a,button):focus-visible,button[data-sirius-depth-entry]:focus-visible{outline:2px solid #ffe0ae;outline-offset:2px}
@media(max-width:560px){button[data-sirius-depth-entry]{top:74px}.sirius-depth-data{grid-template-columns:1fr}.sirius-depth-geometry{height:73px}.sirius-depth-hint{font-size:12px}.sirius-depth-viewports figcaption{font-size:11px}}
`;
function node(doc,tag,content='',attr={}) {
  const el=doc.createElement(tag);
  el.textContent=content;
  for(const [k,v] of Object.entries(attr))el.setAttribute(k,v);
  return el;
}
function setDiagram(svg, model, methane) {
  const y=26+model.depth*36;
  const shift=(model.mu===1?18:58);
  // Only fixed strings and controlled finite geometry; no external/user markup.
  svg.innerHTML=`<text x="8" y="16" fill="#a4d7e1">示意剖面 · 云在甲烷中的相对深度</text>
  <path d="M10 26 H235 M10 62 H235" stroke="#446177" stroke-dasharray="4 3"/>
  <path d="M10 62 H235 V26 H10Z" fill="${methane?'#405980':'#44535c'}" opacity=".32"/>
  <path d="M89 20 V${y} L${89+shift} 20" stroke="#a6ecf0" stroke-width="1.6" fill="none"/>
  <path d="M84 ${y-5} L89 ${y} L94 ${y-5}" stroke="#a6ecf0" fill="none"/>
  <path d="M70 ${y} h38" stroke="#ffd19c" stroke-width="4" stroke-linecap="round"/>
  <text x="196" y="57" fill="#bed2e1">深云底</text><text x="115" y="${Math.min(59,y+4)}" fill="#ffe0ab">A 云</text>`;
}
const panelByApp=new WeakMap();

function buildPanel(doc,launcher) {
  const dialog=node(doc,'dialog','',{'data-sirius-depth-dialog':'','aria-labelledby':'sirius-depth-title'});
  const top=node(doc,'header','',{class:'sirius-depth-head'});
  const heading=node(doc,'div');
  heading.append(node(doc,'div','SIRIUS IV  /  SOLUTION 04',{class:'sirius-depth-kicker'}),
    node(doc,'h2','从甲烷暗处找云',{id:'sirius-depth-title'}));
  const close=node(doc,'button','关闭',{type:'button','data-sirius-depth-close':''});
  top.append(heading,close);
  const hint=node(doc,'p','把 A 云压低，与 B 背景比较；不改云的形状、反照率或曝光。斜视只加长甲烷路径，不挪相机。',{class:'sirius-depth-hint'});
  const boundary=node(doc,'p','Sirius A／B 是实测双星；Sirius IV、Frostbite 及下方云图均为虚构。Webb 的海王星高云是实拍类比；下图合成强弱带，不是 NIRCam 数据、Sirius IV 实测或超临界层检出。',{class:'sirius-depth-boundary','data-sirius-depth-boundary':''});
  const disks=node(doc,'section','',{class:'sirius-depth-viewports','aria-label':'同一云图的两个模拟波段'});
  const canvases=['甲烷弱带 · 参照窗','甲烷强带 · 高云优先'].map((label,i)=>{
    const f=node(doc,'figure');
    const c=node(doc,'canvas','',{width:esc.w,height:esc.h,role:'img','aria-label':label,'data-sirius-depth-disk':i?'band':'window'});
    f.append(node(doc,'figcaption',label),c);disks.append(f);return c;
  });
  const controls=node(doc,'div','',{class:'sirius-depth-controls'});
  const group=(name)=>{const g=node(doc,'div','',{role:'group','aria-label':name});g.append(node(doc,'b',name));controls.append(g);return g;};
  const layerGroup=group('A 云高度'), viewGroup=group('视线');
  const gas=node(doc,'button','甲烷吸收',{type:'button','data-sirius-depth-gas':''});
  controls.append(gas);
  const data=node(doc,'div','',{class:'sirius-depth-data'});
  const read=node(doc,'output','',{class:'sirius-depth-read',role:'status','data-sirius-depth-read':''});
  const headline=node(doc,'strong'), numbers=node(doc,'span'), detail=node(doc,'span');
  read.append(headline,numbers,detail);
  const diagram=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  diagram.setAttribute('viewBox','0 0 245 71');diagram.setAttribute('class','sirius-depth-geometry');
  diagram.setAttribute('role','img');diagram.setAttribute('aria-label','A 云在甲烷气柱中移动的剖面');
  diagram.style.font='10px system-ui,sans-serif';
  data.append(read,diagram);
  const footer=node(doc,'footer','两个带同一色阶。相对亮度非绝对反射率；亮斑也可能来自云粒、成分或厚度，不能单独反演高度。｜',{class:'sirius-depth-note'});
  [['Webb 海王星',sources.neptune],['Keck 高云研究',sources.physics],['Hubble 天狼星 B',sources.sirius]].forEach(([label,href],i)=>{
    if(i)footer.append(doc.createTextNode(' · '));
    footer.append(node(doc,'a',label,{href,target:'_blank',rel:'noopener noreferrer'}));
  });
  const state={...defaultState};
  const layerButtons=[],viewButtons=[];
  function add(group, buttons, label, key, value) {
    const b=node(doc,'button',label,{type:'button',['data-sirius-depth-'+key]:value});
    b.addEventListener('click',()=>{state[key]=value;repaint();});
    buttons.push([value,b]);group.append(b);
  }
  [['high','高云'],['middle','中层'],['deep','深云']].forEach(([v,n])=>add(layerGroup,layerButtons,n,'layer',v));
  [['direct','直视'],['slant','斜视']].forEach(([v,n])=>add(viewGroup,viewButtons,n,'view',v));
  gas.addEventListener('click',()=>{state.methane=!state.methane;repaint();});
  const stamp=sampleDisk();
  const points=[[.37,.29],[-.04,-.35]].map(([x,y])=>fields(x,y,Math.sqrt(1-x*x-y*y)));
  function repaint(){
    const model=cloudLayerModel(state);
    const ratio=transfer=>points.map(([d,c,a])=>cloudRadiance(d,a,c,transfer)).reduce((a,b)=>a/b);
    renderDisk(canvases[0],stamp,model.window);renderDisk(canvases[1],stamp,model.band);
    const hi=ratio(model.window), lo=ratio(model.band);
    headline.textContent=!state.methane?'关甲烷：两幅回到同一图':lo/hi>=2 ?'强带留下高云，背景退暗':lo/hi>=1.5 ?'中等遮蔽：A 云仍可辨':'深层云与背景一同衰减';
    numbers.textContent='A／B 亮度 · 弱带 '+hi.toFixed(2)+'×｜强带 '+lo.toFixed(2)+'×';
    detail.textContent='模型气柱 '+Math.round(model.depth*100)+'%｜相对光程 '+model.airmass.toFixed(2)+'×';
    layerButtons.forEach(([v,b])=>b.setAttribute('aria-pressed',String(v===state.layer)));
    viewButtons.forEach(([v,b])=>b.setAttribute('aria-pressed',String(v===state.view)));
    gas.setAttribute('aria-pressed',String(state.methane));
    setDiagram(diagram,model,state.methane);
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{dialog.remove();if(launcher.isConnected)launcher.focus();});
  dialog.append(top,hint,boundary,disks,controls,data,footer);
  repaint();
  return dialog;
}

export function syncSiriusIVObservation(app,spec,body,resetInput) {
  const old=panelByApp.get(app);
  if(!isSiriusIV(spec,body)){
    if(old){
      old.launcher.remove();
      if(old.dialog?.open)old.dialog.close();
      old.dialog?.remove();
      panelByApp.delete(app);
    }
    return;
  }
  if(old)return;
  const doc=app.ownerDocument;
  if(!doc.querySelector('style[data-sirius-depth-style]'))doc.head.append(node(doc,'style',css,{'data-sirius-depth-style':''}));
  const launcher=node(doc,'button','Sirius IV · 找高云',{type:'button','data-sirius-depth-entry':'sirius-4','aria-haspopup':'dialog'});
  const state={launcher,dialog:null};
  launcher.addEventListener('click',()=>{
    if(!launcher.isConnected || panelByApp.get(app)!==state || state.dialog?.open)return;
    resetInput?.();
    state.dialog=buildPanel(doc,launcher);
    app.append(state.dialog);
    state.dialog.showModal();
  });
  app.append(launcher);
  panelByApp.set(app,state);
}
