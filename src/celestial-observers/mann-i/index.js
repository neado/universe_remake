import { glaciesDefaults, isGlaciesTideTarget, sampleGlaciesTide } from './model.js';

export const glaciesTideSources=Object.freeze({
  nasa:'https://science.nasa.gov/resource/enceladus-on-and-off/',
  paper:'https://www.nature.com/articles/nature12371',
  tides:'https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html',
});
const active=new WeakMap();
const css=`
.glacies-tide-launch{position:fixed;z-index:25;top:max(68px,calc(env(safe-area-inset-top) + 64px));left:max(calc(env(safe-area-inset-left) + 12px),calc(50vw - 260px));min-height:44px;max-width:calc(100vw - 24px);padding:7px 14px;border:1px solid #99d3e877;border-radius:10px;color:#e5f6ff;background:#112e3de8;box-shadow:0 12px 28px #040914a0;font:600 13px system-ui,sans-serif;white-space:normal}
#app:is(.hud-hidden,.warp-cinema) .glacies-tide-launch{display:none!important}
.glacies-tide-dialog{box-sizing:border-box;position:fixed;width:min(950px,calc(100vw - 22px));max-height:calc(100dvh - 18px);border:1px solid #58929f;border-radius:16px;overflow:auto;margin:auto;padding:clamp(13px,2.4vw,24px);color:#eaf3f6;background:radial-gradient(ellipse at 5% 0%,#223b45 0,#131e30 40%,#0b131f 84%);font:14px/1.42 system-ui,sans-serif;letter-spacing:normal;text-align:left;color-scheme:dark}
.glacies-tide-dialog::backdrop{background:#061018bd;backdrop-filter:blur(2px)}
.glacies-tide-dialog header,.glacies-tide-dialog .gt-row,.glacies-tide-dialog .gt-legend{display:flex;align-items:center;justify-content:space-between;gap:7px}
.glacies-tide-dialog h2,.glacies-tide-dialog h3,.glacies-tide-dialog p,.glacies-tide-dialog figure{margin:0}
.glacies-tide-dialog h2{font-size:clamp(20px,3.3vw,29px);line-height:1.17;margin:.17em 0 .32em}
.glacies-tide-dialog h3{font-size:13px;color:#cfe5ed;margin-bottom:3px}
.glacies-tide-dialog .gt-tag{font-weight:700;color:#a8f0ea;font-size:11px;letter-spacing:.10em}
.glacies-tide-dialog .gt-deck{display:grid;grid-template-columns:.84fr 1.16fr;gap:9px;align-items:start}
.glacies-tide-dialog .gt-card{background:#091523;border:1px solid #3c5d75;border-radius:11px;padding:8px;min-width:0}
.glacies-tide-dialog svg{display:block;width:100%;height:auto;overflow:visible}
.glacies-tide-dialog figcaption{color:#baccd7;font-size:11px;margin-top:3px}
.glacies-tide-dialog .gt-legend{justify-content:flex-start;flex-wrap:wrap}
.glacies-tide-dialog .gt-legend span::before{display:inline-block;content:'';width:17px;border-top:2px solid #82eddd;margin:0 5px 3px 0}
.glacies-tide-dialog .gt-legend span+span::before{border-color:#d6a876;border-top-style:dashed}
.glacies-tide-dialog .gt-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0}
.glacies-tide-dialog .gt-stats div{background:#172c39;border:1px solid #345164;border-radius:7px;padding:6px 8px;color:#c5d7e3;font-size:11px}
.glacies-tide-dialog .gt-stats strong{display:block;font-size:18px;line-height:1.2;color:#b3f5ed;font-variant-numeric:tabular-nums}
.glacies-tide-dialog .gt-controls,.glacies-tide-dialog .gt-facts{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
.glacies-tide-dialog .gt-row{color:#c3dbe6;font-weight:600;font-size:12px;flex-wrap:wrap}
.glacies-tide-dialog output{font-variant-numeric:tabular-nums;color:#e9f6f6}
.glacies-tide-dialog .gt-buttons{display:flex;gap:5px;flex-wrap:wrap;margin-top:3px}
.glacies-tide-dialog button{font:600 12px system-ui,sans-serif;color:#d6e8f1;background:#142738;border:1px solid #466a7d;padding:6px 9px;border-radius:7px;min-height:44px;white-space:normal}
.glacies-tide-dialog button[aria-pressed="true"]{background:#154043;color:#c8fff4;border-color:#75d3c7}
.glacies-tide-dialog input[type=range]{display:block;width:100%;margin:3px 0 0;min-height:26px;accent-color:#6fe5d4;touch-action:pan-y}
.glacies-tide-dialog :is(button,input,a):focus-visible,.glacies-tide-launch:focus-visible{outline:2px solid #ffdda1;outline-offset:3px}
.glacies-tide-dialog .gt-status{margin:7px 0;color:#d6e7ed;min-height:1.55em;font-size:12px}
.glacies-tide-dialog .gt-facts p{background:#182735;border-radius:7px;padding:8px 9px;color:#d5e3ea;font-size:12px}
.glacies-tide-dialog .gt-facts p+ p{border-left:2px solid #be9463}
.glacies-tide-dialog .gt-facts b{color:#b7e3de}
.glacies-tide-dialog .gt-facts p+ p b{color:#f4ca8c}
.glacies-tide-dialog .gt-facts a{color:#acdffa;text-underline-offset:2px;white-space:normal}
@media(max-width:700px){.glacies-tide-launch{top:max(106px,calc(env(safe-area-inset-top) + 102px))}}
@media(max-width:560px){.glacies-tide-dialog .gt-deck,.glacies-tide-dialog .gt-facts{grid-template-columns:1fr}.glacies-tide-dialog .gt-orbit{max-height:142px}.glacies-tide-dialog .gt-controls{gap:6px}.glacies-tide-dialog .gt-buttons button{padding-inline:5px}.glacies-tide-dialog h3{font-size:12px}.glacies-tide-dialog .gt-stats strong{font-size:16px}}
`;
const orbit=`<svg class="gt-orbit" viewBox="0 0 341 214" role="img" aria-label="二维假设轨道，曼恩行星位于椭圆焦点">
 <defs>
  <radialGradient id="gt-world"><stop stop-color="#e0f2f5"/><stop offset=".63" stop-color="#6aa1b4"/><stop offset="1" stop-color="#25516b"/></radialGradient>
  <radialGradient id="gt-ice"><stop stop-color="#f0fffc"/><stop offset="1" stop-color="#72b2c8"/></radialGradient>
  <pattern id="gt-orbit-grid" width="15" height="15" patternUnits="userSpaceOnUse"><path d="M0 15V0h15" fill="none" stroke="#2c4b61" stroke-width=".65" opacity=".48"/></pattern>
 </defs>
 <rect width="341" height="187" rx="5" fill="url(#gt-orbit-grid)"/>
 <line x1="24" x2="320" y1="93" y2="93" stroke="#325164" stroke-dasharray="2 4"/>
 <ellipse data-gt-orbit cx="172" cy="93" rx="109" ry="76" fill="none" stroke="#7cd9d4" stroke-width="1.5"/>
 <ellipse cx="172" cy="93" rx="109" ry="76" fill="none" stroke="#d6a876" stroke-width=".85" stroke-dasharray="3 4" opacity=".70"/>
 <line data-gt-range x1="172" y1="93" x2="172" y2="93" stroke="#9ff0e5" stroke-opacity=".66" stroke-dasharray="3 3"/>
 <circle cx="172" cy="93" r="23" fill="#46b5d2" opacity=".12"/>
 <circle cx="172" cy="93" r="15" fill="url(#gt-world)"/>
 <circle cx="172" cy="93" r="2" fill="#d3fff5"/>
 <text x="172" y="124" text-anchor="middle" fill="#b5dce9" font-size="10">曼恩 · 焦点</text>
 <circle data-gt-aura r="15" fill="#88e2df" opacity=".24"/>
 <circle data-gt-globe r="8" fill="url(#gt-ice)" stroke="#c1fffa" stroke-width="1.0"/>
 <circle data-gt-near cy="93" r="2.8" fill="#90eee0"/>
 <circle data-gt-far cy="93" r="2.8" fill="#d7e8f5"/>
 <g fill="#c0d5e2" font-size="11" font-family="system-ui,sans-serif">
  <text x="21" y="204">远点</text><text x="291" y="204">近点</text>
 </g>
 </svg>`;
const curve=`<svg viewBox="0 0 465 214" role="img" aria-label="相对潮汐梯度随一圈时间变化，虚线为圆轨道">
 <defs><linearGradient id="gt-area-g" x2="0" y2="1"><stop stop-color="#6defcd" stop-opacity=".32"/><stop offset="1" stop-color="#6defcd" stop-opacity=".02"/></linearGradient></defs>
 <g stroke="#446275" stroke-opacity=".65" stroke-width=".8"><path d="M43 21H449 M43 56H449 M43 91H449 M43 126H449 M43 161H449 M43 21V161H449" fill="none"/></g>
 <line x1="246" x2="246" y1="21" y2="161" stroke="#365568" stroke-dasharray="3 5"/>
 <g fill="#c3d7e0" font-size="10" font-family="system-ui,sans-serif">
  <text x="3" y="12">相对潮汐梯度</text><text x="19" y="24">4</text><text x="19" y="59">3</text><text x="19" y="94">2</text><text x="19" y="129">1</text><text x="19" y="164">0</text>
  <text x="43" y="178">0% 近点</text><text x="223" y="178">50% 远点</text><text x="393" y="178">100% 近点</text>
  <text x="348" y="201">一圈已过时间</text>
 </g>
 <path data-gt-area fill="url(#gt-area-g)"/>
 <path d="M43 126H449" stroke="#d6a876" stroke-width="1.7" fill="none" stroke-dasharray="5 4"/>
 <path data-gt-curve stroke="#8ef5dd" stroke-width="2.35" fill="none"/>
 <line data-gt-cursor y1="21" y2="161" stroke="#d2e8e9" stroke-dasharray="2 4"/>
 <circle data-gt-dot r="4.1" fill="#dafff4" stroke="#348c81" stroke-width="1.4"/>
 </svg>`;
const ecc=[[0,'圆轨道'],[.18,'偏心 0.18'],[.35,'偏心 0.35']];
const times=[[0,'近点'],[25,'四分之一圈'],[50,'远点']];
const buttons=(options,prefix)=>options.map(([value,name])=>`<button type="button" data-gt-${prefix}="${value}" aria-pressed="false">${name}</button>`).join('');
const f2=x=>x.toFixed(2);

export function syncGlaciesTideObservation(app,primary,system,body,resetInput) {
  const ready=isGlaciesTideTarget(primary,system,body);
  const previous=active.get(app);
  if(previous?.primary===primary && ready) return;
  if(previous) {previous.close(false);previous.launch.remove();active.delete(app);}
  if(!ready) return;
  const doc=app.ownerDocument, win=doc.defaultView;
  if(!doc.getElementById('glacies-tide-style')){
    const style=doc.createElement('style');style.id='glacies-tide-style';style.textContent=css;doc.head.append(style);
  }
  const launch=doc.createElement('button');
  launch.type='button';launch.className='glacies-tide-launch';launch.dataset.mannITideLaunch='mann-i';
  launch.textContent='Glacies-M · 潮汐对照';
  launch.setAttribute('aria-haspopup','dialog');
  let panel=null, stopPlay=()=>{};
  const close=(restore)=>{
    if(!panel) return;
    stopPlay();
    const old=panel;panel=null;
    if(old.open)old.close();
    old.remove();
    if(restore && launch.isConnected) launch.focus({preventScroll:true});
    resetInput?.();
  };
  launch.addEventListener('click',()=>{
    if(panel || active.get(app)?.primary!==primary) return;
    resetInput?.();
    panel=doc.createElement('dialog'); panel.className='glacies-tide-dialog';
    panel.dataset.mannITidePanel='';panel.setAttribute('aria-labelledby','glacies-tide-title');
    panel.innerHTML=`<header><div><div class="gt-tag">ATLAS 虚构卫星 · 曼恩的伴星</div><h2 id="glacies-tide-title">Glacies-M · 潮汐强，不等于喷发强</h2></div><button type="button" data-gt-close autofocus>关闭</button></header>
     <div class="gt-deck">
      <figure class="gt-card"><h3>01 · 近点、远点与星间距离</h3>${orbit}<figcaption>俯视示意；竖轴压缩，天体大小、光圈与飞行机位不按比例。</figcaption></figure>
      <figure class="gt-card"><h3>02 · 母星引力的空间变化率，不是喷流</h3>${curve}<figcaption class="gt-legend"><span>假设椭圆 · (a/r)³</span><span>同半长轴的圆轨道</span></figcaption></figure>
     </div>
     <div class="gt-stats" aria-label="假设轨道数据"><div>距离 r（单位 a）<strong data-gt-r></strong></div><div>当前相对潮汐梯度<strong data-gt-power></strong></div><div>近点 / 远点梯度<strong data-gt-ratio></strong></div></div>
     <div class="gt-controls">
      <section><label class="gt-row" for="gt-e">假设偏心率 <output data-gt-eout for="gt-e"></output></label><input id="gt-e" type="range" min="0" max=".35" step=".01" value="${glaciesDefaults.eccentricity}"><div class="gt-buttons" role="group" aria-label="假设轨道选择">${buttons(ecc,'ecc')}</div></section>
      <section><label class="gt-row" for="gt-phase">一圈已过时间 <output data-gt-pout for="gt-phase"></output></label><input id="gt-phase" type="range" min="0" max="100" step="1" value="${100*glaciesDefaults.phase}"><div class="gt-buttons" role="group" aria-label="轨道时刻选择">${buttons(times,'time')}<button type="button" data-gt-play aria-pressed="false">播放一圈</button></div></section>
     </div>
     <p class="gt-status" role="status" data-gt-status></p>
     <footer class="gt-facts">
      <p><b>虚构与模型分开。</b> Glacies-M 并非已发现卫星。界面只比较固定母星质量下的相对引力梯度；偏心率任意，没测到它的轨道、冰壳、海洋或喷流，也不计算加热、裂缝或喷发时刻。<br><a href="${glaciesTideSources.tides}" target="_blank" rel="noopener noreferrer">NOAA · 潮汐与距离</a></p>
      <p><b>真实类比 · 土卫二。</b> 卡西尼在土卫二靠近远点时看到更亮的喷流，恰与简单梯度在近点更大的排序不同。喷流亮度不是梯度计；这里不把土卫二的亮度或喷发机制套给 Glacies-M。<br><a href="${glaciesTideSources.nasa}" target="_blank" rel="noopener noreferrer">NASA · 卡西尼对照</a> · <a href="${glaciesTideSources.paper}" target="_blank" rel="noopener noreferrer">Hedman 等 · 论文</a></p>
     </footer>`;
    const q=s=>panel.querySelector(s);
    const e=q('#gt-e'), phase=q('#gt-phase'), play=q('[data-gt-play]');
    let raf=0, last=0, continuous=0, plotted=-1;
    function stop() {
      if(raf)win.cancelAnimationFrame(raf);
      raf=0;last=0;
      play.textContent='播放一圈';play.setAttribute('aria-pressed','false');
    }
    stopPlay=stop;
    const py=g=>161-35*g;
    function attr(el,key,value) {el.setAttribute(key,typeof value==='number'?value.toFixed(2):value);}
    function render(quiet=false) {
      const model=sampleGlaciesTide(Number(e.value),Number(phase.value)/100);
      if(plotted!==model.e) {
        const line=Array.from({length:121},(_,i)=>`${i?'L':'M'}${(43+406*i/120).toFixed(2)} ${py(sampleGlaciesTide(model.e,i/120).gradient).toFixed(2)}`).join(' ');
        attr(q('[data-gt-curve]'),'d',line);
        attr(q('[data-gt-area]'),'d',line+'L449 161L43 161Z');
        attr(q('[data-gt-orbit]'),'cx',172-109*model.e);
        attr(q('[data-gt-orbit]'),'ry',76*Math.sqrt(1-model.e*model.e));
        attr(q('[data-gt-near]'),'cx',172+109*(1-model.e));
        attr(q('[data-gt-far]'),'cx',172-109*(1+model.e));
        plotted=model.e;
      }
      const x=172+109*model.x,y=93-76*model.y,px=43+406*model.t;
      for(const selector of ['[data-gt-aura]','[data-gt-globe]']) {
        const el=q(selector);attr(el,'cx',x);attr(el,'cy',y);
      }
      attr(q('[data-gt-aura]'),'r',11+3.1*Math.sqrt(model.gradient));
      attr(q('[data-gt-range]'),'x2',x);attr(q('[data-gt-range]'),'y2',y);
      attr(q('[data-gt-cursor]'),'x1',px);attr(q('[data-gt-cursor]'),'x2',px);
      attr(q('[data-gt-dot]'),'cx',px);attr(q('[data-gt-dot]'),'cy',py(model.gradient));
      q('[data-gt-r]').textContent=f2(model.r)+' a';
      q('[data-gt-power]').textContent=f2(model.gradient)+'×';
      q('[data-gt-ratio]').textContent=f2(model.periApoRatio)+'×';
      q('[data-gt-eout]').textContent=f2(model.e);
      q('[data-gt-pout]').textContent=Math.round(100*model.t)+'%';
      if(!quiet) q('[data-gt-status]').textContent=model.e===0
        ? '圆轨道：梯度并非零；只是此模型里的强度不随这一圈变化。'
        : `同一母星下，近点梯度是远点的 ${f2(model.periApoRatio)} 倍；这不是喷流亮度或发热量。`;
      for(const btn of panel.querySelectorAll('[data-gt-ecc]'))btn.setAttribute('aria-pressed',String(Math.abs(Number(btn.dataset.gtEcc)-model.e)<.0001));
      for(const btn of panel.querySelectorAll('[data-gt-time]'))btn.setAttribute('aria-pressed',String(Math.abs(Number(btn.dataset.gtTime)-100*model.t)<.0001));
    }
    function tick(now) {
      if(!panel)return;
      if(!last)last=now;
      continuous+=Math.min(100,now-last)/16000;last=now;
      phase.value=Math.min(100,Math.round(100*continuous));
      render(true);
      if(continuous>=1){stop();render();return;}
      raf=win.requestAnimationFrame(tick);
    }
    play.addEventListener('click',()=>{
      if(raf){stop();render();return;}
      continuous=0; phase.value=0; render();
      play.textContent='暂停';play.setAttribute('aria-pressed','true');
      raf=win.requestAnimationFrame(tick);
    });
    for(const [sel,n,input] of [['[data-gt-ecc]','gtEcc',e],['[data-gt-time]','gtTime',phase]])
      for(const el of panel.querySelectorAll(sel))el.addEventListener('click',()=>{stop();input.value=el.dataset[n];render();});
    for(const input of [e,phase]) input.addEventListener('input',()=>{stop();render();});
    panel.addEventListener('cancel',event=>{event.preventDefault();close(true);});
    q('[data-gt-close]').addEventListener('click',()=>close(true));
    for(const event of ['keydown','keyup']) panel.addEventListener(event,e=>e.stopPropagation());
    app.append(panel);render();panel.showModal();
  });
  app.append(launch);active.set(app,{primary,launch,close});
}
