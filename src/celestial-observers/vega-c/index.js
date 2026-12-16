const stateMap=new WeakMap();
const arc=Math.PI/180;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const numeric=(x,lo,hi,fallback=0)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,lo,hi):fallback;
export const isVegaC=(system,id)=>system==='vega'&&id==='vega-c';
export const declination=(tilt,season)=>Math.asin(Math.sin(numeric(tilt,0,180)*arc)*Math.sin(numeric(season,0,360)*arc))/arc;
export function rotationDayFraction(latitude,delta){
  const f=numeric(latitude,-90,90)*arc,d=numeric(delta,-90,90)*arc;
  const center=Math.sin(f)*Math.sin(d),swing=Math.cos(f)*Math.cos(d);
  if(swing<1e-12)return center>1e-12?1:center< -1e-12?0:.5;
  return Math.acos(clamp(-center/swing,-1,1))/Math.PI;
}
const dID='vega-c-seasons';
const refs=[
  ['NASA／Hubble：天王星 2014 与 2022','https://science.nasa.gov/asset/hubble/uranus-nov-2014-and-nov-2022/'],
  ['NASA：行星轴倾与季节','https://science.nasa.gov/helio-and-you-seasons-on-earth-mars-and-beyond/'],
  ['NASA／Hubble 与 Webb：织女星碎屑盘','https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/']
];
const style=[
'.vc-seasons-launch{position:absolute;left:16px;bottom:max(90px,env(safe-area-inset-bottom));z-index:7;min-height:44px;padding:7px 13px;border:1px solid #8bb8d0;border-radius:9px;background:#122638ef;color:#dcfcff;pointer-events:auto}',
'#app:is(.hud-hidden,.clean-view,.warp-active) .vc-seasons-launch{display:none}',
'#vega-c-seasons{width:min(770px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;box-sizing:border-box;background:linear-gradient(145deg,#102b39,#111b31 66%);color:#e7f5ff;border:1px solid #729ab5;border-radius:18px;padding:15px;font:14px/1.42 system-ui,sans-serif}',
'#vega-c-seasons::backdrop{background:#060c19ca}',
'#vega-c-seasons header{display:flex;align-items:start;justify-content:space-between;gap:10px}',
'#vega-c-seasons h2{margin:3px 0;font-size:clamp(18px,4vw,29px);line-height:1.16}',
'#vega-c-seasons p{margin:7px 0}',
'#vega-c-seasons small,#vega-c-seasons a{color:#acf4f5}',
'#vega-c-seasons button{min-height:42px;color:#def6ff;background:#1d4658;border:1px solid #7098ba;border-radius:8px;padding:5px 9px;touch-action:manipulation}',
'#vega-c-seasons button[aria-pressed=true]{background:#24656b;border-color:#a1faf1}',
'#vega-c-seasons button:focus-visible,#vega-c-seasons input:focus-visible{outline:2px solid white;outline-offset:2px}',
'#vega-c-seasons .vcs-views,#vega-c-seasons .vcs-inputs{display:grid;grid-template-columns: minmax(0,.8fr) minmax(0,1fr);gap:9px}',
'#vega-c-seasons .vcs-region{position:relative;border-radius:11px;padding:5px 7px;background:#0c1a2d;border:1px solid #446479;min-width:0}',
'#vega-c-seasons .vcs-region b{display:block;color:#c0edf5;font-size:13px;padding:2px 4px}',
'#vega-c-seasons svg,#vega-c-seasons canvas{display:block;width:100%;height:auto;max-height:32vh;object-fit:contain}',
'#vega-c-seasons .vcs-row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}',
'#vega-c-seasons input{width:100%;accent-color:#aaf3ec;display:block;min-height:28px}',
'#vega-c-seasons output{display:block;background:#1b3e50;border-radius:9px;padding:7px 10px;color:#e3ffff;font-weight:650}',
'@media(max-width:520px){.vc-seasons-launch{left:10px;bottom:calc(147px + env(safe-area-inset-bottom))}#vega-c-seasons{padding:9px}#vega-c-seasons .vcs-views{grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:4px}#vega-c-seasons .vcs-region{padding:2px}#vega-c-seasons .vcs-region b{font-size:11px;padding:2px}#vega-c-seasons p{font-size:12px}#vega-c-seasons button{padding:3px 5px;min-height:44px}}'
].join('\n');
const seasonal=(tilt,pos,lat)=>rotationDayFraction(lat,declination(tilt,pos));
function globe(canvas,delta,latitude){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,R=103,cx=w/2,cy=h/2+.5,img=ctx.createImageData(w,h),v=img.data;
 const d=delta*arc, cs=Math.cos(d),sn=Math.sin(d);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5-cx)/R,n=(cy-y-.5)/R,r=u*u+n*n;
  if(r>=1)continue;
  const z=Math.sqrt(1-r),light=clamp(.935*u*cs+.355*z*cs+n*sn,0,1),l=Math.asin(n);
  const clouds=.5+.16*Math.sin(64*l+2.4*Math.sin(9*u+4*z))+.12*Math.cos(24*l+4*u)+.08*Math.sin(119*l+15*u);
  const g=(y*w+x)*4,b=.1+.9*Math.pow(light,.56),s=(.63+.37*z);
  v[g]=(17+53*clouds)*b*s+5;v[g+1]=(87+82*clouds)*b*s+12;v[g+2]=(130+100*clouds)*b*s+22;v[g+3]=255;
 }
 ctx.clearRect(0,0,w,h);ctx.putImageData(img,0,0);
 ctx.lineWidth=2;ctx.strokeStyle='#80d9ec';ctx.beginPath();ctx.arc(cx,cy,R,0,2*Math.PI);ctx.stroke();
 const my=cy-R*Math.sin(latitude*arc),span=R*Math.cos(latitude*arc);
 ctx.save();ctx.setLineDash([5,4]);ctx.strokeStyle='#ffe0a0';ctx.beginPath();ctx.moveTo(cx-span,my);ctx.lineTo(cx+span,my);ctx.stroke();ctx.restore();
 ctx.fillStyle='#ffe0a0';ctx.beginPath();ctx.arc(cx,my,3.6,0,2*Math.PI);ctx.fill();
 ctx.fillStyle='#b3dfeb';ctx.font='13px system-ui';ctx.fillText('北',cx+8,19);ctx.fillText('南',cx+8,h-8);
}
function graph(svg,tilt,season,latitude){
 const L=48,W=346,X=p=>L+W*p/360,Y=v=>187-146*v;
 const p=Array.from({length:181},(_,i)=>(i?'L':'M')+X(i*2).toFixed(2)+','+Y(seasonal(tilt,i*2,latitude)).toFixed(2)).join(' ');
 const ticks=[0,.25,.5,.75,1].map(t=>'<path stroke="#304b62" d="M48 '+Y(t)+'H394"/><text x="45" y="'+(Y(t)+4)+'" text-anchor="end">'+t*100+'%</text>').join('');
 const seasons=[0,90,180,270,360].map(t=>'<path d="M'+X(t)+' 41V187" stroke="#284357"/><text x="'+X(t)+'" y="206" text-anchor="middle">'+t+'°</text>').join('');
 const z=Y(seasonal(tilt,season,latitude)),x=X(season);
 svg.innerHTML='<rect width="412" height="231" rx="12" fill="#0c1a2d"/><g fill="#baddf0" font-size="13">'+ticks+seasons+'<text x="49" y="25">单次自转的日照比例</text><text x="222" y="224" text-anchor="middle">示例公转相位</text></g>'+
  '<path d="'+p+'L394,187H48Z" fill="#3695a23b"/><path d="'+p+'" fill="none" stroke="#8be9e1" stroke-width="3"/><path d="M'+x+' 42V187" stroke="#ffcf8b" stroke-width="2" stroke-dasharray="5 5"/><circle cx="'+x+'" cy="'+z+'" r="5" fill="#ffdd9c" stroke="#223442" stroke-width="2"/>';
}
function panel(doc){
 const box=doc.createElement('dialog');box.id=dID;box.setAttribute('aria-labelledby','vcs-title');
 box.innerHTML='<header><div><small>Vega c · 虚构冰巨星 / 太阳照明几何类比</small><h2 id="vcs-title">把行星侧过来，白昼会有多长？</h2></div><button type="button" data-vcs-close>关闭</button></header>'+
  '<p>在同一个示意冰巨星上移动纬度，比较不同轴倾和公转相位下的一次自转。</p>'+
  '<div class="vcs-views"><div class="vcs-region"><b>瞬时照明 · 金线为选中纬度</b><canvas width="266" height="239" role="img" aria-label="带有昼夜边界和所选纬度的假想冰巨星示意"></canvas></div><div class="vcs-region"><b>该纬度 · 一轨内的日照比例</b><svg viewBox="0 0 412 231" role="img" aria-label="随公转相位变化的昼长比例"></svg></div></div>'+
  '<div class="vcs-row" role="group" aria-label="假设轴倾"><button type="button" data-vcs-tilt="0">轴倾 0°</button><button type="button" data-vcs-tilt="45">轴倾 45°</button><button type="button" data-vcs-tilt="82">轴倾 82°</button></div>'+
  '<div class="vcs-inputs"><label>公转相位 <input data-vcs-season type="range" min="0" max="360" value="90"></label><label>考察纬度 <input data-vcs-lat type="range" min="-89" max="89" value="65"></label></div>'+
  '<div class="vcs-row" role="group" aria-label="公转相位预置"><button type="button" data-vcs-point="0">北半球春分</button><button type="button" data-vcs-point="90">北半球夏至</button><button type="button" data-vcs-point="270">北半球冬至</button></div><output aria-live="polite"></output>'+
  '<p>真实类比：NASA 资料给出天王星轴倾约 98°，逆向自转；这里的 82° 只展示相近的极端照明几何，不等同于测定自转方向。哈勃比较过天王星不同季节的极区外观。上图忽略折射、热惯性、云层反馈和环影，不预测温度。Vega c、其自转轴和云带是游戏示意；真实织女星观察到的是碎屑盘，不是这个行星。</p>'+
  '<p>'+refs.map(([n,u])=>'<a href="'+u+'" target="_blank" rel="noreferrer">'+n+'</a>').join(' · ')+'</p>';
 const phase=box.querySelector('[data-vcs-season]'),lat=box.querySelector('[data-vcs-lat]');let tilt=82;
 const update=()=>{
  const p=Number(phase.value),f=Number(lat.value),d=declination(tilt,p),day=rotationDayFraction(f,d),percent=100*day;
  globe(box.querySelector('canvas'),d,f);graph(box.querySelector('svg'),tilt,p,f);
  box.querySelector('output').textContent='轴倾 '+tilt+'° · 轨道 '+p+'° · '+(f===0?'赤道':(f<0?'南纬 ':'北纬 ')+Math.abs(f)+'°')+' · '+percent.toFixed(0)+'% 日照'+(day===1?'（极昼）':day===0?'（极夜）':'')+' · 直射纬度 '+d.toFixed(1)+'°';
  box.querySelectorAll('[data-vcs-tilt]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.vcsTilt)===tilt)));
  box.querySelectorAll('[data-vcs-point]').forEach(b=>b.setAttribute('aria-pressed',String(String(p)===b.dataset.vcsPoint)));
  phase.setAttribute('aria-valuetext',p+' 度');lat.setAttribute('aria-valuetext',f+' 度');
 };
 box.querySelectorAll('input').forEach(e=>e.addEventListener('input',update));
 box.querySelectorAll('[data-vcs-tilt]').forEach(b=>b.addEventListener('click',()=>{tilt=Number(b.dataset.vcsTilt);update()}));
 box.querySelectorAll('[data-vcs-point]').forEach(b=>b.addEventListener('click',()=>{phase.value=b.dataset.vcsPoint;update()}));
 box.querySelector('[data-vcs-close]').addEventListener('click',()=>box.close());box.addEventListener('keydown',e=>e.stopPropagation());update();return box;
}
export function syncVegaCObservation(app,system,id,reset){
 if(!app)return;
 const old=stateMap.get(app);
 if(!isVegaC(system,id)){if(old){old.dialog?.remove();old.launch.remove();stateMap.delete(app)}return;}
 if(old)return;
 const doc=app.ownerDocument;
 if(!doc.getElementById('vcs-styles')){const s=doc.createElement('style');s.id='vcs-styles';s.textContent=style;doc.head.append(s)}
 const launch=doc.createElement('button');launch.type='button';launch.className='vc-seasons-launch';launch.dataset.vegaCObservation=id;launch.textContent='Vega c · 极昼与极夜';launch.setAttribute('aria-haspopup','dialog');
 const row={launch,dialog:null};
 launch.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation()});
 launch.addEventListener('click',()=>{
  if(row.dialog?.open)return;reset?.();
  const d=panel(doc);row.dialog=d;doc.body.append(d);
  d.addEventListener('close',()=>{d.remove();row.dialog=null;if(launch.isConnected)launch.focus()},{once:true});d.showModal();
 });
 stateMap.set(app,row);app.append(launch);
}
