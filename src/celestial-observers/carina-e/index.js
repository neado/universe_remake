import { createObservationShell } from '../_shared/shell.js';
const IRWIN_FIGURE_CREDIT='Irwin et al. (2022), Fig. 1 · HST/STIS + NASA IRTF/SpeX';
const IRWIN_SOURCE='https://doi.org/10.1029/2022JE007189';

const ID='carina-e', SYSTEM='carina';
const LAB='https://doi.org/10.1016/j.jqsrt.2019.106649';
const ICE=IRWIN_SOURCE;
const NASA='https://science.nasa.gov/solar-system/planets/neptune/why-uranus-and-neptune-are-different-colors/';
const W=676,H=280, L=55,R=653,T=26,B=223, MAX_X=2.6, WING=1.20;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
export const carinaEReference=Object.freeze({pressure:.45,column:.65,haze:.12});
export function isCarinaESpectrum(system,id){return system===SYSTEM&&id===ID;}
export function carinaEGamma(relativePressure){return .145+.32*clamp(relativePressure,.10,3.2);}
export function carinaELorentz(offset,pressure) {
  const gamma=carinaEGamma(pressure);
  return gamma/(Math.PI*(offset*offset+gamma*gamma));
}
export function carinaEFlux(offset,p) {
  const haze=clamp(p.haze,0,.48);
  return haze+(1-haze)*Math.exp(-clamp(p.column,.10,9)*carinaELorentz(offset,p.pressure));
}
// Illustrative 1D normalized Gaussian line-spread kernel, with no noise model.
const OFFSET=Array.from({length:23},(_,i)=>(i-11)*.073);
const WEIGHT=OFFSET.map(x=>Math.exp(-.5*(x/.255)**2));
const TOTAL=WEIGHT.reduce((sum,x)=>sum+x,0);
export function carinaEDetectorFlux(offset,p,blur=false){
  if(!blur)return carinaEFlux(offset,p);
  return OFFSET.reduce((sum,o,i)=>sum+WEIGHT[i]*carinaEFlux(offset+o,p),0)/TOTAL;
}
export function carinaEMatchCore(pressure,haze,reference=carinaEReference){
  const target=carinaEFlux(0,reference);
  const h=clamp(haze,0,.48);
  return clamp(-Math.log(clamp((target-h)/(1-h),1e-8,1))/carinaELorentz(0,pressure),.10,9);
}
export function carinaEEquivalentWidth(p,blur=false){
  let total=0;
  for(let i=0;i<240;i++){
    const delta=(i+.5)*2*MAX_X/240-MAX_X;
    total+=1-carinaEDetectorFlux(delta,p,blur);
  }
  return total*2*MAX_X/240;
}
const defaults=Object.freeze({pressure:.75,column:1.02,haze:.16,probe:0,blur:false,mode:'single'});
const pp=x=>(x*100).toFixed(1)+'%';
const signed=(x,d=2)=>{
  const v=Number(x.toFixed(d));
  return (v>0?'+':'')+v.toFixed(d);
};
const tabList=[['single','线型实验'],['matched','线心相同'],['detector','分辨率'],['reference','真实冰巨星']];

function graph(canvas,p,mode,probe,blur) {
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const grad=ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#132949');grad.addColorStop(.45,'#0a1a31');grad.addColorStop(1,'#070f23');
  ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  const pos=x=>L+(x+MAX_X)/(2*MAX_X)*(R-L), yy=f=>T+(1-f)*(B-T);
  if(mode==='matched'){
    for(const [a,b] of [[-1.62,-.92],[.92,1.62]]){
      ctx.fillStyle='#35665947';ctx.fillRect(pos(a),T,pos(b)-pos(a),B-T);
    }
  }
  const pts=Array.from({length:231},(_,i)=>-MAX_X+2*MAX_X*i/230);
  const intensity=pts.map(x=>carinaEDetectorFlux(x,p,blur));
  const current=pts.map(x=>carinaEFlux(x,p));
  const ref=pts.map(x=>carinaEDetectorFlux(x,carinaEReference,blur));
  ctx.font='11px system-ui';ctx.fillStyle='#c7ddf6';
  ctx.fillText('归一化信号',L,17);
  for(let i=0;i<=4;i++){
    const v=i/4,y=yy(v);
    ctx.strokeStyle=i===4?'#7284ad88':'#49668a77';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(L,y+.5);ctx.lineTo(R,y+.5);ctx.stroke();
    ctx.fillStyle='#b6cbed';ctx.fillText(v.toFixed(2),17,y+4);
  }
  for(const x of [-2,-1,0,1,2]){
    ctx.strokeStyle=x===0?'#a5bee48c':'#49668a55';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(pos(x),T);ctx.lineTo(pos(x),B);ctx.stroke();
    ctx.fillStyle='#b6cbed';ctx.fillText((x>0?'+':'')+x,pos(x)-4,B+15);
  }
  const fill=ctx.createLinearGradient(0,T,0,B);
  fill.addColorStop(0,'#40bcde33');fill.addColorStop(1,'#214e8b08');
  ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(L,B);
  for(let i=0;i<pts.length;i++)ctx.lineTo(pos(pts[i]),yy(intensity[i]));
  ctx.lineTo(R,B);ctx.closePath();ctx.fill();
  function line(values,color,width,dash){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
    for(let i=0;i<pts.length;i++){
      const px=pos(pts[i]),py=yy(values[i]);
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.stroke();ctx.setLineDash([]);
  }
  if(mode==='matched')line(ref,'#ffc68d',1.8,[6,4]);
  if(mode==='detector'&&blur)line(current,'#ffca90',1.65,[5,4]);
  line(intensity,'#85eeff',2.55,[]);
  ctx.fillStyle='#dbfbff';ctx.fillText(mode==='matched'?'当前 · 蓝实线　合成参考 · 暖虚线':
    mode==='detector'&&blur?'仪器读数 · 蓝实线　输入线型 · 暖虚线':'当前模拟甲烷线 · 蓝实线',R-221,17);
  ctx.strokeStyle='#e2f3ffbc';ctx.lineWidth=1.1;ctx.setLineDash([4,4]);
  ctx.beginPath();ctx.moveTo(pos(probe),T);ctx.lineTo(pos(probe),B);ctx.stroke();ctx.setLineDash([]);
  ctx.beginPath();ctx.arc(pos(probe),yy(carinaEDetectorFlux(probe,p,blur)),4.6,0,Math.PI*2);
  ctx.fillStyle='#faf5e3';ctx.fill();ctx.strokeStyle='#11334b';ctx.stroke();
  // A spectrograph-style intensity strip reuses exactly the sampled curve.
  for(let i=0;i<pts.length;i++){
    const f=intensity[i],t=i/(pts.length-1);
    ctx.fillStyle=`rgb(${Math.round((68+73*t)*f)} ${Math.round((169-40*t)*f)} ${Math.round((248-6*t)*f)})`;
    ctx.fillRect(pos(pts[i]),247,Math.ceil((R-L)/230),20);
  }
  ctx.strokeStyle='#709fbc';ctx.strokeRect(L+.5,247.5,R-L-1,19);
  ctx.fillStyle='#b9d6ef';ctx.fillText('合成谱条',4,261);
  ctx.fillText('相对频率偏移 Δν（示意单位）',R-154,H-3);
}
const CSS=`
dialog[data-atlas-observation-panel=carina-e] {--observation-accent:#a4ddfb;--observation-bg:linear-gradient(142deg,#1b2948,#0e1b32 78%);--observation-width:814px}
.ce-spectrum * {min-width:0;box-sizing:border-box}
.ce-spectrum [hidden] {display:none!important}
.ce-spectrum nav,.ce-spectrum .ce-presets {display:flex;flex-wrap:wrap;gap:.38rem;margin:.5rem 0}
.ce-spectrum nav button {flex:1 1 auto}
.ce-spectrum canvas {display:block;width:100%;height:auto;border:1px solid #6984a6;border-radius:.62rem;background:#101b30;cursor:crosshair}
.ce-spectrum .ce-controls {display:grid;grid-template-columns:1fr 1fr;gap:.26rem .8rem;margin:.43rem 0}
.ce-spectrum label {display:grid;grid-template-columns:auto minmax(50px,1fr) 3.35rem;align-items:center;gap:.32rem;font-size:.82rem;color:#d7e3f6}
.ce-spectrum label output {color:#cce1ff;text-align:right}
.ce-spectrum input {width:100%;height:29px;margin:0;touch-action:pan-y}
.ce-spectrum button {font:inherit;font-size:.86rem}
.ce-spectrum p {margin:.4rem 0;color:#dae9fa;font-size:.86rem}
.ce-spectrum .ce-readout {display:block;color:#ffe1ad;font-size:.85rem;margin:.4rem 0}
.ce-spectrum footer {border-top:1px solid #647fa183;margin-top:.48rem;padding-top:.4rem;color:#d4e2f5;font-size:.79rem}
.ce-spectrum a {overflow-wrap:anywhere;text-underline-offset:.12em}
.ce-spectrum article {padding:.57rem .68rem;border:1px solid #759fbb79;background:#0c1d32;border-radius:.54rem;margin:.45rem 0}
.ce-spectrum article h3 {font-size:.95rem;margin:.08rem 0}
.ce-spectrum .ce-facts {display:grid;grid-template-columns:1fr 1fr;gap:.45rem}
.ce-spectrum .ce-paper-figure {display:block;width:min(100%,580px);height:auto;max-height:min(43vh,382px);object-fit:contain;margin:.45rem auto;border-radius:.5rem;background:#fff}
@media(max-width:530px){.ce-spectrum .ce-controls{grid-template-columns:1fr}.ce-spectrum .ce-facts{grid-template-columns:1fr}.ce-spectrum nav button,.ce-spectrum .ce-presets button{font-size:.78rem;padding-inline:.46rem}}
`;

export const syncCarinaESpectrum=createObservationShell({
  id:ID,label:'甲烷线翼光谱仪',matches:isCarinaESpectrum,
  render({doc,dialog,body,heading,eyebrow}) {
    heading.textContent='Carina e · 甲烷线心与线翼';
    eyebrow.textContent='ATLAS 虚构冰巨星 · 非真实系外观测';
    body.classList.add('ce-spectrum');
    body.innerHTML=`
      <style>${CSS}</style>
      <nav aria-label="光谱实验"></nav>
      <section data-ce-model>
        <canvas width="${W}" height="${H}" role="img" aria-label="虚构冰巨星的单条甲烷教学谱线与探针"></canvas>
        <div class="ce-controls">
          <label>相对压力 <input data-ce-pressure type="range" min=".10" max="3.20" step=".01" value=".75"><output></output></label>
          <label>甲烷柱量 <input data-ce-column type="range" min=".10" max="9" step=".001" value="1.02"><output></output></label>
          <label>绕过吸收的霾光 <input data-ce-haze type="range" min="0" max=".48" step=".01" value=".16"><output></output></label>
          <label>频率探针 <input data-ce-probe type="range" min="-2.6" max="2.6" step=".05" value="0"><output></output></label>
        </div>
        <div class="ce-presets">
          <button type="button" data-ce-preset="core">看线心</button><button type="button" data-ce-preset="wing">看线翼</button>
          <button type="button" data-ce-preset="match">匹配合成参考线心</button>
          <button type="button" data-ce-preset="blur" aria-pressed="false">降低仪器分辨率</button>
        </div>
        <output class="ce-readout" data-ce-readout aria-live="polite"></output>
        <p data-ce-note></p>
        <p>3.3 μm 甲烷带给出类比；这里绘一条任意中心的归一化合成线。横轴、压力、柱量、霾光和仪器都无实测标定，不能用来反解 Carina e 的大气。</p>
      </section>
      <section data-ce-reference hidden>
        <img class="ce-paper-figure" alt="真实天王星和海王星归一化反射光谱：上为哈勃 STIS，下为 NASA IRTF SpeX">
        <p><a href="${ICE}" target="_blank" rel="noopener noreferrer">${IRWIN_FIGURE_CREDIT}</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · 从论文裁切。上：0.3–1.0 μm（彩色细曲线是人眼响应参考）；下：0.8–2.5 μm。频段并不包含实验台类比的 3.3 μm。</p>
        <div class="ce-facts">
          <article><h3>实验室 · 氢碰撞能展宽甲烷线</h3><p>在近 3.3 μm，实验改变氢气压力并记录甲烷带的线型；实验温度和实测系数不移植到 Carina e。</p><a href="${LAB}" target="_blank" rel="noopener noreferrer">原始实验论文</a></article>
          <article><h3>望远镜 · 甲烷和霾会共同改变光谱</h3><p>真实天王星／海王星研究联合 HST、NASA IRTF 和 Gemini 的多波段数据，不能靠某一个线心同时读出甲烷、压力和气溶胶结构。</p><a href="${ICE}" target="_blank" rel="noopener noreferrer">Irwin 等 2022 · 原始观测与模型</a></article>
        </div>
        <p>真实天王星／海王星与虚构 Carina e 是不同天体；这里没有声称检测到虚构行星，也没有把原论文数据画成上面的合成单线。</p>
      </section>
      <footer><a href="${LAB}" target="_blank" rel="noopener noreferrer">甲烷实验线型</a> · <a href="${ICE}" target="_blank" rel="noopener noreferrer">真实冰巨星光谱与霾</a> · <a href="${NASA}" target="_blank" rel="noopener noreferrer">NASA · 两颗冰巨星的颜色</a></footer>
    `;
    const $=x=>body.querySelector(x);
    const controls=Object.fromEntries(['pressure','column','haze','probe'].map(k=>[k,$('[data-ce-'+k+']')]));
    const readout=$('[data-ce-readout]'), blurButton=$('[data-ce-preset=blur]'), cv=$('canvas');
    let mode=defaults.mode,blur=defaults.blur;
    const tabs=tabList.map(([id,label])=>{
      const button=doc.createElement('button');button.type='button';button.textContent=label;button.dataset.ceMode=id;
      button.addEventListener('click',()=>{
        mode=id;
        if(mode==='matched')blur=false;
        if(mode==='detector')blur=true;
        draw();
      });
      $('nav').append(button);return button;
    });
    const notes={
      single:'光被甲烷吸收会出现暗线。压力增大时，碰撞把吸收摊到线翼；霾的散射可补回部分未走完整光路的光。单看深浅不等于测到丰度。',
      matched:'暖色虚线是另一套合成参数。匹配时只调柱量，让未模糊线心吻合；再取线翼，差异并未消失。实验确切匹配的是线心，不是全部光谱。',
      detector:'分辨率降低时用归一化高斯核模糊同一条曲线，没有添加任何测量噪声。暖色虚线是模糊前输入。',
    };
    function draw(){
      for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.ceMode===mode));
      $('[data-ce-model]').hidden=mode==='reference';$('[data-ce-reference]').hidden=mode!=='reference';
      if(mode==='reference'){
        const img=$('.ce-paper-figure');
        if(!img.hasAttribute('src'))import('./reference-spectra.js').then(({IRWIN_FIGURE_PNG})=>{if(img.isConnected&&!img.hasAttribute('src'))img.src=IRWIN_FIGURE_PNG;}).catch(()=>{});
        return;
      }
      const p=Object.fromEntries(Object.entries(controls).map(([k,e])=>[k,Number(e.value)]));
      for(const [k,input] of Object.entries(controls)){
        const value=k==='haze'?pp(p[k]):k==='probe'?signed(p[k]):p[k].toFixed(2)+'×';
        input.parentElement.querySelector('output').textContent=value;
        input.setAttribute('aria-valuetext',value);
      }
      blurButton.setAttribute('aria-pressed',String(blur));
      graph(cv,p,mode,p.probe,blur);
      cv.setAttribute('aria-label','单条合成甲烷吸收线；'+(blur?'低分辨率；':'细分辨率；')+'探针 '+signed(p.probe));
      const core=carinaEDetectorFlux(0,p,blur), wing=carinaEDetectorFlux(WING,p,blur), sampled=carinaEDetectorFlux(p.probe,p,blur);
      const delta=mode==='matched'?' · 对参考 Δ线心 '+signed(100*(core-carinaEFlux(0,carinaEReference)),1)+
        ' / Δ线翼 '+signed(100*(wing-carinaEFlux(WING,carinaEReference)),1)+' 个百分点':'';
      readout.textContent='探针 '+signed(p.probe)+' → '+pp(sampled)+' · 线心 '+pp(core)+
        ' / 线翼 '+pp(wing)+delta+' · 有限窗等效宽 '+carinaEEquivalentWidth(p,blur).toFixed(2);
      $('[data-ce-note]').textContent=notes[mode];
    }
    for(const v of Object.values(controls))v.addEventListener('input',draw);
    for(const b of body.querySelectorAll('[data-ce-preset]')){
      b.addEventListener('click',()=>{
        switch(b.dataset.cePreset){
          case 'core': controls.probe.value='0'; break;
          case 'wing': controls.probe.value=String(WING); break;
          case 'match':
            mode='matched';blur=false;
            controls.column.value=String(carinaEMatchCore(Number(controls.pressure.value),Number(controls.haze.value)));
            break;
          case 'blur': mode='detector';blur=!blur;break;
        }
        draw();
      });
    }
    cv.addEventListener('click',event=>{
      const r=cv.getBoundingClientRect();
      const click=(event.clientX-r.left)/r.width*W;
      controls.probe.value=String(clamp((click-L)/(R-L)*2*MAX_X-MAX_X,-MAX_X,MAX_X));draw();
    });
    return draw;
  },
});
