// Teaching instrument: simulated values are not observations of any real
// star, time, or spacecraft pass.
export const SOURCES = Object.freeze({
  instrument:'https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/ultraviolet-imaging-spectrograph/',
  history:'https://science.nasa.gov/missions/cassini/cassini-significant-events-80917-81517/',
  geometry:'https://pds-rings.seti.org/cassini/uvis/UVIS_Users_Guide_v2.pdf',
  boundaries:'https://pds-rings.seti.org/saturn/saturn_rings_table.html',
  data:'https://pds-rings.seti.org/cassini/uvis/access.html',
});
const band=(id,name,innerKm,outerKm)=>Object.freeze({id,name,innerKm,outerKm});
export const RINGS=Object.freeze([
  band('c','C 环',74491,91975),
  band('b','B 环',91975,117500), // schematic common boundary
  band('cassini','卡西尼缝',117500,122050),
  band('a','A 环',122050,136770),
  band('roche','洛希分区',136770,139380),
  band('f','F 环',139826,140612),
]);
export const ENCKE=band('encke','恩克缝',133423,133745);
const outside=band('outside','主环之外／未建模',Infinity,Infinity);
const quiet=band('quiet','A/F 环之间的稀薄区',139380,139826);
export const SWEEP=Object.freeze({start:143500,end:72000});
export const ANGLES=Object.freeze({high:60,grazing:22});
export const DISCLOSURE='教学模拟 · 环边界参考 PDS；不是卡西尼逐次实测光变';
const unit=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
export const radiusAt=phase=>SWEEP.start+(SWEEP.end-SWEEP.start)*unit(phase);
export const phaseAt=radius=>(unit((radius-SWEEP.start)/(SWEEP.end-SWEEP.start)));
export const STOPS=Object.freeze([
  {id:'reference',label:'无遮挡',phase:0},
  {id:'encke',label:'恩克缝',phase:phaseAt(133584)},
  {id:'a',label:'A 环',phase:phaseAt(128000)},
  {id:'cassini',label:'卡西尼缝',phase:phaseAt(119700)},
  {id:'b',label:'B 环',phase:phaseAt(107050)},
].map(Object.freeze));
const contains=(r,b)=>r>=b.innerKm&&r<b.outerKm;
export function regionAt(radius) {
  return contains(radius,ENCKE)?ENCKE:RINGS.find(f=>contains(radius,f))??
    (contains(radius,quiet)?quiet:outside);
}
export function depthAt(r,feature=regionAt(r)) {
  if (!Number.isFinite(r)) return 0;
  const q=r*.001, bump=(c,w)=>Math.exp(-(((r-c)/w)**2));
  switch(feature.id) {
    case 'b': return 2.48+.72*Math.sin(q*1.02)+.37*Math.sin(q*4.9)+.50*bump(107050,4250);
    case 'a': return .57+.11*Math.sin(q*1.42)+.08*Math.cos(q*5.2);
    case 'c': return .16+.052*Math.sin(q*1.1)+.033*Math.cos(q*6.3);
    case 'cassini': return .042+.024*Math.sin(q*2.6)+.008*Math.sin(q*9.9);
    case 'f': return .016+.15*bump(140224,88);
    case 'roche': case 'encke': return .002;
    default: return 0;
  }
}
export function transmission(depth, deg) {
  if (!Number.isFinite(depth)||depth<0||!Number.isFinite(deg)||Math.abs(deg)<12||Math.abs(deg)>90) return null;
  return Math.exp(-depth/Math.sin(Math.abs(deg)*Math.PI/180));
}
export function sample(radiusKm,elevationDeg) {
  const region=regionAt(radiusKm);
  const valid=Number.isFinite(radiusKm)&&radiusKm>=SWEEP.end&&radiusKm<=SWEEP.start;
  const depthNormal=valid?depthAt(radiusKm,region):null;
  return {kind:'synthetic-stellar-occultation',radiusKm,elevationDeg,regionId:region.id,region:region.name,
    depthNormal,transmission:valid?transmission(depthNormal,elevationDeg):null};
}
export const BOUNDARIES=Object.freeze([...new Set([SWEEP.end,SWEEP.start,ENCKE.innerKm,ENCKE.outerKm,
  ...RINGS.flatMap(r=>[r.innerKm,r.outerKm])])].sort((a,b)=>a-b));
export const SAMPLE_RADII=Object.freeze([...new Set([
  ...Array.from({length:641},(_,i)=>radiusAt(i/640)),
  ...BOUNDARIES.flatMap(r=>[r-3,r+3]).filter(r=>r>=SWEEP.end&&r<=SWEEP.start),133584,140224,
])].sort((a,b)=>a-b));
