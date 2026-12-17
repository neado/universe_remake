import {ID,ROUTE,NAME,SIGHTS,camera} from './model.js';
import {createRenderer} from './render.js';
import {style} from './style.js';

const glyphs=[
  'M9 14Q16 6 30 2M9 14Q22 13 30 19M6 11a4 4 0 1 0 .1 0',
  'M1 13L31 4M4 17L30 8M8 20L24 14',
  'M1 10Q17 3 30 19M2 12Q18 8 25 20M4 14Q13 13 19 19',
  'M13 3a9 9 0 1 0 .01 0M13 8a4 4 0 1 0 .01 0M21 7L30 5M21 17L30 19',
  'M5 9L10 5L15 7L20 3L27 6L29 12L24 16L18 15L13 20L6 18L3 14ZM15 7L18 15',
  'M1 20L10 14L15 16L18 11L21 14L30 10M13 12L4 5M16 10L14 2M19 8L23 3',
];
const icon=i=>'<svg viewBox="0 0 32 24" aria-hidden="true" stroke-linecap="round" fill="none" stroke="currentColor" stroke-width="1.25"><path d="'+glyphs[i]+'"/></svg>';
function range(key,title,min,max) {
  return `<label>${title}<output class="number" for="${key}"></output><input id="${key}" type="range" aria-label="${title}" min="${min}" max="${max}"></label>`;
}
function layout(native) {
  return `<style>${style}</style><main tabindex="-1" aria-label="${NAME}">
  <canvas role="img" aria-label="彗星模型渲染，横向拖动调整视角或光照"></canvas><div class="veil"></div>
  <svg class="scope" aria-hidden="true"></svg>
  <header>
    <div class="brand">${icon(0)}<div><div class="mono">${native?'EXPLORE &nbsp;/&nbsp; 双尾观测仪':'CARINA &nbsp;/&nbsp; CAR-COMET'}<span class="small"> · 虚构模型</span></div><div class="title">${NAME}</div></div></div>
    <div class="nav"><span class="mark">虚构天体 · 模型推演</span><button id="guide">科学说明</button><button id="exit">${native?'返回驾驶':'退出'}</button></div>
  </header>
  <section class="field">
    <div><div class="mono" id="code"></div><h2></h2><div class="hint"></div></div>
    <div class="summary" aria-live="polite"><div class="mono" id="unit"></div><strong></strong><div class="note"></div></div>
  </section>
  <footer><nav class="choices" aria-label="观测视场">${SIGHTS.map(([id,name],i)=>`<button data-sight="${id}" aria-keyshortcuts="${i+1}">${icon(i)}${name}</button>`).join('')}</nav>
    <div class="controls">
      ${range('inclination','倾角',-90,90)}${range('station','剖面',20,78)}${range('ripple','扰动',0,100)}${range('phase','光源仰角',-30,75)}
      <button id="measure">标尺</button><button id="reset">复位</button>
    </div>
  </footer></main>
  <aside role="dialog" aria-modal="true" aria-label="科学说明" hidden>
    <h3>为什么有时只看到一条尾巴？</h3>
    <p><b>观测类比</b>　太阳系彗星的离子尾通常背向太阳，散射阳光的尘埃则可展开成弯曲的扇面。罗塞塔号也曾在 67P 彗核附近拍到喷流。</p>
    <p><b>几何推演</b>　从侧面看，尘埃扇面投影变窄。将倾角调到 0°，两条参考线重叠，但两种成分都在。标尺从彗核连向剖面上的两点，显示投影张角，不是两条曲线的局部切线夹角。</p>
    <p><b>虚构</b>　此处不是船底座实测影像。彗星、地形、色彩和粒子分布均为创作。剖面以模型基准长度为单位。扰动为相对强度。分层视图不是光谱；近景独立取景，仅改变彗核照明，不模拟活动强度。</p>
    <button id="back">返回观测</button>
  </aside>`;
}
const initial=()=>({sight:0,inclination:63,station:64,phase:28,ripple:60,measure:false});
const fmt=(n,d=0)=>n.toFixed(d)+'°';
export function mountCarComet(host,{id=ID,route=ROUTE,onExit=()=>{},native=false}={}) {
  if(id!==ID||route!==ROUTE) throw new Error('Wrong route for car-comet');
  const previous=document.activeElement;
  const el=document.createElement('div');
  const root=el.attachShadow({mode:'open'});
  root.innerHTML=layout(native);
  host.append(el);
  const $=q=>root.querySelector(q);
  const canvas=$('canvas'), main=$('main'), dialog=$('aside'), chart=$('.scope');
  const render=createRenderer(canvas);
  const keys=['inclination','station','phase','ripple'];
  const state=initial(), choices=Array.from(root.querySelectorAll('[data-sight]'));
  let disposed=false, drag=null, frame=0, full=0, last='', illuminated=null;
  function draw(preview=false) {
    if(disposed) return;
    const w=el.clientWidth,h=el.clientHeight;
    if(!w||!h) return;
    const {sight,inclination,station,phase,measure}=state;
    const near=sight>=3;
    const {cut,point}=camera(w,h,state);
    const [key,cn,en,info]=SIGHTS[sight];
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===sight));
    $('#code').textContent='0'+(1+sight)+'   /   '+en;
    $('h2').textContent=cn;
    $('.hint').textContent=info;
    for(const k of keys) {
      const input=$('#'+k);
      const visible={phase:near,station:sight===0,inclination:sight===0||sight===2,ripple:sight===1};
      input.parentElement.hidden=!visible[k];
      input.value=state[k];
      input.previousElementSibling.textContent=k==='station'||k==='ripple'?state[k]+'%':fmt(state[k]);
    }
    $('#measure').hidden=sight!==0;
    $('#measure').setAttribute('aria-pressed',measure);
    $('#unit').textContent=near?'LIGHT ELEVATION':sight===0?'PROJECTED ANGLE':sight===1?'FILAMENT RIPPLE':'VIEW TILT';
    $('strong').textContent=near?fmt(phase):sight===0?fmt(Math.abs(cut.opening),1):sight===1?state.ripple+'%':fmt(inclination);
    $('.note').textContent=near?'彗核光源仰角':sight===0?'模型张角 · '+station+'% 处':'模型分层 · 非光谱';
    chart.replaceChildren();
    if(sight===0 && measure) {
      const a=point(0,0),b=point(cut.u,0),e=point(cut.u,cut.offset);
      const line=(a,b,color,dash)=>`<path d="M${a}L${b}" stroke="${color}" stroke-dasharray="${dash}" fill="none"/>`;
      const bead=([x,y],tint)=>`<circle cx="${x}" cy="${y}" r="5" fill="#021223" stroke="${tint}" stroke-width="2"/>`;
      chart.innerHTML=line(a,b,'#d4fbff','5 7')+line(a,e,'#ffdda4','5 7')+line(b,e,'#fff','3 3')+
        bead(b,'#8df5ff')+bead(e,'#ffd693');
    }
    const ratio=preview?Math.min(1,470/w,380/h):Math.min(window.devicePixelRatio||1,1800/w,1250/h);
    const rw=Math.max(1,Math.round(w*ratio)),rh=Math.max(1,Math.round(h*ratio));
    const signature=[sight,near?phase:sight===1?state.ripple:inclination,rw,rh].join('/');
    if(signature!==last) {illuminated=render(rw,rh,state);last=signature;}
    if(near && illuminated!==null) $('.note').textContent='可见核面直射占比 '+(illuminated*100).toFixed(1)+'%';
    el.dataset.view=key;
    el.dataset.ready=preview?'preview':'full';
  }
  function update(quick=false) {
    cancelAnimationFrame(frame);clearTimeout(full);
    el.dataset.ready='pending';
    frame=requestAnimationFrame(()=>draw(quick));
    if(quick)full=setTimeout(()=>draw(),150);
  }
  function exit() {
    if(disposed) return;
    disposed=true;
    resize.disconnect();cancelAnimationFrame(frame);clearTimeout(full);
    el.remove();previous?.focus?.({preventScroll:true});
    onExit({id:ID,route:ROUTE});
  }
  function explain(show) {
    main.inert=show;dialog.hidden=!show;
    $(show?'#back':'#guide').focus();
  }
  function choose(i) { state.sight=i;update(); }
  choices.forEach((b,i)=>b.onclick=()=>choose(i));
  $('#exit').onclick=exit;
  $('#guide').onclick=()=>explain(true);
  $('#back').onclick=()=>explain(false);
  $('#measure').onclick=()=>{state.measure=!state.measure;update();};
  $('#reset').onclick=()=>{Object.assign(state,initial());update();};
  for(const k of keys) {
    const input=$('#'+k);
    input.oninput=()=>{state[k]=Number(input.value);if(k==='station')state.measure=true;update(k!=='station');};
    input.onchange=()=>update();
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    const k=state.sight>=3?'phase':state.sight===1?'ripple':'inclination';
    drag={k,x:e.clientX,v:state[k]};
  };
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const {k,x,v}=drag,input=$('#'+k);
    input.value=v+(e.clientX-x)/el.clientWidth*(input.max-input.min);
    state[k]=Number(input.value);
    update(true);
  };
  canvas.onlostpointercapture=()=>{drag=null;update();};
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape') { e.preventDefault(); dialog.hidden?exit():explain(false); }
    if(!dialog.hidden && e.key==='Tab') {e.preventDefault();$('#back').focus();}
    if(dialog.hidden&&/^[1-6]$/.test(e.key)) choose(+e.key-1);
  });
  const resize=new ResizeObserver(()=>update());
  resize.observe(el);
  main.focus({preventScroll:true});update();
  return {dispose:exit,read:()=>({...state,disposed})};
}
