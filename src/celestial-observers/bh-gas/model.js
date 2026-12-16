export const ID='bh-gas', SYSTEM='gargantua-bh', ROUTE='deep-approach:bh-gas';
export const TAG='虚构 · 改变光源仰角，看环影越过赤道';
export const META=Object.freeze({id:'body:bh-gas',bodyId:ID,name:'深渊带环气态巨星',subtitle:'环影过境 · 同机位看两半球交替入影',dur:29,fovRange:[39,66],isBodyShowcase:true});
export const exact=(s,w)=>s===SYSTEM && w?.id===ID && w.planetType==='gas' && w.ring===true &&
 !w.parentId && !w.procedural && !w.isStarAnchor && !w.isDysonAnchor && !w.isStation && (w.route==null||w.route===ROUTE);
export const BOUNDARY='这颗行星、环纹和光源都是虚构模型。角度是对照设定，不代表黑洞照明、潮汐或实测季节；色彩不判定成分。';
export const SOURCES=Object.freeze([
 ['Cassini · 环影迁移（PIA20486）','https://science.nasa.gov/resource/shadow-below/'],
 ['近分点的细影（PIA12623）','https://www.jpl.nasa.gov/images/pia12623-crescent-at-equinox/'],
 ['渐宽的南侧环影（PIA14576）','https://science.nasa.gov/resource/widening-southern-shadows/'],
]);
export const INNER=1.32,OUTER=2.42,POLAR=.91,MARK=1.78;
export const MODES=Object.freeze({
 north:[22,'北照 +22°',true],equinox:[2,'近分点 +2°',true],south:[-22,'南照 −22°',true],
 clear:[22,'北照去影',false]
});
export const VIEWS=Object.freeze({
 wide:[.16,'全环'],meridian:[.35,'正午经线'],rake:[.5,'云顶侧光'],
 rim:[.65,'环缘'],umbra:[.81,'行星投影'],below:[.93,'南望'],
});
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
export const sine=mode=>Math.sin(MODES[mode][0]*Math.PI/180);
// Track a fixed annular radius along the noon meridian. Follow a ray FROM
// that annulus along -L to the first intersection with an oblate spheroid.
// x,y,z are in equatorial radii, z is north; latitude is planetocentric.
export function shadow(s,r=MARK){
 if(!Number.isFinite(s)||Math.abs(s)>1||!(r>1))return null;
 const c=Math.sqrt(1-s*s),a=c*c+(s/POLAR)**2,b=r*c,d=b*b-a*(r*r-1);
 if(d<0)return null;
 const t=(b-Math.sqrt(d))/a,x=r-t*c,z=-t*s;
 return {point:[x,0,z],latitudeDeg:Math.atan2(z,x)*180/Math.PI};
}
export function reading(mode){
 const [deg,name,cast]=MODES[mode];
 if(!cast)return '对照 · 北照 +22°，只去掉落在云顶的环影，保留环面、云纹和行星投影。';
 const lat=shadow(sine(mode)).latitudeDeg;
 return name+' · 1.78 倍赤道半径处的环带投影落在正午经线'+(lat<0?'南纬':'北纬')+Math.abs(lat).toFixed(1)+'°。'+(deg===2?'光贴近环面，影带收窄。':'对照云顶亮缝和暗带。');
}
// Same radial lookup feeds the ring itself AND its projected shadow.
export function depth(r){
 const gate=(a,b,w=.006)=>smooth(a-w,a+w,r)*(1-smooth(b-w,b+w,r));
 const faint=gate(1.34,1.574,.023)*(.09+.052*Math.cos(r*117)+.029*Math.cos(r*343));
 const dense=gate(1.59,1.87)*(1.51+.28*Math.cos(r*77)+.24*Math.sin(r*162)+.18*Math.cos(r*305));
 const skirt=gate(1.915,2.271,.012)*(.49+.19*Math.cos(r*45)+.083*Math.sin(r*192)+.057*Math.cos(r*335));
 const threads=gate(2.278,2.396,.017)*(.043+.028*Math.cos(r*116))+.088*gate(2.312,2.329,.004);
 const fine=1+.085*Math.cos(r*609)+.07*Math.sin(r*894)+.04*Math.cos(r*1537);
 return Math.max(0,(faint+dense+skirt+threads)*fine*(1-.988*gate(1.671,1.702,.004))*(1-.998*gate(2.094,2.127)));
}
// x follows the projected, authored reference axis. The locked lens rides
// orbital translation but deliberately never follows simulated seasonal tilt.
export function frame(T,spec){
 const north=new T.Vector3(0,0,1).applyEuler(new T.Euler(...spec.ringTilt));
 const noon=new T.Vector3(0,12,-260).sub(new T.Vector3(...spec.pos));
 noon.addScaledVector(north,-noon.dot(north)).normalize();
 const east=new T.Vector3().crossVectors(north,noon).normalize();
 return {noon,north,east};
}
const path=[
 // t, range/R, azimuth, elevation, fov, aim north/R, roll
 [0,8.2,-1.05,.38,43,.04,-.31],
 [.16,4.92,-.64,.49,46,-.47,-.39],
 [.35,2.72,.065,-.011,46,0,0],
 [.5,2.18,.81,-.36,47,-.25,.28],
 [.65,3.29,1.3,-.12,45,0,.49],
 [.81,5.06,1.65,.69,48,-.56,.26],
 [.93,4.98,.58,-.57,46,.49,-.39],
 [1,6.8,-.23,-.26,49,0,.06],
];
export function pose(T,center,spec,x,aspect=1.5){
 const u=sat(Number(x)||0),i=Math.max(1,path.findIndex(a=>a[0]>=u)),a=path[i-1],b=path[i];
 const f=smooth(a[0],b[0],u);
 let [range,az,el,fov,shift,roll]=a.slice(1).map((v,k)=>v+f*(b[k+1]-v));
 const wide=smooth(3.50,4.92,range),narrow=sat((1.39-aspect)/.91);
 range+=narrow*(1.2+smooth(2,5,range)*1.46);fov+=narrow*15;
 // Bound projected outer-ring extent on portrait and square views, with
 // compensation above for the near rim's perspective displacement.
 const margin=OUTER/Math.sin(Math.atan(.88*Math.max(.25,aspect)*Math.tan(fov*Math.PI/360)));
 range+=wide*Math.max(0,margin-range);
 const {noon,north,east}=frame(T,spec);
 const view=noon.multiplyScalar(Math.cos(az)*Math.cos(el)).addScaledVector(east,Math.sin(az)*Math.cos(el)).addScaledVector(north,Math.sin(el));
 const camWorld=center.clone().addScaledVector(view,range*spec.radius);
 const lookWorld=center.clone().addScaledVector(north,shift*spec.radius);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const camUpWorld=north.clone().addScaledVector(fwdWorld,-north.dot(fwdWorld)).normalize().applyAxisAngle(fwdWorld,roll);
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5.2).addScaledVector(camUpWorld,-3.6);
 return {camWorld,lookWorld,camUpWorld,fwdWorld,shipWorld,fov,bank:.46*roll,thrustBoost:.27,umbraRing:true};
}
