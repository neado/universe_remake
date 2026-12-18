// Local coordinates, in the game's length units. No catalog or physics state is mutated.
// Deterministic fictional collision family, not an astronomical measurement.
export const ID = 'kep-belt';
export const SYSTEM = 'kepler-oceanica';
export const ROUTE = 'deep-approach:' + ID;
export const ANCHOR = Object.freeze([Math.cos(.41)*1710, 56, Math.sin(.41)*1710]);
export const YAW = -.41;
export const matches = (system, id, route) =>
  system === SYSTEM && id === ID && (route === undefined || route === ROUTE);

const step = seed => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

// Both lobes have different opening angle, curvature AND depth. The broadening
// empty wedge is geometric: no grain with radius r intrudes into its centre.
export function makeFamily() {
  const rand = step(0x4b455042);
  const out = {coarse:[],fine:[],tracers:[]};
  for (const [type, count] of [['coarse',30],['fine',190],['tracers',36]]) {
    for (let i=0;i<count;i++) {
      const lobe = i%5<3 ? 1 : -1;
      const t = .035+.965*((i+rand()*.8)/count);
      const x = -15 + 78*t;
      const width = 1.1 + t*4;
      const y = 1.9 + lobe*(4.5+15*t+4*Math.sin(Math.PI*t)+(rand()-.5)*width);
      const z = lobe*(3+10*t) + 4.6*Math.sin(t*Math.PI*(lobe>0?1.2:1.8)) + (rand()-.5)*(2.5+6*t);
      const size = type==='coarse' ? 1.45+2.6*(1-t)*rand() :
        (type==='fine' ? .42+.62*rand()*(1.2-.45*t) : .34+.56*rand());
      out[type].push({p:[x,y,z],s:[size*(1+1.05*rand()),size*(.51+.32*rand()),size*(.53+.45*rand())],
        a:[(rand()-.5)*1.25,(rand()-.5)*2.0,lobe*(.16+.38*t)+(rand()-.5)*.55],
        mineral:rand(),lobe,t});
    }
  }
  return out;
}

// Length-based trial across the same deposits, not a simulation of instantaneous fragmentation.
// Rock family is static in the rotating belt frame; live travel supplies relative motion.
export function sampleTrack(u, aspect=16/9) {
  u = Math.min(1,Math.max(0,Number(u)||0));
  aspect = Math.max(.25, Math.min(4, Number(aspect)||16/9));
  // Quintic endpoint easing keeps handover endpoints from overshooting.
  const t=u*u*u*(u*(u*6-15)+10);
  const sway = Math.sin(t*Math.PI);
  const extra = Math.max(0, (1.68/aspect)-1)*78;
  return { eye:[-43+76*t,29-12*sway+extra*.20,112-40*sway+extra],
    look:[3+11*t,1.5+1.6*sway,0], fov:48+3*(1-sway) };
}
