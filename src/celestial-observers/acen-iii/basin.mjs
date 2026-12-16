/** An aged interrupted scarp field. Unit-sphere artistic geometry, not Callisto topography. */
const lon=18*Math.PI/180, lat=6*Math.PI/180;
export const BASIN_CENTER=Object.freeze([Math.sin(lon)*Math.cos(lat),Math.sin(lat),Math.cos(lon)*Math.cos(lat)]);
const [cx,cy,cz]=BASIN_CENTER;
const east=[Math.cos(lon),0,-Math.sin(lon)];
const north=[-Math.sin(lon)*Math.sin(lat),Math.cos(lat),-Math.cos(lon)*Math.sin(lat)];
// Chord-radius, sunward crest width, and relief amplitude. Each crest has a
// lower, wider depleted terrace behind it rather than a painted neon outline.
export const BASIN_SCARPS=Object.freeze([
 [.245,.014,.0105],[.328,.019,.0128],[.426,.022,.0114],[.545,.024,.0098],[.667,.027,.0080],
].map(Object.freeze));
const smooth=(a,b,x)=>{let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
export function sampleBasin(x,y,z,weather,decor, gradient=false){
 const cos=x*cx+y*cy+z*cz;
 if(cos<.685)return null;
 const chord=Math.sqrt(Math.max(0,2*(1-cos)));
 const u=x*east[0]+z*east[2],v=x*north[0]+y*north[1]+z*north[2];
 const phi=Math.atan2(v,u);
 const radialWarp=1 + .055*Math.sin(2*phi+.6)+.024*Math.sin(5*phi-1.2)+.018*Math.cos(8*phi);
 const r=chord*radialWarp+.0052*(weather-.5);
 const floor=1-smooth(.112,.219,r);
 let h=-.012*floor, dh=0, albedo=.106*floor*(.68+.55*weather), scarp=0;
 // Segment collapse, burial under younger craters, and pinching width.
 for(let i=0;i<BASIN_SCARPS.length;i++){
  const [m,w,k]=BASIN_SCARPS[i];
  if(Math.abs(r-m)>w*3.6)continue;
  const segment=.24+.76*smooth(-.42,.22,Math.sin(3*phi+1.1*i)+.41*Math.sin(7*phi-1.35*i));
  const asym=w*(.84+.36*decor);
  const a=(r-m)/asym, b=(r-m+asym*.87)/(asym*1.56);
  const crest=Math.exp(-a*a), terrace=Math.exp(-b*b);
  const power=segment*k;
  h+=power*(crest-.59*terrace);
  dh+=power*(-2*a/asym*crest+.59*2*b/(asym*1.56)*terrace);
  albedo+=segment*(.045*crest-.016*terrace);
  scarp=Math.max(scarp,crest*segment);
 }
 const d=gradient && chord>.025 ? -radialWarp*dh/chord : 0;
 return {h,dx:d*cx,dy:d*cy,dz:d*cz,albedo,scarp,untouched:1-.70*floor};
}
