// A fictional horst-and-graben system. All distances below are construction
// coordinates on the sphere, not measured Martian or exoplanet topography.
import {landscape as oldLand} from './legacy-relief.mjs';
export const RADIUS_MODEL_KM=2700, EXAGGERATION=31, INTERVAL_KM=.5;
const {sin:S,cos:C,exp:E,abs:A,min,max,PI}=Math;
export function ease(a,b,x){const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
export const HERO_LON=2.68,HERO_LAT=.41;
export function axes(lon,lat){const c=C(lat);return [c*C(lon),S(lat),c*S(lon)];}
export const displayFactor=km=>1.060+km*EXAGGERATION/RADIUS_MODEL_KM;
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
 const rough=.010*S(23*x+3*y)+.005*C(61*x+23*y);
 const line=trunk(x),w=.070+.023*(.5+.5*C(5*x+.2))+.037*E(-14*(x+.22)**2);
 const main=ch(y,line+rough,w,2.9*ease(.78,1.17,A(x)));
 // Tributaries terminate in headwalls; no parallel global bands.
 const a=ch(y,line+.49*(x+.56)+.041*S(8*(x+.56)),.060+.023*ease(-.5,.3,x),3.8*(1-ease(-.61,-.39,x)+ease(.14,.53,x)));
 const b=ch(y,line-.52*(x-.04)-.048*S(8.5*(x-.04)),.052+.014*ease(.03,.65,x),3.9*(1-ease(-.04,.14,x)+ease(.56,.92,x)));
 const c=ch(y,line-.35*(x+.50)-.031*S(11*(x+.50)),.046,3.8*(1-ease(-.57,-.43,x)+ease(-.27,-.03,x)));
 const d=min(main,a,b,c),bank=(y-line)/(w+.0001);
 const side=bank<0?-1:1,scallop=.19*C(x*24+side*1.7)+.065*S(x*41-y*9)+.055*C(72*x+side*13*y);
 // Short joint-guided gullies cut through local caprock; irregular ledge
 // fronts break differently on opposite banks. These are displaced vertices.
 const ravine=.39*Math.pow(.5+.5*C(37*x+side*2.7+1.1*S(11*x)-3*y),7)+.21*Math.pow(.5+.5*C(79*x-side*.6+3*y),6);
 const t=d+(scallop-ravine)*ease(.25,.83,d);
 const levels=.31*ease(.45,.60,t)+.23*ease(.83,1.00,t+.05*S(16*x+side))+.30*ease(1.16,1.34,t-.047*C(26*x-side))+.16*ease(1.52,1.66,t);
 const floor=-4.02+.23*S(6*x+.4)+.10*S(29*x+17*y)+.055*C(75*y-18*x);
 let talus=0;
 for(const [cx,sg,rx,ry,height] of rubble){
  if(A(x-cx)>rx*1.42)continue;
  const run=(1.22-(y-trunk(cx))*sg/w)/1.05;
  if(run<=0||run>=1.15)continue;
  const width=rx*(.23+.88*run),u=(x-cx-.016*run*sg)/width;
  if(A(u)>1)continue;
  talus+=2.2*height*(1-u*u)*ease(0,.2,run)*(1-ease(.48,1.15,run))*(1+.11*S(93*x+27*y));
 }
 // Broad divide between the main valley and the southern tributary. Its
 // crest survives where the two gully heads would otherwise erase the spur.
 const forkSep=-.52*(x-.04)-.048*S(8.5*(x-.04));
 const spur=1.27*ease(.22,.36,x)*(1-ease(.50,.66,x))*E(-((y-line-.50*forkSep)**2)/.00057);
 const incised=floor+spur+(plateau-floor)*levels+talus*(1-.42*levels)-.18*E(-((bank-.13*S(11*x))**2)/.018)*(1-levels);
 const km=(1-province)*(plateau+.35*legacy[0])+province*incised;
 return [km,(1-province)*.43*legacy[1]+province*(1-ease(1.48,1.75,t)),legacy[2],legacy[3]];
}
