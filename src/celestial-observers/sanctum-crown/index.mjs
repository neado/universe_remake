import {createObservationShell} from '../_shared/shell.js';
import {ID,SYSTEM,CASSINI,TAU,VORTEX,point,cloudColor,eastTrack,westTrack,trackAt,trackPolar,localSpin} from './atmosphere.mjs';
const WIDTH=528,HEIGHT=382,R=179, DEG=180/Math.PI;
const labels={polar:'极区总览',jets:'纬向云带',eddy:'极眼追踪'};
const css=`
<style>
[data-atlas-observation-panel=sanctum-crown]{--observation-width:904px;--observation-bg:#211a18;--observation-accent:#edca92}
[data-atlas-observation-panel=sanctum-crown] .sc-info{margin:6px 0 10px;color:#ece0ce;font-size:13px}
.sc-actions{display:flex;gap:7px;flex-wrap:wrap;margin:7px 0}
.sc-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(205px,1fr);gap:10px}
.sc-scope,.sc-controls{min-width:0;margin:0;border:1px solid #765d43;border-radius:9px;padding:7px;background:#28231e}
.sc-scope canvas{display:block;width:100%;height:auto;border-radius:4px;font:12px monospace}
.sc-scope figcaption{margin:6px 4px 0;font-size:11px;color:#ddd0b7}
.sc-controls label{display:grid;grid-template-columns:1fr auto;gap:7px;font-size:13px;margin:10px 0 5px}
.sc-controls input{grid-column:1/-1;width:100%;margin:2px 0 3px;min-height:21px}
.sc-read{min-height:75px;border:1px solid #866e4d;border-radius:7px;padding:7px 8px;background:#2c241b;color:#ece0ce;font-size:12px}
.sc-read strong{display:block;font-size:16px;line-height:1.5;color:#fae2a9}
.sc-sources{display:flex;flex-wrap:wrap;gap:3px 12px}
.sc-explainer{font-size:12px;color:#ddceb9}
@media(max-width:640px){.sc-grid{grid-template-columns:minmax(0,1fr)}.sc-scope canvas{max-height:46dvh;object-fit:contain}}
</style>`;
const markup=`
${css}<p class="sc-info">虚构巨行星 · 游戏主景与仪器共用合成云场。分别看环极急流、不同纬度的云带漂移，以及带有暗眼的局地涡旋。</p>
<div class="sc-actions" aria-label="选择不同尺度">
<button type="button" data-sc-mode="polar">极区总览</button><button type="button" data-sc-mode="jets">纬带漂移</button><button type="button" data-sc-mode="eddy">涡旋追踪</button>
</div>
<div class="sc-grid">
<figure class="sc-scope"><canvas width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="金环冠冕巨星虚构云场，无实测数据"></canvas><figcaption data-sc-legend></figcaption></figure>
<div class="sc-controls">
<label>归一化追踪相位<output data-sc-phase-read></output><input type="range" min="0" max="100" step="1" value="0" data-sc-phase></label>
<div class="sc-actions"><button type="button" data-sc-guides aria-pressed="true">标注与轨迹</button><button type="button" data-sc-reset>复位</button></div>
<div class="sc-read"><strong data-sc-readout></strong><span data-sc-data></span></div>
<p class="sc-explainer" data-sc-explainer></p>
</div></div>
<p class="sc-info">NASA/Cassini 真实类比：土星有云带、环极急流及内侧极涡。此图不是卡西尼数据；没有复制六边形，角度/相位属教学，无实测风速、深度或环影诊断。</p>
<div class="sc-sources"><a href="${CASSINI.jet}" target="_blank" rel="noopener">NASA · 环极急流与极涡</a><a href="${CASSINI.shear}" target="_blank" rel="noopener">NASA · 云带剪切</a><a href="${CASSINI.eye}" target="_blank" rel="noopener">NASA · 土星极眼（实测伪彩）</a></div>`;

function render({body,heading,eyebrow}){
 heading.textContent='金环冠冕 · 极区云流';eyebrow.textContent='ELYSIAN SANCTUM / CROWN · 合成云流';
 body.innerHTML=markup;
 const $=s=>body.querySelector(s),all=s=>Array.from(body.querySelectorAll(s));
 const can=$('canvas'),c=can.getContext('2d');
 const multi=body.ownerDocument.createElement('canvas');
 const W=396,H=286;multi.width=W;multi.height=H;
 const mc=multi.getContext('2d'),img=mc.createImageData(W,H),phaseCtrl=$('[data-sc-phase]');
 let mode='polar',guides=true;
 const colors={a:'#80ded5',b:'#ffbd72',f:'#f5e4ba',low:'#8bbab1'};
 const coords=[];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)coords.push([i*WIDTH/W+.5,j*HEIGHT/H+.5]);
 const sample=(x,y,phase)=>{
   if(mode==='jets'){
    if(x<23||x>WIDTH-22||y<41||y>HEIGHT-29)return null;
    return point((x-28)/(WIDTH-56)*Math.PI*1.78-2.82, .815-(y-42)/(HEIGHT-78)*.69);
   }
   const scope=mode==='polar'?.785:.283;
   const cx=mode==='polar'?0:VORTEX[0],cz=mode==='polar'?0:VORTEX[1];
   const xx=(x-WIDTH/2)/R,yy=(y-HEIGHT/2-4)/R;
   if(xx*xx+yy*yy>1)return null;
   const nx=xx*scope+cx,nz=yy*scope+cz;
   return [nx,Math.sqrt(Math.max(.01,1-nx*nx-nz*nz)),nz];
 };
 const ribbon=(phase)=>{
   for(let i=0;i<coords.length;i++){
     const [x,y]=coords[i],v=sample(x,y,phase),k=i*4;
     if(v){
       const rgb=cloudColor(v[0],v[1],v[2],phase);
       for(let t=0;t<3;t++)img.data[k+t]=Math.round(255*rgb[t]);
     }else{
       img.data[k]=13;img.data[k+1]=17;img.data[k+2]=20;
     }
     img.data[k+3]=255;
   }
   mc.putImageData(img,0,0);c.drawImage(multi,0,0,WIDTH,HEIGHT);
 };
 const dot=(x,y,col,r=3)=>{
   c.strokeStyle=col;c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
   c.beginPath();c.arc(x,y,6+r,0,TAU);c.stroke();
 };
 const guide=(color,points)=>{
   c.strokeStyle=color;c.lineWidth=1.12;c.beginPath();
   points.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
 };
 const tw=(x,y,t,col)=>{c.fillStyle=col;c.fillText(t,x,y);};
 function draw(){
   const phase=Number(phaseCtrl.value)/100;
   ribbon(phase);
   c.font='600 12px monospace';
   const fixed=phase.toFixed(2);
   const lonA=trackAt(-.62,eastTrack,phase),lonB=trackAt(.49,westTrack,phase);
   if(mode==='jets' && guides){
     const yOf=lat=>(.815-lat)*(HEIGHT-78)/.69+42;
     const xOf=lon=>28+(WIDTH-56)*(lon+2.82)/(Math.PI*1.78);
     for(const [lat,start,now,col,text] of [[eastTrack,-.62,lonA,colors.a,'A / EAST'],[westTrack,.49,lonB,colors.b,'B / WEST']]){
       const y=yOf(lat);c.setLineDash([5,5]);guide(col,[[28,y],[WIDTH-27,y]]);c.setLineDash([]);
       guide(col,[[xOf(start),y],[xOf(now),y]]);dot(xOf(now),y,col);
       tw(38,y-12,text,col);
     }
   } else if(guides){
     const scale=mode==='polar'?.785:.283;
     const cx=mode==='polar'?0:VORTEX[0],cy=mode==='polar'?0:VORTEX[1];
     const map=(x,z)=>[WIDTH/2+R*(x-cx)/scale,HEIGHT/2+4+R*(z-cy)/scale];
     if(mode==='polar'){
       c.setLineDash([4,6]);guide(colors.a,Array.from({length:80},(_,i)=>{
         const th=TAU*i/79,ra=.497+.021*Math.sin(th*3+.71)+.011*Math.sin(th*7+1.2);
         return map(ra*Math.cos(th),ra*Math.sin(th));
       }));c.setLineDash([]);
       const eye=map(...VORTEX),sol=map(0,0);
       dot(...eye,colors.b);dot(...sol,colors.a,1.8);
       guide(colors.b,[eye,[eye[0]+53,eye[1]+22],[eye[0]+99,eye[1]+22]]);
       tw(eye[0]+104,eye[1]+26,'VORTEX',colors.b);
       tw(26,63,'ANNULAR JET',colors.a);
       guide(colors.a,[[27,70],[108,70],map(-.28,-.43)]);
     }else{
       for(const [rr,col,name] of [[.08,colors.b,'INNER'],[.171,colors.a,'OUTER']]){
         const start=[VORTEX[0]+rr/1.07,VORTEX[1]];
         const positions=Array.from({length:34},(_,i)=>map(...trackPolar(...start,phase*i/33)));
         guide(col,positions);
         const end=positions.at(-1);dot(...end,col);
         tw(end[0]+12,end[1]-8,name,col);
       }
     }
   }
   tw(14,20,'CROWN / '+labels[mode]+' / '+({polar:'POLAR',jets:'ZONAL',eddy:'VORTEX'}[mode]),colors.f);
   tw(WIDTH-145,20,'MODEL PHASE '+fixed,colors.low);
   const dA=(lonA+.62)*DEG,dB=(lonB-.49)*DEG;
   $('[data-sc-phase-read]').textContent=fixed;
   $('[data-sc-readout]').textContent={polar:'急流与极眼不是一个结构',jets:'两条云带 · 相向漂移',eddy:'同一风暴 · 内圈更快'}[mode];
   $('[data-sc-data]').textContent={
     polar:'青：环极急流示意；金：极涡眼标记。圆心青点是几何北极。',
     jets:'示例相位内：A 向东 '+dA.toFixed(1)+'° ｜ B 向西 '+(-dB).toFixed(1)+'°。',
     eddy:'示例绕眼：内圈 '+(localSpin(.08)*phase*DEG).toFixed(1)+'° ｜ 外圈 '+(localSpin(.171)*phase*DEG).toFixed(1)+'°。'
   }[mode];
   $('[data-sc-legend]').textContent={polar:'极区正交投影示意 · 暗眼旁有连续旋臂，急流在外缘。',jets:'展开经纬网 · 横为经度；A/B 两条线为人为标注。',eddy:'局地投影 · 金/青轨迹只演示同一涡旋的径向差速。'}[mode];
   $('[data-sc-explainer]').textContent={
     polar:'先看大环极带，再把目光移到偏心的暗眼。两个环的尺度、动力学角色不同。',
     jets:'同一起始时刻跟踪两条纬带。演示相反方向的角位移，不是力学模拟或速度反演。',
     eddy:'两枚标记随示意转动。模型只分开局地绕眼和全球纬带；不能据此锁定真实风速。'
   }[mode];
   all('[data-sc-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scMode===mode)));
 }
 const guideBtn=$('[data-sc-guides]');
 all('[data-sc-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.scMode;draw();}));
 guideBtn.addEventListener('click',()=>{guides=!guides;guideBtn.setAttribute('aria-pressed',String(guides));draw();});
 $('[data-sc-reset]').addEventListener('click',()=>{phaseCtrl.value='0';mode='polar';guides=true;guideBtn.setAttribute('aria-pressed','true');draw();});
 phaseCtrl.addEventListener('input',draw);
 draw();
}
export const syncCrownAtmosphere=createObservationShell({id:ID,label:'观察 · 冠冕云流',matches:(system,id)=>system===SYSTEM&&id===ID,render});
