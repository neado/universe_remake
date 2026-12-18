// A single closed indexed sphere, biased toward the canyon. The remapped
// longitude turns west as Three.SphereGeometry expects; there is no inset,
// crack, overlapping LOD, or second surface at the edge of the province.
import {HERO_LAT as P,HERO_LON as L} from './topography.mjs';
const pi=Math.PI;
export const W=416,H=228;
const remap=(n,a,b,c,d,e,f)=>n<a?c+(d-c)*n/a:n<b?d+(e-d)*(n-a)/(b-a):e+(f-e)*(n-b)/(1-b);
export const lonAt=i=>L+remap(i/W,.13,.88,pi,1.10,-1.10,-pi);
export const latAt=j=>remap(j/H,.18,.80,pi/2,P+.40,P-.40,-pi/2);
const seek=(t,n,f)=>{let lo=0,hi=n;while(hi-lo>1){let m=(hi+lo)>>1;if(f(m)>t)lo=m;else hi=m;}return lo;};
export function groundCell({x,y,z}){let lon=L+Math.atan2(Math.sin(Math.atan2(z,x)-L),Math.cos(Math.atan2(z,x)-L));return [seek(lon,W,lonAt),seek(Math.asin(Math.min(1,Math.max(-1,y))),H,latAt)];}
