import { MARS_RADIUS_KM } from './martian-surface-sky.js';

// One illustrative equatorial, prograde descent. SI units in this file.
// 300 km circular orbit, -91.15 m/s burn, beta 145 kg/m², L/D .08,
// rho = .015 exp(-h/10800). Below 5 km the braking profile is prescribed.
// Columns: physical time, height, radial speed, remaining ground arc, arc rate.
// Hermite samples preserve velocity without running an integrator on the render thread.
const track = [
  [0, 300000, 0, 6347413.20223, -2806.0504],
  [350, 289901.59352, -57.2788, 5363339.46879, -2822.795],
  [700, 260503.0611, -109.42813, 4367624.22028, -2872.33568],
  [1050, 214503.28516, -151.28154, 3349145.66888, -2952.2979],
  [1300, 173905.01912, -172.04688, 2602173.17786, -3025.45536],
  [1573.3131, 125000, -183.74358, 1763009.0313, -3116.68826],
  [1700, 101628.75126, -184.7129, 1365414.89335, -3159.54103],
  [1817.57598, 80000, -182.67116, 992099.57439, -3185.48542],
  [1910, 63291.79009, -178.40984, 698639.78217, -3147.34314],
  [1960, 54456.96448, -174.83796, 543279.38407, -3053.08016],
  [1990, 49248.41354, -172.3831, 453179.08543, -2945.56135],
  [2027, 42924.39623, -169.5643, 347787.36955, -2735.11451],
  [2055, 38197.59761, -168.24682, 274255.33046, -2506.77684],
  [2095, 31465.29867, -169.0005, 182190.29862, -2078.28149],
  [2132.5, 25056.51814, -173.37925, 113017.17833, -1604.72167],
  [2160, 20222.55893, -178.33533, 73750.97904, -1253.59764],
  [2190, 14785.75177, -184.03528, 41505.17404, -904.51559],
  [2210, 11072.1673, -187.17802, 25464.82159, -704.45493],
  [2230, 7306.14748, -189.19255, 13121.71805, -535.06897],
  [2242.17142, 5000, -189.63831, 7155.58182, -447.16099],
  [2255, 2871.71633, -142.169, 2815.60589, -240.11013],
  [2275, 768.39198, -68.16344, 226.18933, -44.70164],
  [2290.17817, 160, -12, 0, 0],
  [2315.17817, 0, -0.8, 0, 0],
];
export const MARS_ENTRY_SECONDS = 48;
export const MARS_ENTRY_HEIGHT_KM = track[0][1] / 1000;
export const MARS_ORBIT_TILT = 24 * Math.PI / 180;
const R = 1000 * MARS_RADIUS_KM;
const RAD = Math.PI / 180;
export const MARS_TOUCHDOWN_TIME = track.at(-1)[0];
const omega = 2 * Math.PI / (86400 * 1.02595676);
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x*x*(3-2*x); };
const mix = (a,b,x) => a+(b-a)*x;
const schedule = [[0,0],[7,5],[12,7],[20,11],[25,14],[34,19],[41,22],[48,23]];
const slope = i => (track[schedule[i+1][1]][0] - track[schedule[i][1]][0]) / (schedule[i+1][0] - schedule[i][0]);
const pace = schedule.map((_,i) => {
  if (!i) return slope(0);
  if (i === schedule.length-1) return slope(i-1);
  // Harmonic mean avoids a change of apparent speed at each time-compression cue.
  return 2 / (1/slope(i-1)+1/slope(i));
});
function hermite(a, b, da, db, span, x) {
  const k = 3*(b-a)-span*(2*da+db);
  const j = 2*(a-b)+span*(da+db);
  return a+x*(span*da+x*(k+x*j));
}
function derivative(a,b,da,db,span,x) {
  return da+x*(2*(3*(b-a)/span-2*da-db)+3*x*(2*(a-b)/span+da+db));
}
function physicalTime(s) {
  let i=0;
  while (i<schedule.length-2 && s>schedule[i+1][0]) i++;
  const [start,a]=schedule[i], [end,b]=schedule[i+1];
  return hermite(track[a][0], track[b][0], pace[i], pace[i+1], end-start, (s-start)/(end-start));
}

// Timeline level remains a save/controls coordinate. Neither it nor the
// floating-origin render offsets are measurements of atmospheric height.
export function marsEntry(fraction) {
  const s = MARS_ENTRY_SECONDS * (1-clamp(fraction));
  const time = physicalTime(s);
  let i=0;
  while (i<track.length-2 && time>track[i+1][0]) ++i;
  const a=track[i], b=track[i+1], span=b[0]-a[0], u=clamp((time-a[0])/span);
  const height = s===MARS_ENTRY_SECONDS ? 0 : Math.max(0,hermite(a[1],b[1],a[2],b[2],span,u));
  const arc = Math.max(0,hermite(a[3],b[3],a[4],b[4],span,u));
  const sink = -derivative(a[1],b[1],a[2],b[2],span,u);
  const horizontal = Math.max(0,-derivative(a[3],b[3],a[4],b[4],span,u)*(1+height/R));
  const speed = Math.hypot(sink,horizontal);
  const rho = .015*Math.exp(-height/10800);
  const heat = Math.min(1,Math.sqrt(rho/.00028183572)*(speed/2774.937)**3);
  const q = .5*rho*speed*speed;
  const dip = Math.acos(R/(R+height));
  const rotation = arc/R + (MARS_TOUCHDOWN_TIME-time)*omega;
  const brake = smooth((8000-height)/6200) * smooth((height-160)/1150);
  const forward = smooth(horizontal/230);
  // The skiff is VTOL. Follow the velocity through the glide, then flare,
  // bleed off forward speed and level the landing gear before vertical flight.
  const pitch = -Math.atan2(sink,horizontal)*forward*(1-.93*brake) + RAD*(13*heat + 9*brake);
  // Paired, coordinated corrections. The track returns to the pad centreline
  // with zero cross-track velocity. Use the derivative for the heading.
  const bend=arc/(arc+35000);
  const across=2400*Math.sin(Math.PI*2*bend)*bend*(1-bend);
  const dx=2400*35000/(arc+35000)**2 *
    (Math.PI*2*Math.cos(2*Math.PI*bend)*bend*(1-bend)+(1-2*bend)*Math.sin(2*Math.PI*bend));
  const yaw=Math.atan(dx);
  const bank=RAD*(12*heat*Math.sin((s-11)*.34)+5*brake*Math.sin((s-33)*.72));
  // Keep Three's local matrices small. The sky traces the full geodesic.
  const local = d => d<=4000 ? d : 4000+2000*Math.tanh((d-4000)/2000);
  return {time,s,height,sink,horizontal,speed,arc,heat,q,dip,rotation,brake,pitch,yaw,bank,
    x:across,y:local(height),z:7+local(arc),upper:smooth((height-1200)/15000)};
}

// Joining from a low pass must not send the pilot back up to 300 km.
export function marsJoinFraction(height) {
  if (height >= track[0][1]) return 1;
  if (height <= 0) return 0;
  let lo=0, hi=1;
  for (let i=0; i<26; i++) {
    const u=(lo+hi)*.5;
    if (marsEntry(u).height < height) lo=u;
    else hi=u;
  }
  return (lo+hi)*.5;
}

// The skiff arrives pointing along the reverse tangent. Both rigs use the same trim.
export function marsReturnPose(player) {
  const first = player.camera === 'first';

  return { x:0, z:0, yaw:Math.PI, pitch:-.06, camera:first ? 'first' : 'third' };
}

export function marsReadout(level, maximum, route) {
  const p=marsEntry(level/maximum);
  if (route?.hold || (route?.turn>0 && route.turn<1)) p.speed=0;
  const altitude = p.height >= 1000 ? (p.height/1000).toFixed(1)+' km' : p.height.toFixed(0)+' m';
  return altitude + ' · ' + (p.speed>1000 ? (p.speed/1000).toFixed(2)+' km/s' : p.speed.toFixed(p.speed>0 && p.speed<10 ? 1 : 0)+' m/s');
}
export function marsStage(fraction, up) {
  const s=MARS_ENTRY_SECONDS*(1-clamp(fraction));
  if (s<7) return up ? '进入环火轨道' : '离轨滑行';
  if (s<12) return up ? '脱离大气' : '掠入稀薄大气';
  if (s<22) return up ? '稀薄高空 · 入轨' : '高空掠行 · 受热';
  if (s<30) return up ? '加速爬升' : '气动减速';
  if (s<34) return up ? '越过尘霭' : '穿越尘霭';
  if (s<41) return up ? '动力爬升' : '反推对准';
  return up ? '垂直起飞' : '垂直着陆';
}
