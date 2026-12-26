import { EARTH_MEAN_RADIUS_KM, MOON_MEAN_RADIUS_KM } from './lunar-observer.js';
import { MARS_RADIUS_KM } from './martian-surface-sky.js';
import { marsEntry, marsJoinFraction, MARS_ENTRY_SECONDS, MARS_ENTRY_HEIGHT_KM } from './mars-entry.js';

// SI units except for radiusKm / orbitKm. Time-along-path is independent of
// the UI clock and of the numerical coordinates used by the local renderer.
const TAU = 2*Math.PI;
const rad = Math.PI/180;
const clamp = x => Math.max(0, Math.min(1,x));
const smooth = x => (x=clamp(x), x*x*(3-2*x));
const mix = (a,b,u) => a+(b-a)*u;
const local = d => d<=4000 ? d : 4000+2000*Math.tanh((d-4000)/2000);
function hermite(a,b,da,db,dt,u) {
  const k=3*(b-a)-dt*(2*da+db), j=2*(a-b)+dt*(da+db);
  return a+u*(dt*da+u*(k+u*j));
}
function slope(a,b,da,db,dt,u) {
  const k=3*(b-a)/dt-2*da-db, j=2*(a-b)/dt+da+db;
  return da+u*(2*k+3*u*j);
}

// Post-burn ellipse: apocentre over the departure point, endpoint at
// the chosen entry flight-path angle (Earth), or perilune (Moon).
function coastFor(radius, orbit, boundary, mu, gamma, spin) {
  const ra=radius+orbit, rb=radius+boundary;
  const rp=rb*(ra-rb)/(ra-rb+ra*Math.tan(gamma)**2);
  const a=(ra+rp)/2, e=ra/a-1, n=Math.sqrt(mu/a**3);
  const angle=Math.acos(Math.max(-1,Math.min(1,(rb/a-1)/e)));
  const duration=(angle+e*Math.sin(angle))/n;
  const anomaly=E=>2*Math.atan2(Math.sqrt(1-e)*Math.sin(E/2),Math.sqrt(1+e)*Math.cos(E/2));
  const angularMomentum=Math.sqrt(mu*a*(1-e*e));
  function sample(time) {
    let E=n*time;
    for (let j=0;j<4;j++) E-=(E+e*Math.sin(E)-n*time)/(1+e*Math.cos(E));
    const r=a*(1+e*Math.cos(E));
    return {
      height:r-radius, sink:a*a*n*e*Math.sin(E)/r,
      horizontal:angularMomentum/r-spin*r,
      arc:radius*(anomaly(angle)-anomaly(E)-spin*(duration-time)),
    };
  }
  return {sample,duration};
}

// Physical seconds from the entry interface, height, sink rate and forward
// speed relative to the rotating surface. These are guidance targets for a
// fictional lifting VTOL, not a recording or a ballistic prediction.
const earthKnots = [
  [120,101500,171,7310],[245,81100,148,7210],[365,66600,90,6590],
  [510,56700,56,5160],[645,49700,48,3770],[805,41700,54,2410],
  [932,34300,63,1450],[1040,27600,58,810],[1155,21300,53,505],
  [1260,15600,54,340],[1370,9900,48,251],[1450,6340,40,192],
  [1520,3840,31,145],[1590,1930,23,107],[1640,965,16,72],
  [1680,425,11,36],[1716,132,5.3,4],[1728,79,3.6,0],[1762,0,.7,0],
];
const moonKnots = [
  [65,14960,8.8,1490],[170,13350,21.7,1190],[300,9790,32,837],
  [422,5670,33,507],[510,2910,28,282],[570,1460,19,138],
  [619,678,13.2,56],[660,232,8,15],[687,77,3.6,1.5],
  [697,46,2.6,0],[727,0,.48,0],
];

// Join two knots by integrating the interpolated ground angular rate. This
// makes the scroll rate agree with the HUD, even during final translation.
function descent(radius,coast,boundary,knots) {
  const at=coast.sample(coast.duration);
  const rows=[[0,boundary,at.sink,at.horizontal],...knots].map(([t,h,w,v])=>({
    t,h,w,rate:v*radius/(radius+h),arc:0,
  }));
  for(let i=rows.length-2;i>=0;i--) {
    const a=rows[i], b=rows[i+1];
    a.arc=b.arc+.5*(a.rate+b.rate)*(b.t-a.t);
  }
  const duration=coast.duration+rows.at(-1).t;
  return {duration, sample(time) {
    if (time>=duration-1e-8) return {height:0,sink:rows.at(-1).w,horizontal:0,arc:0};
    const elapsed=time-coast.duration;
    if (elapsed<0) {
      const p=coast.sample(time);
      p.arc+=rows[0].arc;
      return p;
    }
    let i=0;
    while(i<rows.length-2 && elapsed>rows[i+1].t) i++;
    const a=rows[i], b=rows[i+1], dt=b.t-a.t;
    const u=clamp((elapsed-a.t)/dt), left=dt*(1-u);
    const height=Math.max(0,hermite(a.h,b.h,-a.w,-b.w,dt,u));
    const rate=mix(a.rate,b.rate,u);
    return {
      height,sink:-slope(a.h,b.h,-a.w,-b.w,dt,u),
      horizontal:rate*(1+height/radius),arc:b.arc+.5*(rate+b.rate)*left,
    };
  }};
}

function clock(cues) {
  const rates=cues.slice(1).map(([s,t],i)=>(t-cues[i][1])/(s-cues[i][0]));
  // Start the coast at real time, then ramp compression continuously so the
  // first rendered frames retain the orbit lighting and ground footprint.
  const pace=cues.map((_,i)=>!i ? 1 : i===rates.length ? rates.at(-1) :
    2/(1/rates[i-1]+1/rates[i]));
  return s=>{
    let i=0;
    while(i<cues.length-2 && s>cues[i+1][0]) ++i;
    const [s0,t0]=cues[i],[s1,t1]=cues[i+1];
    return hermite(t0,t1,pace[i],pace[i+1],s1-s0,(s-s0)/(s1-s0));
  };
}

// Compact log-density table, kg/m³, for the relative heat cue and dynamic
// pressure only. Interpolate continuously through the conventional interface.
const air = [[0,1.225],[5,.736],[10,.414],[15,.195],[20,.0889],[25,.0401],
  [30,.0184],[40,.004],[50,.00103],[60,.00031],[70,.000083],[80,.0000185],
  [90,3.4e-6],[100,5.6e-7],[110,9.7e-8],[120,2.2e-8],[150,2.1e-9],[400,3e-12]];
function density(h) {
  const km=h*.001;
  let i=0;
  while(i<air.length-2 && km>air[i+1][0]) i++;
  const [x,a]=air[i], [y,b]=air[i+1];
  return a*Math.pow(b/a,(km-x)/(y-x));
}

function buildProfile(lunar) {
  const radiusKm=lunar ? MOON_MEAN_RADIUS_KM : EARTH_MEAN_RADIUS_KM;
  const orbitKm=lunar ? 100 : 400, radius=1000*radiusKm;
  const spin=TAU/(lunar ? 27.32166*86400 : 86164.09);
  const boundary=lunar ? 15240 : 121920;
  const coast=coastFor(radius,orbitKm*1000,boundary,lunar ? 4.9028e12 : 3.9860044e14,
    lunar ? 0 : 1.55*rad,spin);
  const flight=descent(radius,coast,boundary,lunar ? moonKnots : earthKnots);
  const cues=lunar ? [[8,0],[16,300],[22,510],[29,619],[35,687],[42,727]]
    : [[8,0],[14,245],[20,510],[26,805],[31,1155],[36,1370],[40,1520],[45,1640],[50,1716],[56,1762]];
  const duration=cues.at(-1)[0];
  const physicalTime=clock([[0,0],...cues.map(([s,t])=>[s,t+coast.duration])]);

  function pose(fraction) {
    const s=duration*(1-clamp(fraction)), time=physicalTime(s);
    const {height,sink,horizontal,arc}=flight.sample(time);
    const speed=Math.hypot(sink,horizontal);
    const rho=lunar ? 0 : density(height);
    const heat=Math.min(1,Math.sqrt(rho/.00041)*(speed/6010)**3);
    const q=.5*rho*speed**2;
    const brake=lunar ? smooth((s-7.2)/2)*(1-smooth((s-26)/9))
      : smooth((3200-height)/2500)*smooth((height-90)/400);
    const tilt=Math.atan2(sink,horizontal)*smooth(horizontal/(lunar?120:52));
    // The Moon has no aerodynamic control authority. Pitch up for thrust
    // braking and settle level above the pad. Earth banks to bleed energy.
    const pitch=lunar ? rad*34*brake : -tilt*(1-brake)+rad*(29*heat+10*brake);
    const u=arc/(arc+420000);
    const wave=TAU*2.5*u;
    const scale=lunar ? 0 : 58000;
    const x=scale*Math.sin(wave)*u*(1-u);
    const dx=scale*420000/(arc+420000)**2 *
      (TAU*2.5*Math.cos(wave)*u*(1-u)+(1-2*u)*Math.sin(wave));
    const bank=lunar ? 0 : rad*(32*smooth(heat/.45)+9*brake)*Math.sin(wave);
    return {s,time,height,sink,horizontal,speed,arc,x,y:local(height),z:7+local(arc),
      pitch,yaw:Math.atan(dx),bank,brake,heat,q,dip:Math.acos(radius/(radius+height)),
      rotation:arc/radius+spin*(flight.duration-time),upper:smooth((height-1200)/15000)};
  }
  function join(height) {
    if(height>=orbitKm*1000) return 1;
    if(height<=0) return 0;
    let lo=0,hi=1;
    for(let i=0;i<28;i++) {
      const mid=(lo+hi)/2;
      if(pose(mid).height<height) lo=mid;
      else hi=mid;
    }
    return (lo+hi)/2;
  }
  return {id:lunar ? 'moon' : 'earth',lunar,radiusKm,orbitKm,duration,pose,join};
}
const profiles = {
  earth:buildProfile(false), moon:buildProfile(true),
  mars:{id:'mars',radiusKm:MARS_RADIUS_KM,orbitKm:MARS_ENTRY_HEIGHT_KM,
    duration:MARS_ENTRY_SECONDS,pose:marsEntry,join:marsJoinFraction},
};

export function flightProfile(id) {
  return Object.hasOwn(profiles,id) ? profiles[id] : null;
}

export function flightWorld(body,isMoon=body?.isMoon,system='sol') {
  if (!body || body.procedural || (body.systemId ?? 'sol')!=='sol' || (system ?? 'sol')!=='sol') return null;
  if (isMoon) return body.id==='moon' && (!body.parentId || body.parentId==='earth') ? 'moon' : null;
  return body.id==='earth'||body.id==='mars' ? body.id : null;
}

export function entryStage(world, fraction, up) {
  const t=(1-clamp(fraction))*profiles[world].duration;
  if (world==='moon') {
    if(t<8) return up?'进入环月轨道':'降轨滑行';
    if(t<22) return up?'加速入轨':'动力制动';
    if(t<29) return up?'动力爬升':'俯瞰着陆区';
    if(t<35) return up?'离开着陆区':'消除横速';
    return up?'垂直起飞':'垂直落月';
  }
  if(t<8) return up?'进入近地轨道':'离轨滑行';
  if(t<14) return up?'飞离大气':'再入高层大气';
  if(t<23) return up?'高空加速':'受热与倾侧';
  if(t<32) return up?'穿越平流层':'滑翔减速';
  const height=profiles.earth.pose(fraction).height;
  if(height>11000) return up?'爬出对流层':'高云层上方';
  if(height>8000) return up?'穿越高云带':'经过高云带';
  if(height>3250) return '低云层上方';
  if(height>1550) return up?'爬升穿云':'下降穿云';
  if(height>750) return up?'接近云底':'云下进近';
  if(t<50) return up?'动力爬升':'反推对准';
  return up?'垂直起飞':'垂直着陆';
}

// A camera move from the full disc to the entry interface. The guidance
// clock starts only once the eye reaches the actual 400 km starting point.
export const EARTH_REVEAL_SECONDS=5.2;
export function earthRevealHeight(remaining) {
  const t=Math.max(0,Math.min(1,remaining/EARTH_REVEAL_SECONDS));
  return 400000 * Math.pow(34,t*t*(3-2*t));
}

export function flightTelemetry(level,maximum,route) {
  if (route?.reveal>0) {
    const height=earthRevealHeight(route.reveal);
    return {height,speed:null,text:Math.round(height/1000).toLocaleString('zh-CN')+' km · 轨道接近'};
  }
  const p=profiles[route.world].pose(level/maximum);
  const speed=route.hold || (route.turn>0 && route.turn<1) ? 0 : p.speed;
  const height=p.height>=1000 ? (p.height/1000).toFixed(1)+' km' : Math.round(p.height)+' m';
  const text=height+' · '+(speed>=1000 ? (speed/1000).toFixed(2)+' km/s' : speed.toFixed(speed>0 && speed<10 ? 1 : 0)+' m/s');
  return {height:p.height,speed,text};
}

export function flightReadout(level,maximum,route) {
  return flightTelemetry(level,maximum,route).text;
}
