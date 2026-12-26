const put=(id,value)=>{
  const node=document.getElementById(id);
  if(node.textContent!==value) node.textContent=value;
};

// A route without a physical profile only provides relative progress.
// The arrival fly-in has an eye height but no physical speed.
export function flightDials(route,maximum,{height,speed}) {
  const relative=!Number.isFinite(height);
  const km=height>=1000;
  const progress=Math.max(0,Math.min(1,route.level/maximum));
  const manual=!!route.manual;
  const fast=speed>=1000;
  const hasSpeed=Number.isFinite(speed);
  return {
    altitude:relative?String(Math.round(progress*100)):km?(height/1000).toFixed(height>=1e6?0:1):String(Math.round(height)),
    altitudeUnit:relative?'%':km?'km':'m',
    velocity:!hasSpeed?'—':manual?String(Math.round(speed*3.6)):fast?(speed/1000).toFixed(2):speed.toFixed(speed>0&&speed<10?1:0),
    speedUnit:!hasSpeed?'':manual?'km/h':fast?'km/s':'m/s',
    speedArc:hasSpeed?Math.min(100,100*Math.log1p(speed)/Math.log1p(manual?600:8200)):0,
    altitudeArc:relative?progress*100:Math.min(100,100*Math.log1p(height)/Math.log1p(400000)),
  };
}

function arc(id,value){
  const node=document.getElementById(id);
  const next=value.toFixed(1);
  if(node.dataset.arc!==next){
    node.dataset.arc=next;
    node.style.setProperty('--arc',next);
  }
}

export function syncFlightConsole(route,maximum,reading) {
  const data=flightDials(route,maximum,reading);
  const manual=!!route.manual;
  const strip=document.getElementById('expedition-strip');
  strip.classList.toggle('holding',!!route.hold);
  strip.classList.toggle('ascending',!manual && route.direction>0);
  strip.classList.toggle('terrain-warning',!!route.manual?.pullUp);
  document.getElementById('speed-dial').hidden=!route.world && !manual;
  put('flight-height-caption',data.altitudeUnit==='%'?'相对高度':'高度');
  put('flight-speed',data.velocity);
  put('flight-speed-unit',data.speedUnit);
  put('flight-height',data.altitude);
  put('flight-height-unit',data.altitudeUnit);
  put('route-mode',manual?(route.hold?'自由飞行 · 悬停':route.manual.boost>.45?'自由飞行 · 加力':'自由飞行'):'自动引导');
  arc('speed-dial',data.speedArc);
  arc('altitude-dial',data.altitudeArc);
}
