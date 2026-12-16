export const NEBULA_I_ID='ctitan-i', NEBULA_I_PARENT='crab-titan', NEBULA_I_SYSTEM='crab-nebula';
export const NEBULA_I_ROUTE='atlas-orbit:ctitan-i';
export const NEBULA_I_BOUNDARY='Nebula M1 是虚构卫星，不是实际的蟹状星云 M1。赤道堆积脊、粒料外观与照明均为模型，没有这颗卫星的测绘。';
export const NEBULA_I_SOURCES=Object.freeze({
 pan:'https://science.nasa.gov/photojournal/pan-revealed/',
 compare:'https://science.nasa.gov/photojournal/small-wonders/',
 accretion:'https://doi.org/10.1126/science.1148631'
});
export function matchNebulaI(system,raw,parent){
 const body=raw?.body??raw;
 const host=system?.planets?.find(p=>p.id===NEBULA_I_PARENT);
 const authored=host?.moons?.find(m=>m.id===NEBULA_I_ID);
 return Boolean(system?.id===NEBULA_I_SYSTEM && !system.procedural &&
  host && host===parent && authored && raw?.isMoon===true &&
  raw.id===NEBULA_I_ID && body.id===NEBULA_I_ID && raw.parentId===NEBULA_I_PARENT &&
  [raw.systemId,body.systemId].every(x=>x==null||x===NEBULA_I_SYSTEM) &&
  [raw.route,body.route].every(x=>x==null||x===NEBULA_I_ROUTE) &&
  (body.parentId==null||body.parentId===NEBULA_I_PARENT) &&
  !raw.isStar&&!body.isStar&&!raw.procedural&&!body.procedural);
}
export function canonicalNebulaIHost(system,raw){
 if(system?.id!==NEBULA_I_SYSTEM||raw?.id!==NEBULA_I_ID)return null;
 const host=system.planets?.find(p=>p.id===NEBULA_I_PARENT);
 return matchNebulaI(system,raw,host)?host:null;
}
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const fract=x=>x-Math.floor(x), lerp=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
const norm=(lo,lat)=>[Math.sin(lo)*Math.cos(lat),Math.sin(lat),Math.cos(lo)*Math.cos(lat)];
function hash(x,y,z){
 let t=Math.imul(x,19984799)^Math.imul(y,73003117)^Math.imul(z,90827807);
 t=Math.imul(t^(t>>>16),0x7feb352d);t=Math.imul(t^(t>>>15),0x846ca68b);
 return ((t^(t>>>16))>>>0)/0xffffffff;
}
function noise(x,y,z){
 const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);
 const sx=smooth(0,1,fract(x)),sy=smooth(0,1,fract(y)),sz=smooth(0,1,fract(z));
 const plane=k=>lerp(lerp(hash(X,Y,k),hash(X+1,Y,k),sx),lerp(hash(X,Y+1,k),hash(X+1,Y+1,k),sx),sy);
 return lerp(plane(Z),plane(Z+1),sz);
}
const CRATERS=[
 [-.49,.46,.260,.101,.023],[.59,.51,.159,.048,.014],[-.05,.63,.093,.023,.008],
 [.30,-.54,.19,.058,.017],[-.71,-.58,.124,.038,.010],[1.06,-.42,.095,.023,.008],
 [2.26,.36,.210,.075,.020],[-2.40,-.43,.185,.058,.016],[2.89,-.64,.115,.039,.011],
 [-1.91,.66,.142,.049,.012],[1.33,.78,.097,.026,.009],[-1.15,.31,.065,.019,.006],
 [.75,-.20,.056,.016,.005],[-.27,-.29,.053,.019,.006],[-.23,.30,.039,.011,.004],
 [1.32,-.57,.051,.020,.007],[2.93,.61,.11,.026,.008],[-3.1,-.22,.19,.056,.014],
].map(([lon,lat,r,d,lip])=>[...norm(lon,lat),r,d,lip]);
export const RADIUS_RANGE=Object.freeze([.62,1.38]);
export function evaluateTerrain(x,y,z,out={}) {
 const lon=Math.atan2(x,z), lat=Math.asin(clamp(y,-1,1));
 const low=noise(x*4.4+10,y*4.4,z*4.4);
 const med=noise(x*15-8,y*15+3,z*15), speck=noise(x*64+5,y*64,z*64+15);
 const a=lat-(.048*Math.sin(3*lon+.7)+.024*Math.sin(7*lon-1.3));
 const lobe=.62+.22*Math.sin(3*lon-1)+.14*Math.sin(6*lon+.9)+.07*Math.cos(11*lon-1.4);
 const taper=.136+.055*lobe+.026*Math.sin(lon+1.2);
 const mantle=(1-smooth(.073,taper+.035,Math.abs(a)))*(.83+.17*med);
 // Rounded core and irregular wedge are one surface, not a texture decal or detached disk.
 const chute=smooth(.71,.98,Math.cos(6*lon-.70+.58*Math.sin(2*lon)));
 const notch=chute*(.44+.56*noise(x*12+2,y*4,z*12));
 const wedge=Math.pow(clamp(1-Math.abs(a)/taper),1.33)*(.232+.125*lobe-.069*notch);
 const apron=.016*Math.exp(-Math.pow((a+.034+.009*Math.sin(9*lon))/.024,2))*(1-notch);
 const shoulder=.032*Math.exp(-Math.pow((a-.070-.015*Math.sin(4*lon))/.024,2));
 const lower=.019*Math.exp(-Math.pow((a+.081+.015*Math.cos(6*lon))/.032,2));
 let rho=1/Math.sqrt((x/1.04)**2+(y/.83)**2+(z/.94)**2);
 rho+=(.094*(low-.5)+.029*(med-.5))*(1-.63*mantle)+.008*(speck-.5);
 rho+=wedge+shoulder+lower+apron;
 let ejecta=0;
 for(const [cx,cy,cz,r,d,lip] of CRATERS){
  const dot=x*cx+y*cy+z*cz;
  if(dot<1-2.25*r*r)continue;
  const w=Math.sqrt(Math.max(0,2-2*dot))/(r*(.91+.18*med+.08*low));
  const dish=1-smooth(.26,.96,w), rim=Math.exp(-Math.pow((w-1.0)/.21,2));
  rho-=d*dish;
  rho+=lip*rim*(.62+.61*med);
  ejecta=Math.max(ejecta,(rim*.48+dish*.11)*(.45+.7*low));
 }
 const cut=smooth(.74,.96,1-Math.abs(Math.sin(9*lon+7*lat*lat+2.1*med+3.3*low)))*smooth(.34,.62,low);
 rho-=.009*cut*(1-mantle)*smooth(.13,.24,Math.abs(a));
 out.radius=rho;out.mantle=clamp(mantle);
 out.tone=clamp(.31+.42*low+.17*med+.13*(speck-.5)+.34*ejecta-.088*cut*(1-mantle));
 return out;
}
export const DEFAULT_NEBULA_I=Object.freeze({view:'orbit',sun:26,albedo:false});
export const NEBULA_I_VIEWS=Object.freeze({
 orbit:Object.freeze({name:'全貌',pitch:.21,yaw:-.32,roll:-.20,fov:null,narrow:89}),
 ridge:Object.freeze({name:'脊缘近察',pitch:.13,yaw:-.26,roll:-.28,fov:51,narrow:81}),
 edge:Object.freeze({name:'沿赤道看',pitch:.005,yaw:.61,roll:.04,fov:61,narrow:87}),
 polar:Object.freeze({name:'极向俯看',pitch:.91,yaw:-.39,roll:.13,fov:64,narrow:88}),
});
export function normalizeNebulaISettings(o){
 return {view:Object.hasOwn(NEBULA_I_VIEWS,o?.view)?o.view:DEFAULT_NEBULA_I.view,
  sun:clamp(Number.isFinite(o?.sun)?o.sun:DEFAULT_NEBULA_I.sun,4,54),
  albedo:o?.albedo===true};
}
export function illumination(sun){
 const a=normalizeNebulaISettings({sun}).sun*Math.PI/180;
 return [-.54*Math.cos(a),Math.sin(a),Math.sqrt(1-.54**2)*Math.cos(a)];
}
