// All coordinates are model nucleus scales. +X is anti-stellar, +Z is orbital lag.
// Schematic relative displacement ~ beta*t² plus a tangential release velocity.
// No production rates or true sizes are known for this fictional body.
export const regimes=[{beta:1.00,name:'细粒优先 · 强分选'},{beta:.32,name:'粗粒优先 · 弱分选'}];
export function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
export function position(t,g,release,cross,disp,beta){
 const age=t, s=Math.sqrt(g), kick=.38+.69*s;
 const accel=beta*(.26+1.28*g);
 const x=.38+age*(2.0+2.9*kick)+age*age*(10.4+13.6*accel);
 const z=.28+age*(5.9+4.2*(1-s)+1.9*release)+age*age*(4.2+3.3*(1-g)+4.1*release+1.25*Math.sin(3.12*g+t*.9+release));
 const y=.035+age*(1.56*cross+.47*Math.sin(release*2.5+t*3)+disp*(.21+.8*t))+.5*age*age*(release-.32);
 return [x,y,z];
}
