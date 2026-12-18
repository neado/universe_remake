// A fictional horst-and-graben system. All distances below are construction
// coordinates on the sphere, not measured Martian or exoplanet topography.
import {landscape as oldLand} from './legacy-relief.mjs';
export const RADIUS_MODEL_KM=2700, EXAGGERATION=18, INTERVAL_KM=.5;
const {sin:S,cos:C,exp:E,abs:A,min,max,PI}=Math;
export function ease(a,b,x){const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
export const HERO_LON=2.68,HERO_LAT=.41;
export function axes(lon,lat){const c=C(lat);return [c*C(lon),S(lat),c*S(lon)];}
export const displayFactor=km=>1.034+km*EXAGGERATION/RADIUS_MODEL_KM;
export const trunk=(x)=>.088*S(3.7*x+.33)-.052*S(7.2*x-.5)+.030*S(14*x+.2)+.095*x;
const rubble=[
 [-.57,1.04,.106,.057,.87],[-.53,.67,.063,.048,.68],[-.49,.42,.074,.055,.44],
 [-.24,-.84,.125,.044,.77],[-.18,-.59,.081,.049,.59],[-.14,-.36,.046,.034,.47],
 [.10,1.16,.089,.065,.43],[.16,.87,.100,.042,.73],[.20,.67,.065,.046,.44],
 [.42,-.78,.070,.042,.84],[.47,-.55,.057,.062,.51],[.54,-.43,.045,.032,.36],
 [.63,.88,.082,.052,.66],[.69,.58,.065,.039,.53]];
const ch=(y,line,width,fade)=>Math.hypot((y-line)/width,fade);
export function landscape(X,Y,Z){
 const lon=Math.atan2(Z,X),lat=Math.asin(max(-1,min(1,Y))),x=Math.atan2(S(lon-HERO_LON),C(lon-HERO_LON)),y=lat-HERO_LAT;
 const legacy=oldLand(X,Y,Z);
 // Independent low-relief country rock outside the hero province; preserve the
 // older canyon network elsewhere, but do not cut identical global stripes.
 const plateau=.78+.38*S(7*X+4*Y)*C(5*Z-3*Y)+.21*S(17*Z+3*X)*C(13*Y)+.14*legacy[2];
 const province=(1-ease(.94,1.31,A(x)))*(1-ease(.48,.77,A(y)));
 if(province<1e-6)return [plateau+.35*legacy[0],.43*legacy[1],legacy[2],legacy[3]];
 const rough=.011*S(34*x+6*y)+.009*S(55*x-19*y+.5)+.006*C(79*x+30*y);
 const line=trunk(x),w=.070+.023*(.5+.5*C(5*x+.2))+.037*E(-14*(x+.22)**2);
 const main=ch(y,line+rough,w,2.9*ease(.78,1.17,A(x)));
 // Tributaries terminate in headwalls; no parallel global bands.
 const a=ch(y,line+.49*(x+.56)+.041*S(8*(x+.56)),.060+.023*ease(-.5,.3,x),3.8*(1-ease(-.61,-.39,x)+ease(.14,.53,x)));
 const b=ch(y,line-.52*(x-.04)-.048*S(8.5*(x-.04)),.052+.014*ease(.03,.65,x),3.9*(1-ease(-.04,.14,x)+ease(.56,.92,x)));
 const c=ch(y,line-.35*(x+.50)-.031*S(11*(x+.50)),.046,3.8*(1-ease(-.57,-.43,x)+ease(-.27,-.03,x)));
 const d=min(main,a,b,c),bank=(y-line)/(w+.0001);
 const block=.09*S(15*x+8*y)+.09*S(28*y-12*x)+.05*C(54*x+19*y);
 const t=d+block,levels=.25*ease(.44,.67,t)+.12*ease(.76,.92,t)+.28*ease(.98,1.13,t)+.15*ease(1.30,1.43,t)+.20*ease(1.48,1.65,t);
 const floor=-4.02+.23*S(6*x+.4)+.10*S(29*x+17*y)+.055*C(75*y-18*x);
 let talus=0;
 for(const [cx,side,rx,ry,h] of rubble){if(A(x-cx)>rx*1.8)continue; const q=((x-cx)/rx)**2+((y-trunk(cx)-side*w)/ry)**2;
 if(q<4)talus+=h*E(-1.63*q)*(1+.20*S(87*x-41*y)+.15*C(122*y+37*x));}
 const incised=floor+(plateau-floor)*levels+talus*(1-.38*levels);
 const km=(1-province)*(plateau+.35*legacy[0])+province*incised;
 return [km,(1-province)*.43*legacy[1]+province*(1-ease(1.48,1.75,t)),legacy[2],legacy[3]];
}
