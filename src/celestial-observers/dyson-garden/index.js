import { createObservationShell } from '../_shared/shell.js';

export const sources=Object.freeze({
  earth:'https://science.nasa.gov/earth/earth-observatory/measuring-vegetation-ndvi-evi/',
  earthshine:'https://pubmed.ncbi.nlm.nih.gov/15941381/',
  landsat:'https://www.usgs.gov/landsat-missions/landsat-normalized-difference-vegetation-index',
});
export const bands=Object.freeze({
  red:Object.freeze({lo:640,hi:670,name:'红光',accent:'#efa39a'}),
  nir:Object.freeze({lo:805,hi:855,name:'近红外',accent:'#b8afff'}),
  edge:Object.freeze({lo:710,hi:730,name:'补测窄带',accent:'#f5cf7d'}),
});
const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(high,x));
const mix=(a,b,t)=>(1-t)*a+t*b;
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
const fraction=.56;
const cloudRho=.63;

// Invented endmembers, not measured spectra. Deliberately identical on
// both broad flat windows; the hypothetical inorganic rise is earlier.
export function surfaceReflectance(assumption,nm){
  if(assumption==='leaf'){
    const bump=.06*smooth(520,552,nm)*(1-smooth(558,624,nm));
    return .12+.43*smooth(697,754,nm)+bump;
  }
  if(assumption==='inorganic')return .12+.43*smooth(678,718,nm);
  if(assumption==='ocean')return .034+.04*clamp((795-nm)/245);
  return null;
}
export function sceneRho(assumption,nm,cloud=0,land=fraction){
  return mix(mix(surfaceReflectance('ocean',nm),surfaceReflectance(assumption,nm),land),cloudRho,clamp(cloud));
}
export function bandRho(assumption,key,cloud=0,land=fraction){
  const {lo,hi}=bands[key];
  let sum=0;
  for(let nm=lo+.5;nm<hi;nm++)sum+=sceneRho(assumption,nm,cloud,land);
  return sum/(hi-lo);
}
export function bandIndex(assumption,cloud=0){
  const r=bandRho(assumption,'red',cloud),n=bandRho(assumption,'nir',cloud);
  return (n-r)/(n+r);
}
const claims='弧光生态花园星、恒温生态圈和戴森阵列均为游戏设定。本台模拟行星反射，不观测阵列：地球植被红边及矿物可有反射陡边是实证背景，两条假设曲线是虚构，不是实测、植被图或生命检出。';
const assumptions=[['leaf','植被状假设','#9ce3b4'],['inorganic','无机反例','#ffc080']];
const node=(doc,tag,label='',attrs={})=>{
  const n=doc.createElement(tag);n.textContent=label;
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  return n;
};
const x=nm=>40+(nm-540)*1.132;
const y=reflectance=>218-reflectance*272;
const percent=x=>(x*100).toFixed(1)+'%';
const code=(a,b)=>a.toFixed(2)+' '+b.toFixed(2);

function chartMarkup(cloud,keys,key){
  const spectral=keys.includes('edge');
  return `<defs><linearGradient id="dg-spectrum"><stop stop-color="#16323f"/><stop offset=".47" stop-color="#261c32"/><stop offset="1" stop-color="#171b34"/></linearGradient></defs>
  <rect x="40" y="24" width="408" height="194" rx="4" fill="url(#dg-spectrum)" opacity=".7"/>
  <text x="40" y="16" fill="#b5d4e3">模拟反射率</text>
  ${[0,.2,.4,.6].map(v=>`<path d="M40 ${y(v)}H448" stroke="#769ca8" opacity=".23" stroke-dasharray="2 3"/><text x="34" y="${y(v)}" text-anchor="end" dominant-baseline="central" fill="#a8c3d6">${v.toFixed(1)}</text>`).join('')}
  ${[550,600,650,700,750,800,850,900].map(v=>`<text x="${x(v)}" y="240" text-anchor="middle" fill="#a8c3d6">${v}</text>`).join('')}
  ${keys.map(k=>{const b=bands[k];return `<rect x="${x(b.lo)}" y="24" width="${x(b.hi)-x(b.lo)}" height="194" fill="${b.accent}" opacity="${k===key?.19:.09}"/><text x="${x((b.lo+b.hi)/2)}" y="263" text-anchor="middle" fill="${b.accent}">${b.name}</text>`;}).join('')}
  ${spectral? assumptions.map(([id,,color],i)=>{
    const d=Array.from({length:121},(_,j)=>{const nm=540+j*3;return (j?'L':'M')+code(x(nm),y(sceneRho(id,nm,cloud)));}).join('');
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.65" stroke-opacity=".82" ${i?'stroke-dasharray="4 3"':''}/>`;
  }).join(''):''}
  ${keys.map(k=>{
    const b=bands[k],m=x((b.lo+b.hi)/2),r=y(bandRho('leaf',k,cloud)),n=y(bandRho('inorganic',k,cloud));
    return `<circle cx="${m}" cy="${r}" r="5" fill="#9ce3b4" stroke="#142a38"/><rect x="${m-5.7}" y="${n-5.7}" width="11.4" height="11.4" transform="rotate(45 ${m} ${n})" fill="none" stroke="#ffc080" stroke-width="1.6"/>`;
  }).join('')}
  <text x="442" y="16" text-anchor="end" fill="#b5d4e3">${spectral?'曲线=假设；点=滤窗均值':'只有两个滤窗读数'}</text>
  <text x="449" y="263" text-anchor="end" fill="#a8c3d6">nm</text>`;
}

const disk=Object.freeze({w:190,h:150,r:64});
function noise(x,y){
  function h(i,j){
    let v=Math.imul(i,747796405)^Math.imul(j,2891336453)^0x32d92ac;
    v=Math.imul(v^(v>>>16),0x7feb352d);
    return ((v^(v>>>15))>>>0)/4294967295;
  }
  const i=Math.floor(x),j=Math.floor(y),s=smooth(0,1,x-i),t=smooth(0,1,y-j);
  return mix(mix(h(i,j),h(i+1,j),s),mix(h(i,j+1),h(i+1,j+1),s),t);
}
function stampMap(){
  const {w,h,r}=disk, footprint=new Float32Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const px=(i+.5-w/2)/r,py=(j+.5-h/2)/r,d=Math.hypot(px,py);
    if(d>=1.008)continue;
    const z=Math.sqrt(Math.max(0,1-d*d));
    const lon=Math.atan2(px,Math.max(z,.001)),lat=Math.asin(clamp(py,-1,1));
    const k=(w*j+i)*4;
    const warped=lon+.24*(noise(lon*2+3,lat*3+5)-.5);
    const n1=noise(2.45*warped+9,2.7*lat+5),n2=noise(warped*6+4,lat*5.4+8),n3=noise(warped*17+4,lat*17+1);
    footprint[k]=smooth(.42,.55,.58*n1+.29*n2+.13*n3);
    footprint[k+1]=smooth(1.008,.99,d);
    footprint[k+2]=.45+.55*z**.46;
    footprint[k+3]=.86+.14*noise(25*lon+11,29*lat-4);
  }
  return footprint;
}
const display=(v,ch)=>{
  const gamma=v**.71;
  if(ch==='red')return [11+229*gamma,19+148*gamma,33+144*gamma];
  if(ch==='edge')return [11+214*gamma,22+215*gamma,31+138*gamma];
  return [12+173*gamma,21+183*gamma,36+233*gamma];
};
function paint(canvas, stamp, assumption, key, cloud){
  const {w,h,r}=disk,ctx=canvas.getContext('2d');
  if(!ctx)return;
  const buf=ctx.createImageData(w,h);
  const sea=bandRho(assumption,key,0,0),land=bandRho(assumption,key,0,1);
  for(let k=0;k<buf.data.length;k+=4){
    if(!stamp[k+1])continue;
    const rho=mix(mix(sea,land,stamp[k])*stamp[k+3],cloudRho,cloud);
    const rgb=display(rho*stamp[k+2],key);
    buf.data[k]=rgb[0];buf.data[k+1]=rgb[1];buf.data[k+2]=rgb[2];buf.data[k+3]=255*stamp[k+1];
  }
  ctx.putImageData(buf,0,0);
  ctx.strokeStyle='#608d9b';ctx.lineWidth=.85;
  ctx.beginPath();ctx.arc(w/2,h/2,r,0,2*Math.PI);ctx.stroke();
}

const style=`
[data-atlas-observation-panel=dyson-garden] .dg-scope{font-size:12px;color:#cce5e8;background:#1f363d;border-left:2px solid #e9b777;padding:7px 8px;margin:8px 0}
[data-atlas-observation-panel=dyson-garden] .dg-grid{display:grid;gap:7px;grid-template-columns:minmax(0,1.29fr) minmax(0,1fr);margin-bottom:7px}
[data-atlas-observation-panel=dyson-garden] .dg-chart{min-width:0;width:100%;height:auto;border:1px solid #3d6976;border-radius:9px;background:#0a1828;font:11px system-ui,sans-serif}
[data-atlas-observation-panel=dyson-garden] .dg-side{display:flex;flex-direction:column;justify-content:space-between;gap:6px;min-width:0}
[data-atlas-observation-panel=dyson-garden] .dg-disks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
[data-atlas-observation-panel=dyson-garden] figure{background:radial-gradient(ellipse at center,#203949,#101f2d);border:1px solid #426d77;border-radius:7px;overflow:hidden;margin:0;text-align:center}
[data-atlas-observation-panel=dyson-garden] figcaption{padding:4px;font-size:11px;background:#18323a}
[data-atlas-observation-panel=dyson-garden] canvas{display:block;width:100%;height:auto}
[data-atlas-observation-panel=dyson-garden] .dg-title{margin:0;font-size:12px;color:#b8d3e1}
[data-atlas-observation-panel=dyson-garden] .dg-result{display:grid;align-content:center;gap:3px;padding:8px;color:#d1e6ef;background:#102534;border:1px solid #446b74;border-radius:7px;font-size:12px;font-variant-numeric:tabular-nums}
[data-atlas-observation-panel=dyson-garden] .dg-result strong{font-size:14px;color:#ffd391}
[data-atlas-observation-panel=dyson-garden] .dg-controls{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin:6px 0}
[data-atlas-observation-panel=dyson-garden] .dg-controls button{padding:5px 8px;min-height:39px;font-size:12px}
[data-atlas-observation-panel=dyson-garden] .dg-range{display:grid;grid-template-columns:auto minmax(0,1fr);gap:7px;align-items:center;font-size:12px}
[data-atlas-observation-panel=dyson-garden] footer{font-size:11px;color:#a5c4d3;margin:7px 0 0}
@media(max-width:620px){[data-atlas-observation-panel=dyson-garden] .dg-grid{grid-template-columns:1fr}[data-atlas-observation-panel=dyson-garden] .dg-chart{max-height:220px}[data-atlas-observation-panel=dyson-garden] canvas{max-height:118px;object-fit:contain}}
`;

export const syncDysonGardenObservation=createObservationShell({
  id:'dyson-garden',label:'花园星 · 红边对照',matches:(s,t)=>s==='dyson-horizon'&&t==='dyson-garden',
  render({doc,dialog,body,heading,eyebrow}){
    eyebrow.textContent='ARC GARDEN / REFLECTANCE TEST';
    heading.textContent='两个波段，能证明有植物吗？';
    dialog.style.setProperty('--observation-bg','#12242f');
    dialog.style.setProperty('--observation-accent','#a5e0dd');
    dialog.style.setProperty('--observation-width','890px');
    const disclosure=node(doc,'p',claims,{class:'dg-scope','data-dg-boundary':''});
    const layout=node(doc,'div','',{class:'dg-grid'});
    const chart=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    chart.setAttribute('viewBox','0 0 460 276');chart.setAttribute('role','img');
    chart.setAttribute('aria-label','对比两条模型的两个宽滤窗与可选窄带反射率');
    chart.setAttribute('class','dg-chart');chart.setAttribute('data-dg-chart','');
    const side=node(doc,'div','',{class:'dg-side'});
    const strip=node(doc,'div','',{class:'dg-disks'});
    const maps=assumptions.map(([id,label,color])=>{
      const f=node(doc,'figure'),cap=node(doc,'figcaption',(id==='leaf'?'● ':'◇ ')+label);
      cap.style.color=color;
      const c=node(doc,'canvas','',{width:disk.w,height:disk.h,role:'img','aria-label':label+'的同图地形模拟','data-dg-map':id});
      f.append(cap,c);strip.append(f);return c;
    });
    const title=node(doc,'p','',{class:'dg-title'});
    const read=node(doc,'output','',{class:'dg-result',role:'status','data-dg-reading':''});
    side.append(title,strip,read);layout.append(chart,side);
    const buttons=node(doc,'div','',{class:'dg-controls',role:'group','aria-label':'观测波段和补测'});
    const button=(label,atts)=>{const b=node(doc,'button',label,{type:'button',...atts});buttons.append(b);return b;};
    const red=button('红光窗',{'data-dg-band':'red'});
    const nir=button('近红外窗',{'data-dg-band':'nir'});
    const narrow=button('补测 710–730 nm',{'data-dg-fine':''});
    const edge=button('窄带图',{'data-dg-band':'edge'});
    const range=node(doc,'input','',{type:'range',min:0,max:100,step:1,value:0,'data-dg-cloud':''});
    const lab=node(doc,'label','云混合比例',{class:'dg-range'});lab.append(range);
    const footer=node(doc,'footer','模型选区：56% 地面 + 海面，再加中性云；图为同一程序地图和同一亮度标尺。窄带只排除本例，不能排除所有无生命解释。｜');
    [['NASA 地球植被',sources.earth],['地球照与矿物',sources.earthshine],['USGS 指数方法',sources.landsat]].forEach(([label,href],i)=>{
      if(i)footer.append(doc.createTextNode(' · '));
      footer.append(node(doc,'a',label,{href,target:'_blank',rel:'noopener noreferrer'}));
    });
    let key='red',fine=false;const stamp=stampMap();
    function redraw(){
      const cloud=Number(range.value)/100, keys=fine?['red','nir','edge']:['red','nir'];
      const l=bandRho('leaf',key,cloud), a=bandRho('inorganic',key,cloud);
      const ni=bandIndex('leaf',cloud),diff=Math.abs(l-a);
      dialog.dataset.dgState=key+':'+fine+':'+range.value;
      chart.innerHTML=chartMarkup(cloud,keys,key);
      assumptions.forEach(([id],i)=>paint(maps[i],stamp,id,key,cloud));
      title.textContent=bands[key].name+' · '+bands[key].lo+'–'+bands[key].hi+' nm · 同一图场';
      const text=cloud===1?'全云极限：地表差异消失':!fine?'两个宽带无法区分':key==='edge'?'补测能区分这两条假设':'宽带仍相同；切到窄带看差别';
      read.replaceChildren(node(doc,'strong',text),node(doc,'span','植被状 '+percent(l)+'｜无机 '+percent(a)),
        node(doc,'span','差值 '+(diff*100).toFixed(1)+' 个百分点'),
        node(doc,'span','两带指数（两假设相同） '+ni.toFixed(3)+'｜云 '+percent(cloud)));
      read.dataset.dgDelta=diff.toFixed(6);
      range.setAttribute('aria-valuetext',percent(cloud)+' 模型云混合比例');
      [[red,'red'],[nir,'nir'],[edge,'edge']].forEach(([button,band])=>button.setAttribute('aria-pressed',String(key===band)));
      narrow.setAttribute('aria-pressed',String(fine));
      edge.hidden=!fine;
    }
    [[red,'red'],[nir,'nir'],[edge,'edge']].forEach(([b,k])=>b.addEventListener('click',()=>{key=k;redraw();}));
    narrow.addEventListener('click',()=>{fine=!fine;key=fine?'edge':'red';redraw();});
    range.addEventListener('input',redraw);
    body.append(node(doc,'style',style),disclosure,layout,buttons,lab,footer);
    redraw();
  },
});
