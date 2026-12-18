import * as T from 'three';
import {id,systemId,route,bands,bake,transmission,sampleCloud} from './cloud.mjs';
const owners=new WeakSet();
export const replacesAutomaticSky=s=>!!(s?.wonderDive?.active && !s.skyPass && s.warpState==='idle' && s.currentSystemId===systemId && s.wonderDive.systemId===systemId && s.wonderDive.bodyId===id && s.wonderMeshes?.some(w=>w.spec?.id===id&&owners.has(w.mesh)));
const vert=`varying vec3 localN; varying vec2 st; varying vec3 wn,world;
void main(){localN=normalize(position);st=uv;vec4 wp=modelMatrix*vec4(position,1.);world=wp.xyz;wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`;
const frag=`varying vec3 localN; varying vec2 st;varying vec3 wn,world;uniform sampler2D field,grain;uniform float coef,band,upper;uniform vec3 sun;
void main(){
 vec3 n=normalize(wn),l=normalize(sun),v=normalize(cameraPosition-world);
 float inc=dot(n,l),mu=max(.22,dot(n,v));
 vec3 m=texture2D(field,st).rgb;
 // Small-scale tracer detail follows the SAME spherical vortex as the low deck.
 // Band switching never changes the tracer coordinates. Lower texture frequencies
 // give puffed boundaries; narrow, uneven filaments are strongest on sheared walls.
 vec3 d=normalize(localN);
 float A=dot(d,vec3(-.757678,0.,.652630)),B=dot(d,vec3(-.12730,.98078,-.14780)),front=dot(d,vec3(.640217,.195066,.743252));
 float r=length(vec2(A*1.02,B*1.54)),rot=1.82*exp(-5.2*r*r)*(1.-smoothstep(.60,.95,r))*smoothstep(.10,.34,front);
 float sn=sin(rot),cs=cos(rot),a=A*cs-B*1.54*sn,b=B*cs+A*sn/1.54;
 vec2 flow=vec2(a+.13*sin(8.*b),b+.07*sin(5.*a));
 vec2 warp=texture2D(grain,flow*vec2(.94,1.8)).rg-.5;
 // Displaced upper shell is masked before the lower-deck shading path.
 // Long gaps are genuinely transparent down to the illuminated deck.
 vec2 stepUV=vec2(1./768.,1./384.);
 vec3 te=normalize(cross(vec3(0.,1.,0.),n)+vec3(1e-6,0.,0.)),tn=normalize(cross(n,te));
 if(upper>.5){
   float cloud=m.b;
   float tu=texture2D(field,st+vec2(stepUV.x,0.)).b-texture2D(field,st-vec2(stepUV.x,0.)).b;
   float tv=texture2D(field,st+vec2(0.,stepUV.y)).b-texture2D(field,st-vec2(0.,stepUV.y)).b;
   float scallop=texture2D(grain,flow*vec2(2.7,3.8)+.27*warp).r-.5;
   float fleck=texture2D(grain,flow*vec2(6.2,8.7)+.4*scallop).g-.5;
   float cover=smoothstep(.055,.82,cloud*(1.+.70*scallop+.35*fleck));
   if(cover<.012)discard;
   vec3 slope=normalize(n+3.8*tu*te-3.25*tv*tn);
   float lit=max(0.,dot(slope,l)), day=smoothstep(-.13,.30,inc);
   float sh=.055+.14*day+.82*lit;
   vec3 streak=mix(vec3(.50,.38,.20),vec3(.85,.80,.64),clamp(.38+.45*cloud+.55*scallop+.30*fleck,0.,1.));
   float ot=exp(-coef*(.16+.44*cloud)/mu);
   vec3 col=mix(streak,vec3(.48,.65,.74),band)*sh*(.29+.71*ot);
   gl_FragColor=vec4(col,cover*(.45+.48*day));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   return;
 }
 vec2 mesos=flow*vec2(3.65,12.3)+.185*warp;
 float puffs=texture2D(grain,mesos).r-.5,threads=texture2D(grain,mesos*vec2(2.1,3.3)+.05*warp+.056*puffs).g-.5;
 float crestlet=texture2D(grain,mesos*vec2(1.01,.74)+.17*warp).b-.5;
 float tex=(.27*puffs+.14*threads+.09*crestlet)*(.57+.66*m.g);
 m.g=clamp(.018+.97*m.g+tex,0.,1.);m.r=clamp(m.r-.52*tex,0.,1.);
 m.b=clamp(m.b+(.20*threads+.24*crestlet)*smoothstep(.05,.46,m.b),0.,1.);

 float du=texture2D(field,st+vec2(stepUV.x,0.)).g-texture2D(field,st-vec2(stepUV.x,0.)).g;
 float dv=texture2D(field,st+vec2(0.,stepUV.y)).g-texture2D(field,st-vec2(0.,stepUV.y)).g;
 vec3 tanE=te,tanN=tn;
 vec3 crest=normalize(n+.94*du*tanE-1.2*dv*tanN);
 float direct=max(0.,dot(crest,l)),day=smoothstep(-.12,.38,inc), twilight=smoothstep(-.15,.15,inc);
 float deck=.11+1.68*m.r*m.r+.37*(1.-m.g);
 float tr=exp(-coef*deck/mu);
 // Shadows fall down-light from the raised veil onto the underlying deck.
 vec2 offset=vec2(dot(l,tanE)*.013,dot(l,tanN)*.026)/max(.34,inc);
 float shade=1.-.58*smoothstep(.07,.80,texture2D(field,st+offset).b)*day;
 vec3 deep=vec3(.048,.084,.081),warm=vec3(.55,.352,.121),light=vec3(.83,.715,.434);
 vec3 albedo=mix(deep,warm,smoothstep(.09,.66,m.g));albedo=mix(albedo,light,smoothstep(.45,.92,m.g));
 vec3 amber=albedo*(.024+.16*twilight+.86*direct)*shade*(.58+.42*tr);
 float scatter=(.16+.76*m.g)*(.045+.95*direct)*shade;
 float signal=tr*scatter+.055*(1.-tr)*day;
 // Simulated UV intensity is luminance first; hue is a continuous display convention.
 vec3 uv=vec3(.005,.008,.015)+signal*mix(vec3(.58,.63,.80),vec3(.77,.91,.95),smoothstep(.02,.38,signal));
 vec3 col=mix(amber,uv,band);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
let cached,grainData;
function makeGrain(){
 if(grainData)return grainData;
 const s=256,buf=new Uint8Array(s*s*4);
 const lattice=(x,y,k)=>{let a=Math.imul(x+71,0x1f1f1f1f)^Math.imul(y-29,0x2a18b127)^k;a=Math.imul(a^(a>>>15),0x85ebca6b);return ((a^(a>>>13))>>>0)/4294967296;};
 function val(x,y,n,k){x*=n;y*=n;const X=Math.floor(x),Y=Math.floor(y);let fx=x-X,fy=y-Y;fx*=fx*(3-2*fx);fy*=fy*(3-2*fy);
  const L=(i,j)=>lattice((i%n+n)%n,(j%n+n)%n,k);return ((1-fx)*L(X,Y)+fx*L(X+1,Y))*(1-fy)+((1-fx)*L(X,Y+1)+fx*L(X+1,Y+1))*fy;}
 for(let j=0;j<s;j++)for(let i=0;i<s;i++){const x=(i+.5)/s,y=(j+.5)/s,h=val(x,y,8,601),m=val(x+.065*h,y+.08*h,21,731),n=val(x,y,57,333),z=(j*s+i)*4;
  buf[z]=255*(.51*h+.32*m+.17*n);buf[z+1]=255*(.33*h+.46*m+.21*n);buf[z+2]=255*Math.exp(-Math.pow((.54*h+.46*m-.49)/.14,2));buf[z+3]=255;}
 return grainData=buf;
}
export function createNativeEffect({body,id:given,systemId:sys,route:path,radius}={}){
 const globe=body?.userData?.planetBody;
 if(given!==id||sys!==systemId||path!==route||!(radius>0)||!Number.isFinite(radius)||!body?.isObject3D||!globe?.isMesh||globe.parent!==body||owners.has(body))return null;
 const sun=body.userData.sunDir??globe.material?.uniforms?.uLight?.value;if(!sun?.isVector3||!sun.lengthSq())return null;
 const field=new T.DataTexture(cached??=bake(),768,384,T.RGBAFormat);field.wrapS=T.RepeatWrapping;field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;field.generateMipmaps=true;field.needsUpdate=true;
 const grain=new T.DataTexture(makeGrain(),256,256,T.RGBAFormat);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
 const uniforms={grain:{value:grain},field:{value:field},sun:{value:sun},band:{value:0},coef:{value:bands[0].coefficient}};
 const layers=[0,1].map(i=>{
  const mat=new T.ShaderMaterial({name:i?'arr-toxic:broken-cirrus':'arr-toxic:absorber-layer',uniforms:{...uniforms,upper:{value:i}},vertexShader:vert,fragmentShader:frag,transparent:!!i,depthWrite:!i});
  const geo=new T.SphereGeometry(radius*(i?1.041:1.024),i?128:96,i?80:56);
  if(i){
    const pos=geo.attributes.position,v=new T.Vector3();
    for(let k=0;k<pos.count;k++){v.fromBufferAttribute(pos,k).normalize();
      const top=sampleCloud(v.x,v.y,v.z)[2];v.multiplyScalar(radius*(1.041+.041*top));pos.setXYZ(k,v.x,v.y,v.z);}
    pos.needsUpdate=true;geo.computeBoundingSphere();
  }
  const mesh=new T.Mesh(geo,mat);mesh.name=i?'高层流丝':'云顶剪切边界';body.add(mesh);return mesh;
 });
 const hidden=body.children.filter(o=>o.name==='PlanetaryDynamicCloudShell').map(o=>[o,o.visible]);for(const [o] of hidden)o.visible=false;
 owners.add(body);let disposed=false,draws=0,drawn=null;
 layers[0].onAfterRender=()=>{if(!disposed){drawn=uniforms.band.value;draws++}};
 function getReadout(){if(disposed)return null;const mode=uniforms.band.value,b=bands[mode];return {id,mode,channel:'main-renderer',wavelengthNm:b.nm,coefficient:uniforms.coef.value,unitTransmission:transmission(1,mode),draws,drawnMode:drawn,label:'模拟 · '+b.label+' ｜ 单位柱透射 '+(100*transmission(1,mode)).toFixed(1)+'%'+(mode?' · 暗处低信号':'')};}
 function setMode(m){if(disposed||!Number.isInteger(m)||!bands[m])return null;uniforms.band.value=m;uniforms.coef.value=bands[m].coefficient;return getReadout();}
 function dispose(){if(disposed)return;disposed=true;owners.delete(body);for(const [o,b] of hidden)o.visible=b;for(const mesh of layers){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()}field.dispose();grain.dispose();}
 return {getReadout,setMode,toggle:()=>setMode(1-uniforms.band.value),resetDefault:()=>setMode(0),update(){},dispose};
}
