import * as T from 'three';

// Local, metre-scale field cues; no orbital albedo or screen-space overlay.
// Apollo 11 AS11-40-5878: grainy, compressible regolith with small clasts.
// https://science.nasa.gov/resource/apollo-11-bootprint/
// Curiosity Mastcam sol 1192: sinuous ~3 m crests plus fine wind ripples.
// https://science.nasa.gov/resource/two-sizes-of-ripples-on-surface-of-martian-sand-dune/
// This is procedural relief and art direction, not measured topography.
const lunar = `
  vec2 chipCell = groundPos * 4.55;
  vec2 k = floor(chipCell);
  float h = tHash(k);
  vec2 n = fract(chipCell) - .27 - .46 * vec2(tHash(k+14.2),tHash(k-8.7));
  n.x += .39 * n.y * (h-.5);
  float r = length(n) / (.035 + .21*h*h);
  float clast = (1.-smoothstep(.68,1.,r)) * tFilter(groundFootprint*9.);
  float fleck = (tNoise(groundPos*39.)-.5) * tFilter(groundFootprint*39.);
  float flour = (tNoise(groundPos*12.8 + detail)-.5) * tFilter(groundFootprint*12.8);
  float ash = dot(diffuseColor.rgb,vec3(.28,.55,.17));
  float variation = .97 + .72*flour + 1.23*fleck + (detail-.45)*.41;
  variation += clast * (h>.8 ? -.45 : .43);
  diffuseColor.rgb = mix(diffuseColor.rgb, ash * vec3(1.025,1.01,.99)*variation,closeField);
  // Sub-pixel granules fade before they can form a sparkling moire.
  tilt = n * clast*6.2 + vec2(flour*.47, fleck*.76);
`;

const martian = `
  vec2 east=vec2(.99,.123);
  float gust=dot(groundPos,east), across=dot(groundPos,vec2(-east.y,east.x));
  float ridge=2.094*gust + .74*sin(across*1.67) + detail*3.1;
  float grain=31.*gust + sin(across*1.16)*4.5 + 5.4*macro;
  float fine=tFilter(groundFootprint*5.);
  float channel=sin(ridge)*.7 + .30*sin(ridge*2.+.8);
  float lee = dot(normal,mat3(viewMatrix)*vec3(east.x,0.,east.y));
  float sand = smoothstep(.18,.66,macro + .62*lee + .32*sediment.x - .16);
  float stone = (1.-sand)*smoothstep(.56,.85,grit.x);
  vec3 drift = diffuseColor.rgb * vec3(1.14,1.09,.99) * (1.+.16*channel+.12*sin(grain)*fine);
  vec3 bed = diffuseColor.rgb * vec3(.56,.67,.76) * (1.-.52*stone);
  diffuseColor.rgb = mix(diffuseColor.rgb,mix(bed,drift,sand),closeField);
  tilt = east * sand * (.17*(cos(ridge)+.62*cos(2.*ridge+.8))+.15*cos(grain)*fine)
    + stone * grit.yz * .45;
`;

export function coatTerrain(material, kit) {
  if (!['lunar','martian'].includes(kit)) return;
  const prior=material.onBeforeCompile, priorKey=material.customProgramCacheKey();
  material.customProgramCacheKey = () => priorKey+':surface-soil:'+kit;
  material.roughness = kit==='lunar' ? .98 : .94;
  material.metalness = .015;
  material.onBeforeCompile = (shader,renderer) => {
    prior.call(material,shader,renderer);
    // The surface shader already supplies filtered noise and local position.
    // Keep its distant shading and the existing terrain draw call.
    const token='#include <normal_fragment_maps>';
    const extra = `
      float closeField = 1.-smoothstep(.02,.12,groundFootprint);
      if (closeField > 0.) {
        vec2 tilt = vec2(0.);
        ${kit==='lunar' ? lunar : martian}
        normal = normalize(normal - mat3(viewMatrix) * vec3(tilt.x,0.,tilt.y) * closeField);
      }
    `;
    shader.fragmentShader = shader.fragmentShader.replace(token,token+'\n'+extra);
  };
}

// One bounded point batch. Vacuum grains have no buoyancy, wind or lingering
// haze; the Martian fines experience drag and drift with the existing weather.
// The scale of particles and boot effort is intentionally exaggerated to read.
export function createEjecta(kit, ground) {
  const vacuum = kit==='lunar';
  const gravity=vacuum ? 1.62 : 3.71;
  const count=112;
  const g=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const strength=new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);g.setAttribute('weight',strength);
  const mat=new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{tint:{value:new T.Color(vacuum?'#afa99f':'#cc8351')},vacuum:{value:vacuum}},
    vertexShader:`
      attribute float weight; varying float a; uniform bool vacuum;
      void main(){
        vec4 mv = modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        a=weight;
        gl_PointSize=clamp((vacuum?9.:42.)*(.6+weight)/max(.3,-mv.z),1.,vacuum?6.:21.);
      }`,
    fragmentShader:`
      uniform vec3 tint; uniform bool vacuum; varying float a;
      void main(){
        float radial=length(gl_PointCoord-.5);
        float opacity = 1.-smoothstep(vacuum?.19:.02,.5,radial);
        gl_FragColor=vec4(tint,a*opacity*(vacuum?.9:.45));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points=new T.Points(g,mat);
  points.name=vacuum?'Lunar ballistic grit':'Martian windblown fines';
  points.visible=false;
  points.frustumCulled=false;
  g.setDrawRange(0,0);
  const pool=Array.from({length:count},()=>({life:0}));
  let cursor=0, seed=5683, lastStep=-1, rate=0;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function burst(x,z,yaw,m,jet,hand) {
    const size=jet?8:18;
    const origin=ground(x,z);
    for(let i=0;i<size;i++){
      const p=pool[cursor++ % count];
      const a=jet ? rnd()*2*Math.PI : yaw + (rnd()-.5)*2.15;
      const speed=(jet?2.4:.5)*(.5+rnd());
      const radius=jet ? .65+rnd()*.48 : .07*rnd();
      p.x=x+Math.sin(a)*radius+hand*Math.cos(yaw)*.14;
      p.z=z+Math.cos(a)*radius-hand*Math.sin(yaw)*.14;
      p.y=origin+.027;
      p.vx=Math.sin(a)*speed - (jet?0:m.vx*.12);
      p.vz=Math.cos(a)*speed - (jet?0:m.vz*.12);
      p.vy=(jet?.88:.68)*(.52+.68*rnd());
      p.life=vacuum ? 1.7 : 1.18;
      p.power=.36+.64*rnd();
    }
  }
  function update({dt,x,z,yaw,motion:m,wind,flight,jet,height,disabled}){
    const step=Math.floor(m.stride/Math.PI);
    if(disabled) {
      if(points.visible) for(const p of pool)p.life=0;
      points.visible=false;g.setDrawRange(0,0);
      rate=0;lastStep=step;return;
    }
    if(dt<=0 || (height>3.5 && !points.visible)) return;
    const t=Math.min(dt,.25);
    if((flight || jet) && height<2.65) {
      rate=Math.min(rate+30*t,4);
      while(rate>=1){burst(x,z,yaw,m,true,0);rate--;}
    } else if(!flight && !m.airborne && height<.07 &&
      (m.impactPeak>.05 || (m.speed>.2 && step!==lastStep))) {
      burst(x,z,yaw,m,false,step%2?1:-1);
    }
    lastStep=step;
    let live=0;
    for(const p of pool) {
      if(p.life<=0)continue;
      p.life-=t;
      if(vacuum) {
        p.y+=p.vy*t-.5*gravity*t*t;
        p.vy-=gravity*t;
      } else {
        const drag=1-Math.exp(-3.4*t);
        p.vx+=(wind*2.4-p.vx)*drag;
        p.vz+=(wind*.30-p.vz)*drag;
        p.vy=Math.max(-.21,p.vy-gravity*t);
        p.y+=p.vy*t;
      }
      p.x+=p.vx*t;p.z+=p.vz*t;
      if(p.life<=0 || p.y<=ground(p.x,p.z)){p.life=0;continue;}
      pos.setXYZ(live,p.x,p.y,p.z);
      strength.setX(live++,p.power*Math.min(1,p.life*3));
    }
    points.visible=live>0;g.setDrawRange(0,live);
    if(live){pos.needsUpdate=true;strength.needsUpdate=true;}
  }
  return {points,update,vacuum};
}
