import {createContactMap} from './contact.mjs';
import {W,H,lonAt,latAt,groundCell} from './sampler.mjs';
import {Float32BufferAttribute,Mesh,InstancedMesh,IcosahedronGeometry,Ray,Object3D,Color,Quaternion,ShaderMaterial,SphereGeometry,Vector2,Vector3} from 'three';
import {landscape,displayFactor,EXAGGERATION,INTERVAL_KM,HERO_LON,HERO_LAT,axes,trunk} from './topography.mjs';
const owned=new WeakMap();
const vertexShader=`
attribute vec4 relief;attribute float horizon; varying float ridgeH;
uniform vec3 sun;varying vec4 geology;varying vec3 coord,surfN,eye,localSun,radialWorld;
void main(){
  ridgeH=horizon;geology=relief; coord=normalize(position);radialWorld=mat3(modelMatrix)*coord;localSun=vec3(dot(normalize(modelMatrix[0].xyz),sun),dot(normalize(modelMatrix[1].xyz),sun),dot(normalize(modelMatrix[2].xyz),sun));surfN=mat3(modelMatrix)*normal;
  vec4 w=modelMatrix*vec4(position,1.);eye=cameraPosition-w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fragmentShader=`
varying float ridgeH;varying vec4 geology;varying vec3 coord,surfN,eye,localSun,radialWorld;uniform vec3 sun;uniform int survey;uniform vec2 ringSpan;uniform float ringDepth;uniform sampler2D contacts;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
  vec3 p=normalize(coord),N=normalize(surfN),L=normalize(sun),V=normalize(eye);
  float h=geology.x,g=geology.y,yard=geology.z;
  float broad=noise3(p*18.),local=noise3(p*75.+broad*2.);
  float rid=p.x*63.+p.z*41.+p.y*27.+5.*noise3(7.*p)+1.8*broad;
  float grain=sin(rid*5.)*(1.-smoothstep(.15,.76,fwidth(rid)));
  // Discontinuous bedding in exposed faces, not bright contours in natural color.
  float wall=smoothstep(.018,.29,1.-max(0.,dot(N,normalize(radialWorld))));
  float strike=atan(p.z,p.x)-2.68;strike=atan(sin(strike),cos(strike));
  float mapLat=asin(clamp(p.y,-1.,1.))-.41;
  float bedH=h+.36*sin(strike*6.+.8)+.23*sin(mapLat*19.+strike*3.)+.22*(broad-.5);
  float bedWave=sin((bedH*.88+.22*broad)*6.28318);
  float ledge=pow(max(0.,bedWave),7.)*smoothstep(.35,.75,broad*.54+local*.46);
  float bed=.48+.22*local+.20*ledge;
  float crust=noise3(p*229.+vec3(broad*2.1,local*.8,broad*.4))-.5;
  float valley=1.-smoothstep(-3.4,-2.4,h);
  vec3 bottom=mix(vec3(.31,.161,.103),vec3(.63,.347,.183),broad*.7+local*.3);
  vec3 sandstone=mix(vec3(.24,.111,.079),vec3(.72,.36,.171),.5+.28*bed+.13*broad+.08*local);
  vec3 plate=mix(vec3(.46,.244,.14),vec3(.84,.56,.315),.31+.29*broad+.23*yard+.08*grain);
  // A handful of dipping formations crop out through local sand and talus;
  // their exposure varies with slope and erosion instead of uniform stripes.
  vec3 country=mix(vec3(.36,.18,.113),vec3(.58,.345,.204),broad*.28+local*.72);
  vec3 oxide=vec3(.38,.167,.093),buff=vec3(.69,.47,.29),stone=mix(oxide,sandstone,smoothstep(-3.0,-2.45,bedH));
  stone=mix(stone,oxide*.88,smoothstep(-2.23,-1.82,bedH));
  stone=mix(stone,buff,smoothstep(-1.53,-1.05,bedH));
  stone=mix(stone,sandstone*.79,smoothstep(-.81,-.31,bedH));
  stone=mix(stone,buff,smoothstep(.12,.61,bedH));
  float shroud=smoothstep(.48,.75,local*.56+broad*.44);
  stone=mix(country,stone,(.28+.47*wall)*(1.-.48*shroud));
  vec3 rock=mix(plate,stone,g);rock=mix(rock,bottom,valley*.86);
  float n2=noise3(vec3(strike*390.,mapLat*380.,bedH*.66)),n3=noise3(vec3(strike*1120.,mapLat*1010.,bedH*2.3));
  float seam=noise3(vec3(strike*67.+2.*local,mapLat*73.,bedH*17.));
  float joint=pow(max(0.,1.-abs(n2-.49)*6.5),4.);
  float rind=noise3(p*460.+2.1*local),grit=noise3(p*1290.+3.*n2);
  rock*=.78+.24*rind+.19*grit+.15*local-.24*joint*wall+wall*(.3*seam-.1);
  // Small bump relief only; all major landforms and transmission of their
  // cast shadows continue to exist without this term.
  float detail=(.00029*(n2-.5)+.00010*(n3-.5)+.00015*(seam-.5))*wall+.00008*(rind-.5);
  vec3 wx=-dFdx(eye),wy=-dFdy(eye),sx=cross(wy,N),sy=cross(N,wx);
  float det=dot(wx,sx),scale=length(wx)/max(1.e-6,length(dFdx(p)));
  if(abs(det)>1.e-8)N=normalize(abs(det)*N-sign(det)*scale*(dFdx(detail)*sx+dFdy(detail)*sy));
  rock=mix(rock,vec3(.75,.81,.83)*(.76+.19*local+.09*broad),geology.w*.95);
  vec3 ls=normalize(localSun);
  float elevation=dot(p,ls),sunSlope=elevation/max(.04,sqrt(max(0.,1.-elevation*elevation)));
  float skylit=smoothstep(ridgeH-.022,ridgeH+.035,sunSlope);
  float day=max(0.,dot(N,L))*skylit;
  if(p.y*ls.y<0. && abs(ls.y)>.001 && ringSpan.y>0.){
    float impact=length(p.xz-p.y*ls.xz/ls.y);
    float ring=(impact-ringSpan.x)/ringSpan.y;
    float zone=smoothstep(.02,.17,ring)*(1.-smoothstep(.85,1.,ring));
    day*=1.-ringDepth*zone*(.27+.73*smoothstep(.015,.052,abs(ring-.58)));
  }vec3 col=rock*(vec3(.13,.16,.21)+day*vec3(1.05,.96,.82))*(.85+.27*local+.12*crust);
  vec2 chipUV=vec2(strike/2.4+.5,mapLat/.96+.5);col*=1.-.63*texture2D(contacts,chipUV).r;
  if(survey==1){
    float t=smoothstep(-3.9,1.29,h);
    vec3 q=mix(vec3(.021,.072,.17),vec3(.025,.32,.38),smoothstep(0.,.42,t));
    q=mix(q,vec3(.69,.59,.23),smoothstep(.42,.78,t));q=mix(q,vec3(.91,.33,.14),smoothstep(.77,1.,t));
    float band=h/.5,dist=abs(fract(band+.5)-.5),deriv=max(fwidth(band),.006);
    float ink=(1.-smoothstep(.3*deriv,1.05*deriv,dist))*(1.-smoothstep(.40,1.2,deriv));
    col=mix(q,vec3(.89,.94,.84),ink*.79)*(.65+.35*day);
  }
  col+=vec3(.42,.23,.095)*pow(1.-max(0.,dot(N,V)),4.)*(.16+.45*day);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function createNativeEffect({body,id,radius,systemId,route}={}) {
  if(id!=='arr-desert'||systemId!=='arrakis-dune'||route!=='deep-approach:arr-desert'||!body?.isObject3D||!Number.isFinite(radius)||radius<=0)return null;
  const planet=body.userData.planetBody??body;
  if(!planet?.isObject3D)return null;
  // Ringed bodies nest the rotating globe under a tilted equatorial Group.
  let owner=planet;while(owner&&owner!==body)owner=owner.parent;if(owner!==body)return null;
  if(owned.has(planet))return owned.get(planet);
  const geo=new SphereGeometry(radius,W,H),pos=geo.attributes.position,data=new Float32BufferAttribute(new Float32Array(pos.count*4),4);
  const q=planet.getWorldQuaternion(new Quaternion()),sunRef=planet.material?.uniforms?.uLight?.value;
  const sunlight=(sunRef?.isVector3?sunRef.clone():new Vector3(-.87,.02,-.48)).normalize().applyQuaternion(q.invert());
  const horizon=new Float32BufferAttribute(new Float32Array(pos.count),1),march=new Vector3(),cross=new Vector3();
  const u=new Vector3();let low=Infinity,high=-Infinity;
  for(let i=0;i<pos.count;i++){
    const lon=lonAt(i%(W+1)),lat=latAt(Math.floor(i/(W+1)));u.set(...axes(lon,lat));const v=landscape(u.x,u.y,u.z);
    const radial=radius*displayFactor(v[0]);pos.setXYZ(i,u.x*radial,u.y*radial,u.z*radial);data.setXYZW(i,...v);
    low=Math.min(low,v[0]);high=Math.max(high,v[0]);
    // Precompute the local terrain horizon *from this displaced surface* at
    // multiple arc lengths toward the host sun, including spherical curvature.
    let skyline=-.7;
    if(v[1]>.03){cross.copy(sunlight).addScaledVector(u,-sunlight.dot(u)).normalize();
      for(const step of [.007,.014,.026,.040,.066,.10,.15,.21]){
        march.copy(u).multiplyScalar(Math.cos(step)).addScaledVector(cross,Math.sin(step));
        const hr=displayFactor(landscape(march.x,march.y,march.z)[0]);
        skyline=Math.max(skyline,(hr*Math.cos(step)-displayFactor(v[0]))/(hr*Math.sin(step)));
      }
    }horizon.setX(i,skyline);
  }
  geo.setAttribute('horizon',horizon);geo.setAttribute('relief',data);geo.computeVertexNormals();geo.computeBoundingSphere();
  const n=geo.attributes.normal,avg=new Vector3(),v=new Vector3();
  for(let j=0;j<=H;j++){
    const offset=j*(W+1),step=j===H||j===0?1:W;avg.set(0,0,0);
    for(let i=0;i<=W;i+=step)avg.add(v.fromBufferAttribute(n,offset+i));avg.normalize();
    for(let i=0;i<=W;i+=step)n.setXYZ(offset+i,avg.x,avg.y,avg.z);
  }
  const light=planet.material?.uniforms?.uLight;
  const shadows=createContactMap();
  const uniforms={contacts:{value:shadows.texture},sun:light?.value?.isVector3?light:{value:new Vector3(620,8,-420).normalize()},survey:{value:0},ringSpan:planet.material?.uniforms?.uRingSpan??{value:new Vector2()},ringDepth:planet.material?.uniforms?.uRingDepth??{value:0}};
  const mat=new ShaderMaterial({uniforms,vertexShader,fragmentShader});mat.name='arr-desert:hypsometry';
  const skin=new Mesh(geo,mat);skin.name='arr-desert:terraced-canyon';planet.add(skin);
  // Angular fallen slabs cluster in fan-shaped talus deposits. One draw for
  // the whole batch, biased down slope from distinct wall failures.
  const rockGeo=new IcosahedronGeometry(1,0), rockMat=new ShaderMaterial({uniforms:{sun:uniforms.sun},vertexShader:`
    varying vec3 wn;varying vec3 tint;void main(){wn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);tint=instanceColor;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`
    uniform vec3 sun;varying vec3 wn;varying vec3 tint;void main(){float k=max(0.,dot(normalize(wn),normalize(sun)));
    gl_FragColor=vec4(tint*(vec3(.14,.15,.17)+vec3(.78,.72,.65)*k),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});
  // Anchor each angular slab to the same rendered triangle the camera sees.
  // Sampling a continuous function on a cliff instead can visibly float blocks.
  const ray=new Ray(),pa=new Vector3(),pb=new Vector3(),pc=new Vector3(),hit=new Vector3(),idx=geo.index;
  const realGround=dir=>{
    const [ix,iy]=groundCell(dir);
    ray.direction.copy(dir);
    for(let y=Math.max(1,iy-1);y<=Math.min(H-2,iy+1);y++)for(let x=ix-1;x<=ix+1;x++){
      const t=3*W+((y-1)*W+(x+W)%W)*6;
      for(let i=t;i<=t+3;i+=3){pa.fromBufferAttribute(pos,idx.getX(i));pb.fromBufferAttribute(pos,idx.getX(i+1));pc.fromBufferAttribute(pos,idx.getX(i+2));
      if(ray.intersectTriangle(pa,pb,pc,false,hit))return hit.length();}
    }return radius*displayFactor(landscape(dir.x,dir.y,dir.z)[0]);
  };
  const nRocks=162,blocks=new InstancedMesh(rockGeo,rockMat,nRocks),dummy=new Object3D(),tint=new Color(),radial=new Vector3(),base=new Vector3(0,1,0);
  let seed=0x8749bd1;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const scars=[[-.53,1],[-.20,-1],[.15,1],[.45,-1],[.66,1]];
  for(let i=0;i<nRocks;i++){
    const [cx,sg]=scars[i%scars.length],spread=rnd(),x=cx+(rnd()-.5)*(.034+.15*spread),y=trunk(x)+sg*(.09-.052*spread+(rnd()-.5)*.036);
    radial.set(...axes(HERO_LON+x,HERO_LAT+y));const actual=realGround(radial);
    const scale=radius*(.0011+.0041*Math.pow(rnd(),2.3))*(1-.30*spread);
    dummy.position.copy(radial).multiplyScalar(actual-scale*.08);
    dummy.quaternion.setFromUnitVectors(base,radial);dummy.rotateY(1.7+sg*.6+rnd()*2.9);dummy.rotateX((rnd()-.5)*.62);
    dummy.scale.set(scale*(.8+rnd()*1.5),scale*(.35+rnd()*.60),scale*(.68+rnd()*.90));dummy.updateMatrix();blocks.setMatrixAt(i,dummy.matrix);
    const patina=.76+.17*rnd();tint.setRGB(.37*patina,.21*patina,.127*patina);blocks.setColorAt(i,tint);
    const ln=HERO_LON+x,lt=HERO_LAT+y,east=new Vector3(-Math.sin(ln),0,Math.cos(ln)),north=east.clone().cross(radial).normalize();
    const slant=scale/radius/Math.max(.33,sunlight.dot(radial));
    shadows.deposit(x,y,scale/radius,-sunlight.dot(east)*slant/Math.cos(lt),-sunlight.dot(north)*slant);
  }
  shadows.finish();blocks.name='arr-desert:wall-failure-taluses';skin.add(blocks);
  let draws=0,drawnMode=null,disposed=false;
  skin.onAfterRender=(_r,_s,_c,_g,m)=>{if(!disposed&&m===mat){drawnMode=uniforms.survey.value;draws++;}};
  const setMode=i=>{if(disposed||(i!==0&&i!==1))return false;uniforms.survey.value=i;blocks.visible=i===0;return true;};
  const ring=body.children.find(o=>o.isMesh&&o.geometry?.type==='RingGeometry'&&o.material?.uniforms?.uRingTint?.value?.isColor);
  const ringColor=ring?.material.uniforms.uRingTint.value,savedRing=ringColor?.clone();if(savedRing)ringColor.multiplyScalar(.34);
  const api={setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-uniforms.survey.value),update(){},getReadout(){
    const mode=uniforms.survey.value;let visible=!disposed&&skin.parent===planet;
    for(let n=skin;n&&visible;n=n.parent)visible=n.visible;
    return {id,mode,label:mode===0?'阿拉基斯大峡谷 · 阶壁与风蚀台地':'峡谷测高 · 每线 500 m · 模型高差 '+(high-low).toFixed(2)+' km',
      channel:'main-renderer',talusBlocks:nRocks,visible,draws,drawnMode,vertexCount:pos.count,lowKm:+low.toFixed(4),highKm:+high.toFixed(4),contourStepKm:mode?INTERVAL_KM:0,verticalExaggeration:EXAGGERATION};
  },dispose(){if(disposed)return;disposed=true;owned.delete(planet);if(savedRing)ringColor.copy(savedRing);skin.removeFromParent();geo.dispose();mat.dispose();rockGeo.dispose();rockMat.dispose();blocks.dispose();shadows.dispose();}};
  owned.set(planet,api);return api;
}
