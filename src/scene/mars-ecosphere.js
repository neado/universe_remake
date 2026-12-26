import * as T from 'three';
import { surfaceCoverage, surfaceFeatureOpacity } from './planet-approach.js';
import { MARS_POND, wetlandMasks, growMarsWetland } from './mars-eco-landscape.js';
import { createMarsEcoFarm } from './mars-eco-farm.js';

// Values are for the Mars game map, not a real life-support design.
export const MARS_ECOSPHERE_RADIUS=54;
export const MARS_ECOSPHERE_RISE=29;
const {clamp,smoothstep,lerp}=T.MathUtils;
const TAU=Math.PI*2;
const curve=(z,a,b)=>clamp((z-a)/(b-a),0,1);
const south=z=>lerp(5.0,-5.4,smoothstep(z,4.8,50));
const pathX=z=>z>4.8?south(z):5.0-7.1*smoothstep(-z,-4.8,43);
const workX=z=>15.1+7.2*Math.sin(curve(z,-37,48)*Math.PI);
const streamX=z=>-16.0-13.1*Math.sin(curve(z,-39,37)*Math.PI)+2.4*Math.sin(z*.115);
const streamHalf=z=>.63+.33*Math.sin(curve(z,-39,37)*Math.PI)+.33*smoothstep(Math.abs(z),28,40);
const blend=(d,r,f=.25)=>1-smoothstep(d,r-f,r+f);
const disk=(x,z,c,r)=>blend(Math.hypot(x-c.x,z-c.z),r,.65);
const local=(p,c)=>({x:p.x-c.x,z:p.z-c.z});
export function marsEcoLayout({relay,pad,warden,ray,station,wing,height}) {
  const gate={x:station.x+Math.cos(-.39)*-1.82+Math.sin(-.39)*5.25,
    z:station.z-Math.sin(-.39)*-1.82+Math.cos(-.39)*5.25};
  return {relay,pad:local(pad,relay),warden:local(warden,relay),ray:local(ray,relay),
    station:local(station,relay),wing:local(wing,relay),gate:local(gate,relay),
    sample:height?(x,z)=>height(relay.x+x,relay.z+z):null};
}
// Match atlas color, planted meshes and water in map space, and leave
// original collision and physics to the terrain instead of rebuilding it.
export function marsEcoCover(x,z,map) {
  const r=Math.hypot(x,z);
  const inside=1-smoothstep(r,53.40,53.98);
  if(inside<=0)return [0,0,0,0];
  const pad=disk(x,z,map.pad,5.3);
  const station=disk(x,z,map.station,5.8);
  const wing=disk(x,z,map.wing,3.5);
  const gate=disk(x,z,map.gate,1.53);
  const central=blend(r,4.2,.35);
  const walk=blend(Math.abs(x-pathX(z)),1.03,.19);
  const gateLink=blend(Math.abs(x-lerp(map.pad.x,map.gate.x,curve(z,map.pad.z,map.gate.z))),.80,.14)*
    smoothstep(z,map.gate.z-1.5,map.gate.z)* (1-smoothstep(z,map.pad.z,map.pad.z+1.4));
  const vehicle=blend(Math.abs(x-workX(z)),1.75,.27)*smoothstep(z,-38,-36)*(1-smoothstep(z,45,47));
  const wingLink=blend(Math.abs(z-map.wing.z),1.29,.16)*smoothstep(x,map.wing.x-1.8,map.wing.x+.2)*(1-smoothstep(x,workX(z),workX(z)+.9));
  const padLink=blend(Math.abs(z-map.pad.z),1.51,.18)*smoothstep(x,map.pad.x-1,map.pad.x+1)*(1-smoothstep(x,workX(z),workX(z)+.8));
  const rover=disk(x,z,map.warden,1.4), drone=disk(x,z,map.ray,1.45);
  const waterW=Math.abs(x-streamX(z));
  const waterAlong=smoothstep(z,-39,-38)*(1-smoothstep(z,35.9,37));
  const wetland=map.sample?wetlandMasks(x,z,map.sample,streamX(-8.35)):null;
  const water=Math.max(blend(waterW,streamHalf(z),.17)*waterAlong,wetland?.water??0);
  const bank=Math.max(blend(waterW,streamHalf(z)+.37,.23)*waterAlong,wetland?.bank??0);
  const foot=Math.max(walk,gateLink,gate,central,rover,drone);
  const service=Math.max(pad,station*.88,wing,wingLink,padLink,vehicle,bank*.94);
  const planting=inside*(1-Math.max(foot,service,water));
  return [clamp(planting,0,1),foot*inside,service*inside,water*inside];
}
const roofHeight=(radius)=>Math.sqrt(Math.max(0,1-(radius/MARS_ECOSPHERE_RADIUS)**2))*MARS_ECOSPHERE_RISE;
export function sampleMarsEcoZone({x,z,altitude=0},center,power) {
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(altitude))return 'outside';
  const radius=Math.hypot(x-center.x,z-center.z);
  if(radius>=MARS_ECOSPHERE_RADIUS||altitude<-.01||altitude>=roofHeight(radius))return 'outside';
  return power>=.99?'protected':'offline';
}
const materialPlan=(layout)=>{
  const n=256,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const d=marsEcoCover((x+.5)/n*108-54,(y+.5)/n*108-54,layout);
    const i=(y*n+x)*4;
    for(let j=0;j<4;j++)data[i+j]=Math.round(d[j]*255);
  }
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
};
// Compose with original regolith and landing-patch programs. One art map;
// no duplicate terrain, no changed normals/physics beyond original terrain.
function applyTerrain(material,layout,tex,water) {
  const previous=material.onBeforeCompile, previousKey=material.customProgramCacheKey.bind(material);
  const key=previousKey();
  material.customProgramCacheKey=()=>key+':mars-dome-coverage-v2';
  const center={value:new T.Vector2(layout.relay.x,layout.relay.z)};
  material.onBeforeCompile=function(shader,renderer) {
    previous.call(this,shader,renderer);
    shader.uniforms.uMarsEcoPlan={value:tex};shader.uniforms.uMarsEcoCenter=center;
    shader.uniforms.uMarsWaterTime=water.time;shader.uniforms.uMarsWaterPower=water.power;
    shader.fragmentShader='uniform sampler2D uMarsEcoPlan; uniform vec2 uMarsEcoCenter; uniform float uMarsWaterTime,uMarsWaterPower;\n'+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        vec2 ecoXZ=vExpPos.xz-uMarsEcoCenter;
        float estateEdge=length(ecoXZ);
        if(estateEdge<54.0){
          vec4 m=texture2D(uMarsEcoPlan,ecoXZ/108.0+0.5);
          float varGrain=0.78+0.27*tNoise(ecoXZ*.17+vec2(4.1,-2.3))+0.075*tNoise(ecoXZ*.43);
          // The protective field is circular, the planting beds need not be.
          float edgeNoise=tNoise(ecoXZ*.09+vec2(2.6,7.3));
          float irrigated=1.-smoothstep(28.+12.*edgeNoise,53.8,estateEdge);
          float density=mix(.28,.91,uMarsWaterPower)*irrigated;
          vec3 low=mix(vec3(.13,.177,.061),vec3(.23,.244,.091),edgeNoise)*varGrain;
          diffuseColor.rgb=mix(diffuseColor.rgb,low,m.r*density);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.369,.296)*(.88+.18*varGrain),m.g*.96);
          vec3 machineMat=vec3(.204,.222,.196)*(.92+.15*varGrain);
          float wheelAxis=15.1+7.2*sin(clamp((ecoXZ.y+37.0)/85.0,0.,1.)*3.14159265);
          float wheelStripe=1.0-smoothstep(.056,.17,abs(abs(ecoXZ.x-wheelAxis)-1.24));
          machineMat=mix(machineMat,vec3(.474,.458,.387),wheelStripe*.69);
          diffuseColor.rgb=mix(diffuseColor.rgb,machineMat,m.b*.95);
          // All water uses the original terrain at every LOD. No separate
          // surface geometry, reflection pass or extra draw submissions.
          if(m.a>.004){
            float waterA=sin(ecoXZ.y*.81+sin(ecoXZ.x*1.5)*.61-uMarsWaterTime*.83);
            float waterB=sin(ecoXZ.y*2.46+ecoXZ.x*.78-uMarsWaterTime*1.43);
            float waterTone=.58+.23*waterA+.12*waterB;
            vec2 poolXZ=ecoXZ-vec2(${MARS_POND.x},${MARS_POND.z});
            poolXZ.x-=${MARS_POND.lean}*poolXZ.y;
            float pool=1.0-smoothstep(.74,1.05,length(poolXZ/vec2(${MARS_POND.rx},${MARS_POND.rz})));
            float shallow=pool*(1.0-smoothstep(.24,.96,m.a));
            float mildReflection=smoothstep(.58,.94,waterTone)*pool;
            vec3 waterWet=mix(vec3(.045,.175,.173),vec3(.148,.320,.291),waterTone);
            waterWet=mix(waterWet,vec3(.220,.375,.331),mildReflection*.27);
            waterWet=mix(waterWet,vec3(.177,.308,.265),shallow*.19);
            vec3 waterMat=mix(vec3(.085,.123,.095),waterWet,.72+.28*uMarsWaterPower);
            diffuseColor.rgb=mix(diffuseColor.rgb,waterMat,m.a*.98);
          }
        }
        #include <roughnessmap_fragment>`);
  };
  const drop=()=>{tex.dispose();material.removeEventListener('dispose',drop);};
  material.addEventListener('dispose',drop);
}

const hash=n=>{let h=Math.imul(n+123456,0x85ebca6b)>>>0;
 h=Math.imul(h^(h>>>13),0xc2b2ae35)>>>0;return ((h^(h>>>16))>>>0)/4294967296;};
function plantMeshes(root,layout,h) {
  const g=new T.BufferGeometry();
  const p=[];
  for(let k=0;k<3;k++){
    const a=k*TAU/3,b=Math.cos(a),s=Math.sin(a);
    p.push(-.22*b,0,-.22*s,.22*b,0,.22*s,s*.42,.79+k*.08,-b*.42);
    p.push(-.22*b,0,-.22*s,s*.42,.79+k*.08,-b*.42,-.32*s,.54+k*.08,b*.32);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();
  const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.94,side:T.DoubleSide,
    forceSinglePass:true,transparent:true});
  const dark=new T.Color('#465934'), spring=new T.Color('#879b50'),bank=new T.Color('#779744');
  const color=new T.Color();const o=new T.Object3D();
  let n=0,batches=0;
  const c=layout.relay;
  for(let sz=0;sz<4;sz++)for(let sx=0;sx<4;sx++){
    const active=[];
    for(let j=0;j<17;j++)for(let i=0;i<17;i++){
      const key=(sz*4+sx)*293+j*17+i;
      const x=-54+sx*27+(i+.17+.66*hash(key*7))/17*27;
      const z=-54+sz*27+(j+.18+.63*hash(key*7+3))/17*27;
      const covers=marsEcoCover(x,z,layout);
      if(covers[0]<.90 || Math.hypot(x,z)>53.03)continue;
      // Entire blade extent also has to be green, not just stem center.
      if([[0,.43],[0,-.43],[.43,0],[-.43,0],[.31,.31],[-.31,-.31],[.31,-.31],[-.31,.31]]
        .some(([dx,dz])=>marsEcoCover(x+dx,z+dz,layout)[0]<.82))continue;
      active.push({x,z,r:hash(key*7+4),angle:hash(key*7+5)*TAU});
    }
    if(!active.length)continue;
    const leaves=new T.InstancedMesh(g,material,active.length);
    leaves.name='Ecosphere / sector ground cover';
    active.forEach(({x,z,r,angle},i)=>{
      o.position.set(c.x+x,h(c.x+x,c.z+z)+.018,c.z+z);
      o.rotation.set(0,angle,0);
      o.scale.set(.38+.34*r,.078+.227*r,.38+.35*r);
      o.updateMatrix();leaves.setMatrixAt(i,o.matrix);
      const verge=1-smoothstep(Math.abs(x-streamX(z))-streamHalf(z),.42,4.8);
      color.copy(dark).lerp(spring,r*.83).lerp(bank,.34*verge);leaves.setColorAt(i,color);
    });
    leaves.instanceMatrix.needsUpdate=true;leaves.instanceColor.needsUpdate=true;
    leaves.computeBoundingSphere();
    n+=active.length;batches++;root.add(leaves);
  }
  return {instances:n,batches,triangles:n*6,material};
}
function makeDome(layout,h) {
  const p=[],polar=[],ix=[],N=90,M=15,c=layout.relay;
  for(let i=0;i<=M;i++)for(let j=0;j<=N;j++){
    const lat=i/M*Math.PI/2, theta=j/N*TAU;
    const radius=MARS_ECOSPHERE_RADIUS*Math.sin(lat),y=MARS_ECOSPHERE_RISE*Math.cos(lat);
    const px=c.x+radius*Math.cos(theta),pz=c.z+radius*Math.sin(theta);
    p.push(px,h(px,pz)+y,pz);polar.push(radius/MARS_ECOSPHERE_RADIUS,j/N);
    if(i<M&&j<N){const a=i*(N+1)+j,b=a+N+1;ix.push(a,b,a+1,a+1,b,b+1);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(polar,2));
  geo.setIndex(ix);geo.computeVertexNormals();
  const shell=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{uPower:{value:0}},transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec3 vFieldPos,vFieldNormal; varying vec2 vFieldUV;
      void main(){vec4 world=modelMatrix*vec4(position,1.);
        vFieldPos=world.xyz;vFieldNormal=mat3(modelMatrix)*normal;vFieldUV=uv;
        gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`uniform float uPower; varying vec3 vFieldPos,vFieldNormal; varying vec2 vFieldUV;
      void main(){
        float facing=abs(dot(normalize(vFieldNormal),normalize(cameraPosition-vFieldPos)));
        float grazing=pow(clamp(1.-facing,0.,1.),3.4);
        float skirt=smoothstep(.983,.994,vFieldUV.x)*(1.-.40*smoothstep(.998,1.,vFieldUV.x));
        float datum=pow(0.5+0.5*cos(vFieldUV.y*50.265),26.);
        float a=(.009+.071*grazing+.081*skirt+.024*datum*skirt)*uPower;
        if(a<.004)discard;
        gl_FragColor=vec4(vec3(.40,.69,.59),a);
        #include <colorspace_fragment>
      }`,
  }));
  shell.name='Ecosphere / terrain-following forming shield';shell.renderOrder=2;return shell;
}
export function createMarsEcosphere({height,sites,terrain,station}) {
  const [pad,ray,warden,relay]=sites;
  const layout=marsEcoLayout({relay,pad,warden,ray,station:station.stationAnchor,wing:station.wingAnchor,height});
  const root=new T.Group();root.name='Mars / controlled open ecology district';
  const water={time:{value:0},power:{value:0}};
  const mask=materialPlan(layout);
  if(terrain)applyTerrain(terrain.material,layout,mask,water);
  else mask.dispose();
  const population=plantMeshes(root,layout,height);
  const landscape=growMarsWetland(root,layout,height,(x,z)=>marsEcoCover(x,z,layout));
  const farm=createMarsEcoFarm(station.wingAnchor);
  station.retireMarsFarmEnvelope?.();
  const shell=makeDome(layout,height);
  root.add(shell,farm.root);let power=0;
  shell.visible=false;
  const {material:plantMaterial,...plantStats}=population;
  for(const m of landscape.materials){m.transparent=true;m.forceSinglePass=true;}
  const stats={...plantStats,groveBatches:landscape.batches,trees:landscape.trees,shrubs:landscape.shrubs,
    waterDraws:0,shieldFaces:shell.geometry.index.count/3};
  return {root,layout,stats,water,farm,landscape,
    sample(position){return sampleMarsEcoZone(position,relay,power);},
    update(nextPower,time,reduced,altitude=0){
      power=clamp(nextPower,0,1);
      const art=surfaceFeatureOpacity(surfaceCoverage(altitude));
      root.visible=art>.003;
      shell.visible=power*art>.02;shell.material.uniforms.uPower.value=power*art;
      plantMaterial.opacity=art;
      for(const m of landscape.materials)m.opacity=art;
      farm.update(time,power,reduced,art);
      water.power.value=power;
      water.time.value=reduced?0:time*.82;
    },
  };
}
