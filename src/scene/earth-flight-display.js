// Both entry points use the same flight instruments. The overlay belongs
// to the surface view and is removed with the manual flight session.
const displays=new WeakMap();
export function updateEarthFlightDisplay(root,p,reduced=false) {
  if(!root)return;
  let ui=displays.get(root);
  if(!p){
    if(ui){ui.panel.remove();displays.delete(root);}
    return;
  }
  if(!ui){
    const panel=document.createElement('div');
    panel.className='earth-flight-instruments';
    panel.setAttribute('aria-hidden','true');
    panel.innerHTML=`<div class="flight-instruments-head"><span>EARTH HELM</span><b data-mode>CRUISE</b></div>
      <div class="flight-instruments-sub"><span>ATLAS-7 · ATMOSPHERIC VECTOR</span><i data-signal></i></div>
      <svg viewBox="0 0 800 214" width="100%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
      <g data-bank transform="rotate(0 400 107)" opacity=".93">
        <path d="M288 99v8h61m102 0h61v-8M354 48h22m48 0h22M354 166h22m48 0h22" opacity=".78"/>
        <path d="M347 33a91 91 0 0 1 106 0" opacity=".42"/>
        <path d="M400 13v9m-33-3 3 7m63-7-3 7"/>
      </g>
      <path d="M378 107h13m18 0h13M400 98v-6"/><circle cx="400" cy="107" r="8"/><circle cx="400" cy="107" r="1.6" fill="white"/>
      <path d="M389 35h22l-11-6z" fill="#fff"/>
      <path d="M42 87h90l12 20-12 20H42M758 87h-90l-12 20 12 20h90" fill="#082c414d"/>
      <path d="M166 48v118m0-59h-14m14-23h-8m8-23h-8m8 69h-8m8 23h-8M634 48v118m0-59h14m-14-23h8m-8-23h8m-8 69h8m-8 23h8" opacity=".75"/>
      <g fill="white" stroke="none" font-family="system-ui,sans-serif" text-anchor="middle" font-weight="650">
        <text data-speed x="90" y="116" font-size="25"></text>
        <text data-height x="710" y="116" font-size="23"></text>
        <g font-size="13" letter-spacing="2"><text x="90" y="73">KM/H</text><text x="710" y="73">AGL · M</text></g>
        <text data-angle x="400" y="63" font-size="15"></text>
      </g></svg>
      <div class="flight-instruments-meta"><span>ROLL <b data-bank-value>0°</b></span><span>BOOST <b data-boost>0%</b></span><span>AGL <b data-clearance>0 m</b></span></div>`;
    root.append(panel);
    const field=name=>panel.querySelector('[data-'+name+']');
    ui={panel,speed:field('speed'),height:field('height'),bank:field('bank'),angle:field('angle'),signal:field('signal'),mode:field('mode'),
      bankValue:field('bank-value'),boostValue:field('boost'),clearance:field('clearance')};
    displays.set(root,ui);
  }
  ui.panel.hidden=p.cruise<.12 || p.held || p.height>26000;
  if(ui.panel.hidden)return;
  const speed=Math.round(3.6*Math.hypot(p.vx,p.vy,p.vz));
  const clearance=Math.round(Math.max(0,p.height-(p.groundHeight||0)));
  const heading=((Math.round(-p.yaw*180/Math.PI)%360)+360)%360;
  const put=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
  put(ui.speed,String(speed));
  put(ui.height,String(clearance));
  put(ui.angle,String(heading).padStart(3,'0')+'°');
  put(ui.signal,p.pullUp?'PULL UP':p.boost>.45?'BURN':'');
  put(ui.mode,p.pullUp?'PULL UP':p.boost>.45?'BOOST':p.clearance<90?'GROUND RUN':'CRUISE');
  put(ui.bankValue,(Math.round((p.bank||0)*57.3)).toString()+'°');
  put(ui.boostValue,Math.round((p.boost||0)*100)+'%');
  put(ui.clearance,Math.round(Math.max(0,p.clearance??(p.height-(p.groundHeight||0))))+' m');
  ui.bank.setAttribute('transform','rotate('+(reduced?0:Math.round(p.bank*18))+ ' 400 107)');
}
