// Fictional terrain; neither the ephemeris nor a measured DEM.
export const ID='dice-i', SYSTEM='dyson-horizon', PARENT='dyson-ice-outpost';
export const ROUTE='atlas-orbit:dice-i', COUNT=24;
export const POLE=Object.freeze([0,.78,Math.sqrt(1-.78**2)]);
export const SITE=Object.freeze([{id:'sink',name:'A · 深坑',x:-.21,y:.09},
 {id:'notch',name:'B · 缺口',x:.41,y:.30},{id:'ridge',name:'C · 高脊',x:-.63,y:-.53}]);
const V=[0,POLE[2],-POLE[1]];
export const exact=(s,b,p,isMoon)=>s===SYSTEM && b===ID && p===PARENT && isMoon===true;
export const limit=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const m=(a,b,t)=>a+(b-a)*t;
const r=(a,b,t)=>{ const u=limit((t-a)/(b-a));return u*u*(3-2*u);};
const gauss=(x,s)=>Math.exp(-((x/s)**2));
function h(x,y,z) {let a=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,2147483647)|0;
 a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967295;}
export function noise(x,y,z=17) {
  const i=Math.floor(x),j=Math.floor(y),u=r(0,1,x-i),v=r(0,1,y-j);
  return m(m(h(i,j,z),h(i+1,j,z),u),m(h(i,j+1,z),h(i+1,j+1,z),u),v);
}
const craters=[[-.24,.08,.46,.375,-.25,.089], [.45,.40,.31,.245,-.25,.050],
  [-.64,-.49,.215,.17,.52,.027],[.30,-.58,.19,.17,-.37,.033], [.78,-.12,.12,.108,.64,.016],
  [-.73,.53,.17,.125,-.6,.021], [1.11,.43,.29,.22,.1,.034],[-.16,.73,.13,.104,-.4,.018],
  [-.618,.21,.115,.083,-.7,.017],[.170,.18,.078,.068,.8,.012],[.408,.62,.090,.072,-.56,.016],[.61,.27,.105,.072,.38,.013]];
export function plateau(x,y) {
  const detail=noise(x*16+5,y*16+13,7),fines=noise(x*45-3,y*45+7,3),coarse=noise(x*3.4+9,y*4.3-6,12);
  let height=.027*(coarse-.5)+.0105*(detail-.5)+.0042*(fines-.5),floor=0,crest=0;
  const separator=x*(.73)+y*.58+.26+.10*Math.sin(3.4*x);
  height+=.024*gauss(separator,.126)*(.45+.55*coarse);
  for(const [cx,cy,aw,bw,tilt,depth] of craters){
    const dx=x-cx,dy=y-cy;if(dx*dx+dy*dy>1.85*aw*aw)continue;
    const u=(Math.cos(tilt)*dx+Math.sin(tilt)*dy)/aw,v=(-Math.sin(tilt)*dx+Math.cos(tilt)*dy)/bw;
    const radial=Math.hypot(u,v), phi=Math.atan2(v,u), radialBlend=r(.09,.45,radial);
    const distance=radial+radialBlend*(.061*Math.sin(phi*5+cx*5)+.029*Math.sin(phi*9-cy*4))+.042*(detail-.5);
    const power=(1-r(.54,1.01,distance));
    const broken=1-(.74*gauss(Math.sin(.5*(phi-.79-cx*3)),.24)+.51*gauss(Math.sin(.5*(phi+2.25+cy*3)),.19))*radialBlend;
    const rim=gauss(distance-1,.105)*broken*(.46+.54*r(.19,.81,detail));
    const brokenSlump=gauss(distance-.76,.081)*(.34+.66*gauss(Math.cos(phi+.68),.71));
    height+=depth*(-power+.40*rim+.135*brokenSlump);
    floor=Math.max(floor,power*.95);crest=Math.max(crest,rim);
  }
  return {height, floor, crest, rough:detail*.53+fines*.47, coarse};
}
export const mapOf=(p)=>[p[0]/.47,(p[1]*V[1]+p[2]*V[2])/.47];
export function surface(x,y,z) {
  const into=y*POLE[1]+z*POLE[2], [u,v]=mapOf([x,y,z]), local=into>0 ? 1-r(.77,1.68,Math.hypot(u,v)):0;
  const a=noise(x*22+z*5+3,y*24+z*13-7,28), b=noise(x*58-z*21+9,y*83+z*44+8,116);
  const c=noise(x*133+z*59-21,y*139-z*87+16,91),background=.012*(a-.5)+.0049*(b-.5)+.0009*(c-.5);
  const p=local>0 ? plateau(u,v):{height:0,floor:0,crest:0,rough:0,coarse:0};
  const fine=Math.max(0,c-.52);
  const core=.327+.13*(a-.5)+.118*(b-.5)+.14*(c-.5)-.13*fine*fine;
  const dark=local*(.114+.076*p.coarse)*p.floor, lit=local*.118*p.crest, strata=local*.093*(p.rough-.5);
  const shade=limit(core-dark+lit+strata);
  return {height:background+local*p.height*.37, rgb:[limit(shade*.86+.022),limit(shade*.98+.023),limit(shade*1.10+.029)]};
}
function buildGrid(){
 const size=216, span=3.60, data=new Float32Array(size*size);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=(i/(size-1)-.5)*span,y=(j/(size-1)-.5)*span;data[j*size+i]=plateau(x,y).height;}
 return {size,span,data};
}
export const grid=()=>buildGrid();
export function at(g,x,y) {
 const {size,span,data}=g;
 const i0=limit((x/span+.5)*(size-1),0,size-1.001),j0=limit((y/span+.5)*(size-1),0,size-1.001);
 const i=Math.floor(i0),j=Math.floor(j0),u=i0-i,v=j0-j;
 return m(m(data[j*size+i],data[j*size+i+1],u),m(data[(j+1)*size+i],data[(j+1)*size+i+1],u),v);
}
export function horizon(g,x,y,azimuth){
 const a=azimuth*Math.PI/180, dx=Math.sin(a),dy=-Math.cos(a),base=at(g,x,y);
 let max=0;
 for(let i=.013;i<=.84;i=i*1.113+.004){
   max=Math.max(max,(at(g,x+dx*i,y+dy*i)-base)/i);
 }
 return Math.atan(max)*180/Math.PI;
}
export const directions=Object.freeze(Array.from({length:COUNT},(_,i)=>i*360/COUNT));
export function summarize(g,x,y,elevation,azimuth){
 const limitDeg=horizon(g,x,y,azimuth), hits=directions.filter(d=>elevation>horizon(g,x,y,d)).length;
 return {direct:elevation>limitDeg,limitDeg,hits};
}
export function relayCatalogHost(system,dest){
 if(!exact(system?.id,dest?.id,dest?.parentId,dest?.isMoon) || dest.systemId!==SYSTEM)return null;
 const entry=system.planets?.find(p=>p.id===PARENT&&p.moons?.some(m=>m.id===ID));
 return entry??null;
}
