import {createObservationShell} from '../_shared/shell.js';
const rad=Math.PI/180, W=338,H=247, R=114, CX=W/2,CY=H/2;
export const NASA_TITAN='https://science.nasa.gov/resource/sunglint-on-a-hydrocarbon-lake/';
export const NASA_EARTH_ICE='https://science.nasa.gov/earth/earth-observatory/an-icy-trick-of-the-light-90269/';
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export function mirrorGeometry(phaseDeg, bearingDeg){
 const phase=phaseDeg*rad,b=bearingDeg*rad, h=phase/2;
 return {sx:Math.sin(phase)*Math.cos(b),sy:Math.sin(phase)*Math.sin(b),sz:Math.cos(phase),
   hx:Math.sin(h)*Math.cos(b),hy:Math.sin(h)*Math.sin(b),hz:Math.cos(h)};
}
export function specularLobe(cosDeviation, roughness){
 const sigma=(2.3+21*clamp(roughness))*rad;
 return Math.exp(-((Math.acos(clamp(cosDeviation,-1,1))/sigma)**2)/2)*(1/(1+3.6*roughness));
}
const ocean=(x,y,z)=>{
 const a=Math.sin(5.5*x+1.9*z+.65*Math.sin(4*y+2*z));
 const b=Math.cos(8*y-3*z+1.6*Math.sin(3*x));
 const twist=.6*Math.sin(7*x-5*y)+.4*Math.cos(6*y+2*z);
 return a+.77*b+.32*Math.sin(14*x+11*y+8*z+2*twist)+.22*Math.cos(20*y-16*x+3*twist)+.08*Math.sin(43*y+58*x);
};
function renderPlanet(canvas,m,rough,mode){
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(W,H),a=img.data;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const nx=(x+.5-CX)/R,ny=(CY-y-.5)/R,rr=nx*nx+ny*ny,o=(y*W+x)*4;
  if(rr>1)continue;
  const nz=Math.sqrt(1-rr),nd=Math.max(0,nx*m.sx+ny*m.sy+nz*m.sz),
   alignment=nx*m.hx+ny*m.hy+nz*m.hz, ground=ocean(nx,ny,nz);
  const wet=ground<1.12,edge=(1-nz)**4;
  const swirl=1.4*Math.sin(7*nx+5*ny)+.8*Math.cos(12*ny-4*nz);
  const mids=.50+.26*Math.cos(15*nx+20*ny+8*nz+swirl)+.15*Math.cos(42*ny-22*nx+swirl*2)+.09*Math.sin(69*nx+18*ny);
  const gloss=wet&&mode!=='diffuse'&&nd>0?specularLobe(alignment,rough)*Math.sqrt(nd):0;
  const coast=wet?Math.exp(-((ground-1.12)**2)/.018):0;
  const tint=nd**.73, darkness=.15+.85*tint, ridge=.50+.29*Math.cos(23*nx-26*ny+12*nz+swirl)+.21*Math.cos(68*nx+46*ny+2*swirl);
  if(mode==='spot'){
    const g=255*clamp(gloss*1.08);
    a[o]=.97*g+7; a[o+1]=.77*g+12; a[o+2]=.49*g+29+19*edge; 
  }else if(wet){
    const v=4+15*mids+7*ridge, w=34+28*mids+49*coast;
    a[o]=v*darkness+228*gloss+12*edge;
    a[o+1]=w*darkness+206*gloss+41*edge;
    a[o+2]=(74+42*mids+85*coast)*darkness+171*gloss+77*edge;
  }else{
    a[o]=(31+29*ridge)*darkness+11*edge;
    a[o+1]=(70+32*ridge)*darkness+37*edge;
    a[o+2]=(54+32*ridge)*darkness+50*edge;
  }
  a[o+3]=255;
 }
 ctx.clearRect(0,0,W,H);ctx.putImageData(img,0,0);
 const spotX=CX+R*m.hx,spotY=CY-R*m.hy;
 ctx.lineWidth=1;ctx.strokeStyle='#edc77c';ctx.beginPath();ctx.arc(spotX,spotY,7,0,Math.PI*2);ctx.stroke();
 ctx.fillStyle='#e2effb';ctx.font='12px system-ui';ctx.fillText('圆环：镜面几何中心',10,H-8);
}
const modes={total:'海面与地表',diffuse:'关闭镜面',spot:'只显示镜面分量'};
export const syncSanctumMirrorObservation=createObservationShell({
 id:'sanctum-mirror',label:'水镜圣殿 · 海面闪光',
 matches:(system,id)=>system==='elysian-sanctum'&&id==='sanctum-mirror',
 render({doc,dialog,body,heading,eyebrow}){
 eyebrow.textContent='ATLAS DRIFT / 水镜圣殿 · 虚构海洋世界';
 heading.textContent='亮斑追着光，还是追着海？';
 dialog.style.setProperty('--observation-accent','#f6d68c');
 dialog.style.setProperty('--observation-bg','#112431');
 body.innerHTML=`<p>海岸线不动。换一个光源角度，亮斑就沿海面移动；把海面弄粗糙，亮斑变宽、峰值变低。它不是在标记一块固定发光的海。</p>
 <div style="display:grid;gap:8px;grid-template-columns:minmax(0,1.04fr) minmax(0,.81fr)">
   <figure style="margin:0;min-width:0"><canvas width="${W}" height="${H}" role="img" aria-label="海洋世界的镜面闪光示意" style="display:block;width:100%;height:auto;background:radial-gradient(ellipse at center,#192e46,#0a1926 70%);border-radius:10px"></canvas><figcaption>固定观察机位 · 明暗和设色均为示意</figcaption></figure>
   <figure style="margin:0;min-width:0"><svg viewBox="0 0 308 222" role="img" aria-label="镜面模型偏角与相对响应曲线" style="display:block;width:100%"></svg><figcaption>局部海面法线距镜面几何中心的偏角</figcaption></figure>
 </div>
 <div data-sm-modes role="group" aria-label="反射分量" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0"></div>
 <div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(125px,1fr))">
 <label>光源相位角 <input type="range" min="3" max="145" value="56" data-sm-phase style="width:100%"></label>
 <label>光源方位 <input type="range" min="0" max="359" value="26" data-sm-bearing style="width:100%"></label>
 <label>海面粗糙度 <input type="range" min="0" max="100" value="25" data-sm-rough style="width:100%"></label>
 </div>
 <output data-sm-out aria-live="polite" style="display:block;margin-top:9px;color:#ffe1a1;font-weight:650"></output>
 <p data-sm-scope>虚构海洋行星和简化镜面模型；粗糙度只是无量纲控制，不是实测风速或反射率。不计算云、大气消光或绝对通量。真实类比：卡西尼在土卫六的烃湖看到了镜面闪光；地球观测也能看到高空冰晶反光，单靠亮斑不能证明有水。</p>
 <a href="${NASA_TITAN}" target="_blank" rel="noopener">NASA · Cassini 烃湖闪光</a> · <a href="${NASA_EARTH_ICE}" target="_blank" rel="noopener">NASA · EPIC 冰晶反光</a>`;
 const $=s=>body.querySelector(s), phase=$('[data-sm-phase]'), bearing=$('[data-sm-bearing]'), rough=$('[data-sm-rough]');let mode='total';
 function draw(){
  const p=+phase.value,b=+bearing.value,r=+rough.value/100,g=mirrorGeometry(p,b);
  renderPlanet($('canvas'),g,r,mode);
  const X=d=>44+d*(233/80),Y=y=>174-y*126;
  const curve=rr=>Array.from({length:81},(_,i)=>(i?'L':'M')+X(i).toFixed(2)+' '+Y(specularLobe(Math.cos(i*rad),rr)).toFixed(2)).join(' ');
  const svg=$('svg');
  svg.innerHTML=`<rect width="308" height="219" rx="9" fill="#0c1d2b"/>
   <path d="M44 48H277M44 111H277M44 174H277" stroke="#42566e" stroke-dasharray="4 5"/>
   <path d="M44 174V44M44 174H277" fill="none" stroke="#8395a7"/>
   <path d="${curve(0)}" fill="none" stroke="#6c9fc1" stroke-width="1.4" stroke-dasharray="5 4"/>
   <path d="${curve(r)}" fill="none" stroke="#f5cd80" stroke-width="2.5"/>
   <g font-size="12" fill="#d6e7f7" font-family="system-ui"><text x="44" y="25">相对镜面响应 · 非绝对光度</text><text x="23" y="52">1</text><text x="14" y="115">0.5</text><text x="24" y="178">0</text><text x="38" y="195">0°</text><text x="147" y="195">40°</text><text x="262" y="195">80°</text><text x="87" y="212" fill="#87adc7">虚线：最平滑设置对照</text></g>`;
  $('[data-sm-out]').textContent=`相位 ${p}° · 方位 ${b}° · 粗糙度 ${rough.value}%　｜镜面中心离盘心 ${(p/2).toFixed(1)}°${mode==='diffuse'?' · 镜面已关闭':''}`;
  body.querySelectorAll('[data-sm-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.smMode===mode)));
 }
 for(const [key,label] of Object.entries(modes)){
  const button=doc.createElement('button');button.type='button';button.textContent=label;button.dataset.smMode=key;
  button.addEventListener('click',()=>{mode=key;draw()});$('[data-sm-modes]').append(button);
 }
 [phase,bearing,rough].forEach(x=>x.addEventListener('input',draw));
 return draw;
 }
});
