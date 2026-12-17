// Fly along the wind-swept flank. The camera stays on the same physical
// trajectory for both escape hypotheses: never chase the current model tip.
export function wakeTrack(r,u,rel){
 const knots=[[2.4,-6.4,1.5],[1.5,-4.65,.72],[.68,-3.68,.25],[-.2,-4.35,.45],[-2.8,-4.9,1.55],[-4.6,-3.7,2.6],[-3.5,-1.5,5.6]];
 return {pts:knots.map(p=>rel(...p.map(x=>x*r))), aim:rel(-r*(1.25+.36*Math.cos(2*Math.PI*u)),0,r*.08)};
}
