import { Vector3, MathUtils } from 'three';
import { FLIGHT_SITES } from '../atlas-flybys.js';
import { WORLDS, newFlight, advanceFlight, steer, stop, pilot, cycle, finished,
  markId, zonePosition, CRUISE, MAX_SPEED, phenomenon } from '../wild-flight.js';
import { createWildView } from '../scene/wild-flight.js';
import { icon } from './light-chase-hud.js';
import './wild-flight.css';

const text = (element,value) => { if(element.textContent!==value) element.textContent=value; };
const label = (button,glyph,value) => {
  if(button.textContent!==value)button.innerHTML=icon(glyph)+value;
};
const symbols = [
  '<path d="M2 12c4-8 5 8 11 0s5 6 9-1M2 7c4-8 5 8 11 0s5 6 9-1M2 17c4-8 5 8 11 0s5 6 9-1"/>',
  '<circle cx="7" cy="10" r="5"/><circle cx="18" cy="14" r="3.5"/><path d="M4 18q4 4 10 1M20 8q-2-4-7-4"/>',
  '<circle cx="7" cy="16" r="4.8"/><path d="M3 13 15 3m-4 16L21 6M13 10l6-6"/>',
  '<circle cx="12" cy="12" r="7.5"/><ellipse cx="12" cy="12" rx="12" ry="3" transform="rotate(-30 12 12)"/>',
  '<circle cx="12" cy="12" r="9.2" stroke-dasharray="18 5"/><circle cx="12" cy="12" r="6.2" opacity=".72"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
];
const { clamp } = MathUtils;
export function installWildFlight({hud,renderer,audio,ledger,record,reduced,travel,leave}) {
  const el=selector=>hud.querySelector(selector);
  const btn=id=>el('[data-lc="'+id+'"]');
  el('.lc-brand').insertAdjacentHTML('afterend','<button data-lc="fly" title="驾驶飞船探索五个航区 (6–0)">'+icon('ship')+'近域飞行</button>');
  hud.insertAdjacentHTML('beforeend',`
    <button class="wf-target" data-lc="intercept" title="单点领航"><i></i><span></span></button>
    <div class="wf-message" role="status" hidden></div>
    <div class="wf-leg" role="group" aria-label="切换目标 (F)"></div>
    <label class="wf-select">${icon('atlas')}<span>选择天体</span>⌄
      <select aria-label="选择飞行天体">${FLIGHT_SITES.map((world,i)=>`<option value="${i}">${world.name} · ${world.title}</option>`).join('')}</select>
    </label>
    <div class="wf-dock">
      <div class="wf-transit">
        <div class="wf-speed"><b>00</b> <small>u/s</small><i></i></div>
        <span>拖动转向 · W 推进 · S 制动<br>Shift 加速 · F 切换目标</span>
      </div>
      <nav aria-label="自由飞行航区">${WORLDS.map((w,i)=>`<button data-lc="sector" data-sector="${i}" title="${w.title} (${(i+6)%10})">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">${symbols[i] || symbols[0]}</svg>${w.tab}<i></i></button>`).join('')}</nav>
      <div class="wf-cockpit">
        <button data-lc="hold" title="暂停 / 继续 (P)" aria-label="暂停飞行">${icon('pause')}</button>
        <button data-lc="launch" aria-label="回到出发点" title="回到出发点，保留进度 (R)">${icon('restart')}</button>
        <button data-lc="view" title="切换舷窗 / 跟随 (V)" aria-label="切换视角">${icon('hide')}<span>舷窗</span></button>
      </div>
    </div>`);
  const badge=el('.wf-target'), leg=el('.wf-leg'), notice=el('.wf-message');
  const speed=el('.wf-speed'), info=el('.lc-mission [role=status]');
  const tabs=[...hud.querySelectorAll('[data-sector]')];
  const picker=el('.wf-select select');
  picker.onchange=()=>{
    const next=Number(picker.value);
    picker.value=String(FLIGHT_SITES.indexOf(d.world));
    hud.focus();
    if (FLIGHT_SITES[next]!==d.world) travel(next);
  };
  const thrust=btn('cruise'), guide=btn('guide'), reward=btn('visit'), snap=btn('snap');
  const found=id=>ledger.state.discoveries.some(r=>r.id===id);
  const point=new Vector3();
  let d, view, rocks, width, height, redraw=true;
  function resize(){
    width=hud.clientWidth;
    height=hud.clientHeight;
    redraw=true;
  }
  window.addEventListener('resize',resize);
  renderer.domElement.addEventListener('webglcontextrestored',resize);
  function progress(){
    tabs.forEach((tab,i)=>{
      tab.classList.toggle('done',WORLDS[i].zones.every((_,j)=>found(markId(WORLDS[i],j))));
      tab.setAttribute('aria-current',String(WORLDS[i]===d.world));
    });
    for (const [i,button] of [...leg.children].entries()) {
      button.classList.toggle('logged',d.seen[i]);
      button.setAttribute('aria-pressed',String(d.target===i));
    }
    const count=d.seen.filter(Boolean).length;
    el('.lc-index b').textContent='探索 '+count+' / '+d.seen.length;
    snap.style.setProperty('--progress', String(count/d.seen.length*100));
    reward.hidden=!finished(d);
    guide.hidden=finished(d);
    hud.classList.toggle('in-focus',finished(d));
  }
  function enter(world,field){
    view??=createWildView(renderer,field);
    d=newFlight(world,found);
    picker.value=String(FLIGHT_SITES.indexOf(world));
    text(el('.wf-select span'),world.atlas?world.name:'星图航区');
    rocks=view.select(world);
    hud.classList.add('wild');
    hud.style.setProperty('--beam',world.tint);
    label(btn('fly'),'back','追光航线');
    btn('fly').title='返回追光航线';
    leg.innerHTML=world.zones.map((z,i)=>`<button data-lc="waypoint" data-zone="${i}" title="标记${z.name}"><i></i>${z.name}</button>`).join('');
    el('h1').textContent=world.title;
    el('.lc-index span').textContent=world.name+'  ·  '+world.en;
    thrust.hidden=false;
    thrust.title='推进 (W) / 制动 (S)';
    reward.innerHTML=icon('remnant')+world.moment;
    reward.title='再次触发天象';
    btn('hold').setAttribute('aria-label','暂停飞行');
    btn('hold').innerHTML=icon('pause');
    resize();
    progress();
    update();
  }
  function exit(){
    hud.classList.remove('wild','in-focus');
    label(btn('fly'),'ship','近域飞行');
    btn('fly').title='驾驶飞船探索五个航区 (6–0)';
    thrust.hidden=true;
    guide.hidden=reward.hidden=false;
    reward.innerHTML='进入近轨 '+icon('arrow');
    reward.removeAttribute('title');
  }
  function update(){
    const moving=d.throttle>0 || d.pilot;
    label(thrust,d.paused?'play':moving?'pause':'ship',d.paused?'继续飞行':moving?'制动':'启动推进');
    label(guide,d.pilot?'drag':'focus',d.pilot?'接管飞行':'自动领航');
    text(btn('view').querySelector('span'),d.cockpit?'跟随':'舷窗');
    const pauseLabel=d.paused?'继续飞行':'暂停飞行';
    if(btn('hold').getAttribute('aria-label')!==pauseLabel){
      btn('hold').setAttribute('aria-label',pauseLabel);
      btn('hold').innerHTML=icon(d.paused?'play':'pause');
    }
    const s=Math.round(d.velocity.length());
    text(speed.querySelector('b'),String(s).padStart(2,'0'));
    speed.style.setProperty('--power',Math.min(100,Math.round(s/MAX_SPEED*100))+'%');
    const goal=d.world.zones[d.target];
    const status=d.paused?'已暂停 · 按 P 或点继续飞行'
      :d.pilot?'领航中 · '+goal.name
      :finished(d)?'全区已探索 · 可自由飞行或重现天象'
      :d.contact>0?'避让中 · 转向后再推进'
      :!moving?'拖动转向，推进至'+goal.name
      :'飞向'+goal.name+' · 点标记可领航';
    text(info,status);
    notice.hidden=d.timer<=0;
    if(d.timer>0)text(notice,d.notice);
  }
  function draw(warp=0){
    const aim=view.draw(d,warp,reduced());
    badge.hidden=finished(d)&&!d.pilot;
    if(badge.hidden)return;
    const rawX=aim.x*width,rawY=aim.y*height;
    const x=clamp(rawX,74,width-74),y=clamp(rawY,Math.min(164,height*.32),height-(height<520?107:182));
    const dx=rawX-x,dy=rawY-y;
    const arrow=Math.hypot(dx,dy)<4?'':Math.abs(dx)>Math.abs(dy)?(dx<0?'← ':'→ '):(dy<0?'↑ ':'↓ ');
    badge.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-50%)';
    badge.classList.toggle('edge',!!arrow);
    const r=zonePosition(d,d.target,point).distanceTo(d.pos);
    text(badge.querySelector('span'),arrow+d.world.zones[d.target].name+' · '+Math.ceil(r)+' u');
  }
  function frame(dt,held,warp,inTransit){
    if(!inTransit){
      if(d.paused && !redraw)return;
      const prevTarget=d.target;
      advanceFlight(d,dt,held,rocks,i=>{
        const zone=d.world.zones[i];
        record(markId(d.world,i),'自由飞行',zone.name,{sector:d.world.id});
        audio.play(finished(d)?'warp_bass':'collect');
        progress();
      },reduced());
      if (prevTarget!==d.target) progress();
      update();
    }
    draw(warp);
    redraw=inTransit;
  }
  function manual(){
    d.pilot=false;
    d.throttle=Math.min(CRUISE,d.throttle);
  }
  const controls={
    fly:leave, sector:button=>travel(Number(button.dataset.sector)),
    waypoint:button=>{
      d.target=Number(button.dataset.zone);
      if(finished(d))pilot(d,true);
      else if(d.seen[d.target])d.single=true;
      d.timer=0;
    },
    intercept:()=>pilot(d,true),
    brake:()=>{d.framing=false;stop(d);},
    guide:()=>{ if(d.pilot)manual();else if(!finished(d))pilot(d); },
    cruise:()=>{
      if(d.paused)d.paused=false;
      else if(d.throttle>0 || d.pilot)stop(d);
      else d.throttle=CRUISE;
    },
    hold:()=>{ d.paused=!d.paused; },
    launch:()=>enter(d.world),
    view:()=>{ d.cockpit=!d.cockpit; },
    visit:()=>phenomenon(d),
    cycle:()=>cycle(d),
  };
  function action(name,button){
    if(!Object.hasOwn(controls,name))return false;
    controls[name](button);
    progress();
    update();
    redraw=true;
    return true;
  }
  return {
    enter,exit,frame,draw,action,
    drag(dx,dy){ steer(d,dx*2.63,dy*2.25); },
    wheel(value){manual();d.throttle=clamp(d.throttle+value*48,0,CRUISE);},
    get complete(){return finished(d);},
  };
}
