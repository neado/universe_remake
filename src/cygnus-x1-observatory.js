// The playable red/blue bridge is a game scene; this instrument compares real Cyg X-1.
export const CYGNUS_X1 = Object.freeze({
  systemId: 'cygnus-binary', atlasId: 'cygnus-binary-star', exploreId: 'bin-stars',
  periodDays: 5.599829, inclinationDeg: 27.51, eccentricity: .0189,
  donorMassSolar: 40.6, holeMassSolar: 21.2, donorRadiusSolar: 22.3,
  separationAu: .244, donorOrbitAu: .0838, holeOrbitAu: .160,
  radialAmplitudeKms: 75.21, referenceNm: 450, distanceKpc: 2.22,
});
const C = CYGNUS_X1;
const LIGHT_KMS = 299792.458;
const sources = Object.freeze({
  orbit: 'https://doi.org/10.1126/science.abb3363',
  hst: 'https://doi.org/10.1086/586690',
  chandra: 'https://dspace.mit.edu/entities/publication/9192e4b2-d005-464e-9e4c-f99ed47c9d35',
});
const LABEL = 'Cygnus X-1 · 轨道与星风';
const instances = new WeakMap();
let nextId = 0;

export function isCygnusX1Orbit(systemId, bodyId) {
  return systemId === C.systemId && bodyId === C.atlasId;
}

export function cygnusX1AtPhase(fraction) {
  const phase = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  const phi = 2 * Math.PI * phase;
  const i = C.inclinationDeg * Math.PI / 180;
  const s = Math.sin(phi), c = Math.cos(phi);
  const kms = Math.abs(s) < 1e-9 ? 0 : C.radialAmplitudeKms * s;
  const position = (a) => [a * s, a * c * Math.cos(i), a * c * Math.sin(i)];
  return {
    phase, elapsedDays: phase * C.periodDays, kms,
    wavelengthNm: C.referenceNm * (1 + kms / LIGHT_KMS),
    donor: position(C.donorOrbitAu), hole: position(-C.holeOrbitAu),
  };
}

// Only the two published HST/STIS conjunction contrasts; not a continuous wind model.
export function cygnusX1WindConjunction(foregroundHole) {
  return foregroundHole
    ? { phase: .5, foregroundHole: true, uv: '紫外风线吸收较弱', hemisphere: '朝向黑洞、受照的半球' }
    : { phase: 0, foregroundHole: false, uv: '紫外风线吸收较强', hemisphere: '背向黑洞、由恒星遮挡 X 射线的一侧' };
}

const style = `
.cygx1-launch{min-height:42px;white-space:normal}
.cygx1-orbit-launch{position:fixed;z-index:25;top:105px;left:max(61px,env(safe-area-inset-left));max-width:calc(100vw - 79px);padding:6px 12px;border:1px solid #77aac6;border-radius:10px;background:#0a2335ee;color:#e3f8ff;font:650 13px system-ui;cursor:pointer}
.cygx1-observatory{box-sizing:border-box;width:min(818px,95vw);max-width:95vw;max-height:93dvh;margin:auto;padding:clamp(13px,2.5vw,23px);overflow:auto;overscroll-behavior:contain;color:#e6f5ff;background:#0a1627;border:1px solid #547791;border-radius:17px;box-shadow:0 16px 70px #000b;font:14px/1.48 system-ui}
.cygx1-observatory::backdrop{background:#030914cb}
.cygx1-observatory header{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
.cygx1-observatory h2{font-size:clamp(17px,4vw,25px);margin:2px 0}
.cygx1-observatory small,.cygx1-observatory footer{color:#aec4d7}
.cygx1-observatory nav,.cygx1-steps{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
.cygx1-observatory button{min-height:40px;padding:4px 9px;border:1px solid #546f88;border-radius:8px;background:#172d43;color:#e9f5ff;cursor:pointer}
.cygx1-observatory button[aria-pressed=true]{color:#ffe5b7;border-color:#ffd58e;background:#29313e}
.cygx1-observatory :is(button,input,a):focus-visible,.cygx1-launch:focus-visible{outline:2px solid #ffdfa5;outline-offset:2px}
.cygx1-boundary{margin:7px 0;padding:7px 10px;background:#182b3e;border-inline-start:2px solid #96c7ec;border-radius:4px}
.cygx1-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.cygx1-grid svg{box-sizing:border-box;display:block;width:100%;height:auto;background:#061321;border:1px solid #2b4b63;border-radius:11px}
.cygx1-grid svg text{font-family:system-ui,sans-serif}
.cygx1-range{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}
.cygx1-range[hidden]{display:none}
.cygx1-range input{flex:1;min-width:100px;accent-color:#aee6ff}
.cygx1-observatory output{color:#ffe5b7;font-variant-numeric:tabular-nums}
.cygx1-observatory p{margin:7px 0}
.cygx1-observatory footer{border-top:1px solid #314b64;padding-top:7px;font-size:12px}
.cygx1-observatory a{color:#a6ddfb}
@media(max-width:600px){.cygx1-orbit-launch{top:113px;left:max(57px,env(safe-area-inset-left))}.cygx1-observatory{max-height:91dvh}.cygx1-observatory button,.cygx1-launch{min-height:44px}}
@media(max-width:580px){.cygx1-grid{grid-template-columns:minmax(0,1fr)}.cygx1-observatory{font-size:13px}}
`;

function html(doc, name, content, attrs = {}) {
  const el = doc.createElement(name);
  if (name === 'button') el.type = 'button';
  if (content) el.textContent = content;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}
function svg(host, name, attrs = {}, text) {
  const el = host.ownerDocument.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, typeof v === 'number' ? v.toFixed(3) : v);
  if (text) el.textContent = text;
  host.appendChild(el);
  return el;
}
const P = { faded: '#90aabd', muted: '#39596f', cyan: '#9fe9ff', star: '#c7f6ff', amber: '#ffd29a', white: '#e3f2ff', purple: '#d4a6ff' };
function text(at, x, y, words, color = P.white, size = 13, anchor = 'start') {
  return svg(at, 'text', { x, y, fill: color, 'font-size': size, 'text-anchor': anchor }, words);
}
function path(at, d, color, extras = {}) {
  return svg(at,'path',{ d, stroke: color, fill: 'none', 'stroke-linecap':'round', ...extras });
}
function ellipse(at, cx, cy, rx, ry, stroke, extras = {}) {
  return svg(at,'ellipse',{ cx, cy, rx, ry, stroke, fill:'none', ...extras });
}
function dot(at, cx, cy, r, fill, extras = {}) {
  return svg(at,'circle',{ cx, cy, r, fill, ...extras });
}
function setup(host, name) {
  host.replaceChildren();
  host.setAttribute('aria-label', name);
}
function gradient(at, name, definitions) {
  const defs = svg(at,'defs');
  const g = svg(defs,'radialGradient',{ id:name, cx:'34%', cy:'32%' });
  for (const [offset,color,alpha] of definitions) svg(g,'stop',{ offset,'stop-color':color,'stop-opacity':alpha });
  return `url(#${name})`;
}
function arrow(at,x1,y1,x2,y2,color,width=1.6) {
  path(at,`M${x1} ${y1}L${x2} ${y2}`,color,{'stroke-width':width});
  const a=Math.atan2(y2-y1,x2-x1);
  for(const side of [-1,1]){
    const th=a+side*.54;
    path(at,`M${x2} ${y2}L${x2-8*Math.cos(th)} ${y2-8*Math.sin(th)}`,color,{'stroke-width':width});
  }
}
function star(at,x,y,r,key){
  const glow = gradient(at,key+'-halo', [['0%',P.cyan,.42],['65%',P.cyan,.19],['100%',P.cyan,0]]);
  const base = gradient(at,key+'-star',[['0%','#ffffff',1],['57%','#bdefff',1],['100%','#4c8ccb',1]]);
  dot(at,x,y,r*1.74,glow);
  dot(at,x,y,r,base,{stroke:P.star,'stroke-width':.9});
}
function blackHole(at,x,y,r,key){
  const halo=gradient(at,key+'-disc',[['0%','#ff9b81',.64],['65%','#ffc477',.3],['100%','#ffae69',0]]);
  dot(at,x,y,r*2.5,halo);
  const angle=`rotate(-18 ${x} ${y})`;
  ellipse(at,x,y,r*1.9,r*.80,'#d88b5d',{transform:angle,opacity:.56,'stroke-width':1.3});
  ellipse(at,x,y,r*1.46,r*.65,P.amber,{transform:angle,'stroke-width':1.3});
  dot(at,x,y,r*.64,'#020409',{stroke:'#ffc98b','stroke-width':.7});
}
function plot(at,fn,steps=96,color=P.cyan,extra={}){
  const d=Array.from({length:steps+1},(_,i)=>fn(i/steps)).map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join('');
  path(at,d,color,extra);
}

function drawOrbit(at,state,key){
  setup(at,'拟合倾角下的近圆轨道，亮蓝点代表超巨星，琥珀点代表黑洞');
  text(at,16,23,'01 / 近圆轨道 · 27.51° 倾角',P.white,15);
  const cx=179,cy=124,scale=486;
  const cosi=Math.cos(C.inclinationDeg*Math.PI/180);
  for(const [a,col] of [[C.holeOrbitAu,'#88735e'],[C.donorOrbitAu,'#45839c']])
    ellipse(at,cx,cy,a*scale,a*scale*cosi,col,{'stroke-dasharray':'4 5','stroke-width':1.2});
  path(at,`M${cx-98} ${cy}H${cx+98} M${cx} ${cy-79}V${cy+79}`,'#294459',{'stroke-dasharray':'2 6'});
  dot(at,cx,cy,3,P.faded);
  text(at,cx+8,cy-3,'质心',P.faded,11);
  const [dx,dy,dz]=state.donor,[bx,by]=state.hole;
  const pos=[cx+dx*scale,cy+dy*scale],neg=[cx+bx*scale,cy+by*scale];
  path(at,`M${pos.join(' ')}L${neg.join(' ')}`,'#a2bdd0',{'stroke-dasharray':'3 5'});
  if(dz<0){star(at,...pos,14,key);blackHole(at,...neg,10,key);}
  else{blackHole(at,...neg,10,key);star(at,...pos,14,key);}
  text(at,16,216,'● 超巨星约 40.6 M☉',P.star,12);
  text(at,343,216,'● 黑洞约 21.2 M☉',P.amber,12,'end');
  text(at,16,237,'相对轨道长半轴 0.244 AU · 图标大小不按比例',P.faded,12);
}
function drawDoppler(at,state){
  setup(at,'示例吸收线随超巨星径向速度偏移，已扣整体速度');
  text(at,16,23,'02 / 蓝移与红移 · 轨道速度示意',P.white,15);
  const x=47,y=89,w=287,h=34;
  path(at,`M${x} ${y}h${w}`,P.muted,{'stroke-dasharray':'4 5'});
  path(at,`M${x} 45V136H${x+w}`,P.muted);
  for(const fraction of [0,.25,.5,.75,1]){
    const mark=x+w*fraction;
    path(at,`M${mark} 136v5`,P.muted);
    text(at,mark,155,fraction===0?'0':fraction.toFixed(2),P.faded,10,'middle');
  }
  text(at,x-4,y-h+3,'+75',P.amber,10,'end');
  text(at,x-4,y+h+3,'−75',P.cyan,10,'end');
  plot(at,t=>[x+w*t,y-Math.sin(2*Math.PI*t)*h],96,P.cyan,{'stroke-width':2});
  dot(at,x+w*state.phase,y-state.kms/C.radialAmplitudeKms*h,4.5,state.kms>0?P.amber:P.cyan,{stroke:'#fcf3d5','stroke-width':1});
  text(at,16,182,'450.000 nm 示例吸收线 · 展开波长变化',P.faded,12);
  const gx=23,gw=314,gy=211;
  path(at,`M${gx} ${gy}h${gw}`,'#324f65',{'stroke-width':7});
  path(at,`M${gx+gw/2} ${gy-11}v22`,'#738da0',{'stroke-dasharray':'2 3'});
  const observed=gx+gw/2+(state.wavelengthNm-C.referenceNm)*1100;
  path(at,`M${observed} ${gy-10}v20`,state.kms>0?P.amber:P.cyan,{'stroke-width':3});
  text(at,16,237,'← 蓝移 / 靠近',P.cyan,12);
  text(at,343,237,'远离 / 红移 →',P.amber,12,'end');
}
function drawWind(at,state,key){
  setup(at,'恒星风偏向黑洞、与受X射线照射区域的轨道面示意，不是地球视角或照片');
  const f=state.foregroundHole;
  const sx=f?239:120, bx=f?120:239, yy=123;
  text(at,16,23,'01 / 聚焦星风 · 轨道面剖示',P.white,15);
  text(at,16,43,'不是地球视角；不表示发生掩食',P.faded,12);
  const sign=f?-1:1;
  for(const k of [-2,-1,0,1,2]){
    const from=sx+sign*34, end=bx-sign*13;
    path(at,`M${from} ${yy+8*k} Q${(from+end)/2} ${yy+17*k} ${end} ${yy+2*k}`, P.cyan,{opacity:k===0?.68:.38,'stroke-width':k===0?2:1.2});
  }
  const end=sx-sign*9, wide=sx+sign*51;
  path(at,`M${bx} ${yy} L${wide} 63 Q${end} ${yy} ${wide} 183 Z`,P.purple,{fill:P.purple,'fill-opacity':.1,'stroke-width':1.1,'stroke-dasharray':'4 4'});
  arrow(at,sx+sign*52,yy,bx-sign*20,yy,P.cyan);
  star(at,sx,yy,26,key);
  blackHole(at,bx,yy,12,key);
  arrow(at,52,186,20,186,P.white,1.2);
  text(at,59,190,'示意观测方向',P.faded,11);
  text(at,16,216,'— 聚焦星风（推断）',P.cyan,12);
  text(at,343,216,'┈ 受 X 射线照射（示意）',P.purple,12,'end');
  text(at,16,237,'没有把游戏里的红巨星 L1 桥当作实测',P.faded,12);
}
function drawUv(at,state){
  setup(at,'哈勃在两个合位的紫外风线定性对照，没有伪造光谱');
  text(at,16,23,'02 / 哈勃 STIS · 紫外风线',P.white,15);
  text(at,16,44,'高/软态，两次合位的观测对照',P.faded,12);
  for(const [i,item] of [cygnusX1WindConjunction(false),cygnusX1WindConjunction(true)].entries()){
    const active=item.foregroundHole===state.foregroundHole;
    const y=66+i*75;
    svg(at,'rect',{x:16,y,width:328,height:60,rx:8,fill:active?'#20394a':'#0d2031',stroke:active?P.cyan:P.muted});
    text(at,27,y+21,item.foregroundHole?'0.50 · 黑洞在近侧':'0.00 · 黑洞在远侧',active?P.cyan:P.faded,12);
    text(at,27,y+44,item.uv,active?P.white:P.faded,15);
  }
  text(at,16,237,'改变的是吸收线强度；不是风完全消失',P.faded,12);
}

function installStyle(doc){
  if(doc.querySelector('style[data-cygx1-style]')) return;
  const el=html(doc,'style',style,{'data-cygx1-style':''});
  doc.head.appendChild(el);
}
function openCygnus(launch,resetInput,onClose){
  const doc=launch.ownerDocument;
  installStyle(doc);
  resetInput?.();
  const key='cygx1-'+(++nextId);
  const d=html(doc,'dialog','',{class:'cygx1-observatory','aria-labelledby':key+'-title'});
  const head=html(doc,'header'), left=html(doc,'div');
  const close=html(doc,'button','关闭',{'aria-label':'关闭'});
  left.append(html(doc,'small','天鹅座 X 射线双星 · HDE 226868'),html(doc,'h2',LABEL,{id:key+'-title'}));
  head.append(left,close);
  const boundary=html(doc,'p','游戏飞行中的红蓝双星、L1 吸积桥及附近行星是虚构景观。实有系统是蓝超巨星与黑洞；主要靠聚焦星风供给吸积。',{class:'cygx1-boundary','data-cygx1-boundary':''});
  const nav=html(doc,'nav','',{'aria-label':'观测模式'});
  const orbitButton=html(doc,'button','轨道与多普勒',{'data-cygx1-mode':'orbit'});
  const windButton=html(doc,'button','紫外与星风',{'data-cygx1-mode':'wind'});
  nav.append(orbitButton,windButton);
  const views=html(doc,'div','',{class:'cygx1-grid'});
  const scene=svg(views,'svg',{viewBox:'0 0 360 250',role:'img'});
  const graph=svg(views,'svg',{viewBox:'0 0 360 250',role:'img'});
  const row=html(doc,'div','',{class:'cygx1-range'});
  const sliderId=key+'-phase';
  const slider=html(doc,'input','',{id:sliderId,type:'range',min:0,max:100,step:1,value:0});
  const value=html(doc,'output','',{for:sliderId,'data-cygx1-output':''});
  row.append(html(doc,'label','改变轨道相位',{for:sliderId}),slider);
  const steps=html(doc,'div','',{class:'cygx1-steps',role:'group','aria-label':'关键相位'});
  const notes=html(doc,'p','',{'aria-live':'polite','data-cygx1-note':''});
  const footer=html(doc,'footer');
  footer.append(doc.createTextNode('实测输入与模型分开：近圆轨道与示例谱线不是实测曲线；星风不画成实拍图，也不测出质量转移速率。 · '));
  for(const [label,href] of [['动力学论文',sources.orbit],['哈勃紫外',sources.hst],['钱德拉谱线',sources.chandra]]){
    if(footer.lastElementChild) footer.append(doc.createTextNode(' · '));
    footer.append(html(doc,'a',label,{href,rel:'noopener noreferrer',target:'_blank'}));
  }
  d.append(head,boundary,nav,views,row,steps,value,notes,footer);
  let orbit=true, foregroundHole=false;
  const phaseButtons=[];
  const formatSign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1);
  const render=()=>{
    row.hidden=!orbit;
    orbitButton.setAttribute('aria-pressed',String(orbit));
    windButton.setAttribute('aria-pressed',String(!orbit));
    if(orbit){
      const info=cygnusX1AtPhase(Number(slider.value)/100);
      drawOrbit(scene,info,key);
      drawDoppler(graph,info);
      value.textContent=`相位 ${info.phase.toFixed(2)} · ${info.elapsedDays.toFixed(3)} 天 · ${formatSign(info.kms)} km/s · ${info.wavelengthNm.toFixed(3)} nm`;
      notes.textContent='观测拟合：周期 5.599829 天、视向半振幅 75.21 km/s、倾角 27.51°。圆轨近似忽略小偏心率 0.0189 和系统整体速度；正速度表示远离。';
      phaseButtons.forEach(({btn,p})=>btn.setAttribute('aria-pressed',String(Number(slider.value)===p)));
    }else{
      const info=cygnusX1WindConjunction(foregroundHole);
      drawWind(scene,info,key);
      drawUv(graph,info);
      value.textContent=`相位 ${info.phase.toFixed(2)} · ${info.uv}`;
      notes.textContent=`这一侧是${info.hemisphere}。HST/STIS 比较两个合位的紫外线吸收：黑洞在近侧时，受照风中部分离子进一步电离，吸收变弱。钱德拉谱线也提供星风证据；图中颜色和形状仅为示意。`;
      phaseButtons.forEach(({btn,p})=>btn.setAttribute('aria-pressed',String(p===(foregroundHole?50:0))));
    }
  };
  function setMode(nextOrbit){
    orbit=nextOrbit;
    steps.replaceChildren();
    phaseButtons.length=0;
    const choices=orbit?[[0,'0.00 · 黑洞远侧'],[25,'0.25 · 最大红移'],[50,'0.50 · 黑洞近侧'],[75,'0.75 · 最大蓝移']]
      :[[0,'黑洞在远侧'],[50,'黑洞在近侧']];
    for(const [p,label] of choices){
      const btn=html(doc,'button',label,{'data-cygx1-phase':String(p)});
      btn.addEventListener('click',()=>{
        if(orbit) slider.value=String(p);
        else foregroundHole=(p===50);
        render();
      });
      steps.append(btn);
      phaseButtons.push({btn,p});
    }
    render();
  }
  const obs=doc.defaultView?.MutationObserver ? new doc.defaultView.MutationObserver(()=>{
    if(!launch.isConnected && d.open) d.close();
  }) : null;
  orbitButton.addEventListener('click',()=>setMode(true));
  windButton.addEventListener('click',()=>setMode(false));
  slider.addEventListener('input',render);
  close.addEventListener('click',()=>d.close());
  d.addEventListener('keydown',(e)=>{
    if(e.key==='Escape'){
      e.preventDefault();
      e.stopPropagation();
      d.close();
    }else if(e.key!=='Tab') e.stopPropagation();
  });
  d.addEventListener('keyup',(e)=>e.stopPropagation());
  d.addEventListener('close',()=>{
    obs?.disconnect();
    d.remove();
    if(launch.isConnected && !doc.querySelector('dialog[open]')) launch.focus({preventScroll:true});
    onClose(d);
  },{once:true});
  setMode(true);
  doc.body.append(d);
  d.showModal();
  obs?.observe(doc.body,{childList:true,subtree:true});
  return d;
}
function makeLaunch(doc,id,resetInput,fixed){
  const button=html(doc,'button','轨道与星风 · 对照 X-1',{
    class:fixed?'cygx1-launch cygx1-orbit-launch':'btn-ghost cygx1-launch',
    'data-cygnus-x1-observation':id,'aria-haspopup':'dialog',
  });
  const mount={button,panel:null};
  button.addEventListener('keydown',e=>{
    if(e.key===' '||e.key==='Enter') e.stopPropagation();
  });
  button.addEventListener('click',()=>{
    if(!mount.panel?.open) mount.panel=openCygnus(button,resetInput,(closed)=>{
      if(mount.panel===closed) mount.panel=null;
    });
  });
  return mount;
}
export function createCygnusX1Observation(id,resetInput,doc=globalThis.document){
  return doc && id===C.exploreId ? makeLaunch(doc,id,resetInput,false).button : null;
}
export function syncCygnusX1Observation(app,systemId,id,resetInput){
  if(!app) return;
  const active=isCygnusX1Orbit(systemId,id);
  const existing=instances.get(app);
  if(existing){
    if(active) return;
    existing.panel?.close();
    existing.button.remove();
    instances.delete(app);
  }
  if(!active) return;
  installStyle(app.ownerDocument);
  const mount=makeLaunch(app.ownerDocument,id,resetInput,true);
  app.append(mount.button);
  instances.set(app,mount);
}
