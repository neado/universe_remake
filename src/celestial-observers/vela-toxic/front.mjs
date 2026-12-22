// A deliberately kinematic, fictional gravity-wave packet in a stratified cloud deck.
// Longitudes wrap; repeating the primary crest is avoided by a body-fixed packet envelope.
// Heights are exaggerated for legibility and are never described as planetary measurements.
const tau=2*Math.PI,mix=(a,b,t)=>a+(b-a)*t,cap=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
export const anchorCount=11;
export const stages=Object.freeze([{hours:0,advance:0,breaking:.34},{hours:3,advance:.176,breaking:1.03}]);
const s=Math.sin,c=Math.cos,exp=Math.exp;
export function frontAt(x){return .06+.31*s(x+.49)-.12*c(2*x-.54)+.055*s(3*x+.21)}
// Four bounded openings carried with the upper front, not with the camera or the lower deck.
// Each entry is [longitude, mouth half-width, feather, cross-front skew, bank direction] in radians.
// The fifth-order lip joins the untouched field with zero slope and curvature.
const cuts=[[.76,.074,.11,.19,1],[2.08,.13,.14,-.13,-1],[3.62,.10,.11,.16,1],[5.34,.16,.15,-.22,1]];
const ease=t=>(t=cap(t),t*t*t*(10+t*(-15+6*t)));
function upperWindow(a,d) {
 const reach=Math.abs(d-.020);
 if(reach>=.41)return [0,0];
 const band=1-ease((reach-.27)/.14);
 const lon=a-tau*Math.floor(a/tau);
 // All apertures are away from the longitude seam; skirt, skew and penumbra fit these bounds.
 for(const [mid,mouth,feather,skew,lee] of cuts){
  const x=lon-mid;if(Math.abs(x)>.56)continue;
  const u=x-skew*d,v=Math.abs(u),opening=band*(1-ease((v-mouth)/feather));
  // Lateral self-shading approximation on the lower deck under the lee bank. Not a second shell.
  const ramp=lee*u-mouth+.030,penumbra=band*ease((ramp+.065)/.080)*(1-ease((ramp-.005)/.090));
  return [opening,penumbra];
 }
 return [0,0];
}
const pol=(v)=>cap((1.56-Math.abs(v))/.33);
export function field(x,y,mode=0){
 const {advance,breaking}=stages[mode], cf=pol(y),a=x-advance;
 // Oblique wave-train; each cusp is sheared around a different vortex centre.
 const v=y-frontAt(a),phase=a*anchorCount+.74*s(2*a+.5)+.53*s(3*a-1.9);
 const t=phase-tau*Math.round(phase/tau);
 const px=t/anchorCount,py=v-.013*s(2*a);
 const radius=(px/.222)**2+(py/.172)**2;
 // A C² compact support makes both sides of adjacent packets meet without a vertical splice.
 const q=cap(1-(Math.abs(t)/Math.PI)**2);
 const rot=-(1.52+.28*s(3*a)+breaking)*exp(-radius)*q*q*q;
 const bx=px*c(rot)-py*s(rot),by=px*s(rot)+py*c(rot);
 const ttl=.70+.17*s(2*a+.7)+.12*s(5*a-.9);
 const und=.013*s(30*a+6*y)+.004*s(83*a-10*y);
 const d=by-und,warp=4.1*s(2.0*x+3.4*y)+2.5*s(5*x-8*y)+1.1*s(9*x+18*y);
 const fleck=.50+.23*s(35*x+warp*2+53*y)+.14*s(91*x+warp*4-98*y)+.105*s(155*x+162*y+4.5*warp);
 const crest=exp(-1*((d-.012)/.073)**2)*ttl;
 const peak=exp(-1*((d-.032)/.027)**2)*ttl;
 const lip=exp(-1*((d+.063)/.024)**2);
 const b1=exp(-1*((d-.158)/(.023+.006*c(3*a)))**2)*(.49+.31*s(2*a+.52));
 const b2=exp(-1*((d-.24)/.014)**2)*(.32+.18*s(4*a-.17));
 const saw=(.5+.5*c(151*d+7*bx*q*q*q+1.2*s(21*a)))*(.5+.5*s(4*a+.6));
 const skirt=exp(-1*((d+.16)/.14)**2)*saw*.36;
 // Braided secondary deck: largely horizontal fine streaks and interrupted dark windows.
 const under=y+.052*s(3*x+.61)+.027*s(8*x-3*y)+.014*s(19*x+12*y);
 const strata=.5+.5*s(23*under+2.2*s(3*x-9*y)+1.1*s(8*x+11*y));
 const fil=.5+.5*s(96*under+2.5*s(13*x+18*y)+1.65*s(5*x-4*y));
 const holes=cap(.45+.62*s(4*x-1.1)*c(8*under+1.9)+.42*s(5*x+7*under),0,1);
 const base=cap(.22+.34*strata+.20*fil+.22*fleck-.44*holes);
 const [opening,penumbra]=upperWindow(a,d);
 const upper=1-opening;
 const cloud=upper*cap((crest*(.58+.36*fleck)+peak*.23+b1+b2+skirt)*cf);
 const trench=cap(upper*lip*ttl*cf+.17*holes);
 const height=(.0055*strata+.002*fil+.001*fleck+upper*.030*crest+upper*.011*peak+upper*.014*(b1+b2)+upper*.010*skirt)*cf;
 const grain=(fleck-.5)*.07;
 // Linear-light colour. Cool (malachite) exposed haze; ochre cusp crest and pale forward lip.
 const lo=[.013,.047,.046],hi=[.088,.205,.111],umber=[.39,.189,.046],gold=[.95,.71,.285];
 const top=cap(.22+peak*.52+fleck*.35);
 const rgb=lo.map((l,i)=>cap(mix(mix(l,hi[i],base)*(1-.71*trench)*(1-.29*penumbra),mix(umber[i],gold[i],top),cloud)+grain*(.4+.6*cloud),.002,1));
 return {rgb,height,crest:upper*crest};
}
