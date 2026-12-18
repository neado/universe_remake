// Rotating source with constant grain speed. Positions are in compressed display units;
// neither scene distance nor elapsed presentation time is a calibrated physical scale.
export const PERIOD_H = 6;
export const CASES = [{v:24,name:'缓速尘壳'},{v:42,name:'快速尘壳'}];
export const pitchKm = (v) => v * PERIOD_H * 3.6;
export const turns = 2.45;
export const axialOrigin=.57;
const tau=Math.PI*2;
export function unroll(t, v, az=0, ruffle=0) {
  const a=t*tau+az + .11*Math.sin(2.4*t+.7);
  const rr=.34+t*pitchKm(v)/260, b=.02 + t*.12;
  const ripple=ruffle*(.09+.035*t)+.041*Math.sin(a*4.1+t*1.8);
  return [(rr+ripple)*Math.cos(a),axialOrigin+t*.35+t*t*.055+b*Math.sin(2*a+.6)+ruffle*(.11+.1*t),(rr+ripple)*Math.sin(a)*.84];
}
export function seeded(seed=89){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}

