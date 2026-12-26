import * as THREE from 'three';

const { smoothstep, clamp } = THREE.MathUtils;

// The short sheet spills off the loaded outer wing. Unlike the long
// vortices below, it rolls with the airframe before being shed.
function createWingMist(group) {
  const u={tip:{value:new THREE.Vector3()},force:{value:0},bank:{value:0},clock:{value:0}};
  const material=new THREE.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
    vertexShader:`
      uniform vec3 tip;
      uniform float bank,clock;
      varying vec2 v;
      void main(){
        v=uv;
        float t=uv.y, x=uv.x;
        float inner=1.-x;
        float billow=sin(3.14159*x);
        vec3 p=vec3(tip.x*(.42+.56*x+.36*t),
          tip.y+.10+.24*inner+(.24+.44*t)*billow,
          tip.z-1.03*inner+t*(3.5+3.2*billow+1.9*x));
        p.y+=t*(.22*sin(x*7.-clock*6.)+.56*bank);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float force,clock;
      void main(){
        float x=v.x, t=v.y;
        float streak=.78+.14*sin(25.*x-4.*t)+.08*sin(63.*x+3.*t-clock*3.);
        float fade=smoothstep(0.,.105,t)*(1.-smoothstep(.12,1.,t));
        float fillet=smoothstep(0.,.36,x)*(1.-smoothstep(.82,1.,x));
        gl_FragColor=vec4(.75,.925,1.,force*fade*fillet*streak);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass=true;
  const pair=new THREE.Group(), geom=new THREE.PlaneGeometry(1,1,14,10);
  for(const side of [-1,1]){
    const sheet=new THREE.Mesh(geom,material);
    sheet.frustumCulled=false;
    sheet.scale.x=side;
    pair.add(sheet);
  }
  pair.name='Wing pressure mist';
  pair.visible=false;
  group.add(pair);
  return (pilot,p,force)=>{
    pair.visible=force>.005;
    if(!pair.visible)return;
    pair.position.copy(pilot.position);
    pair.quaternion.copy(pilot.quaternion);
    u.tip.value.fromArray(pilot.userData.wakeAnchor ?? pilot.userData.wingTip);
    u.bank.value=Math.abs(p.bank);
    u.clock.value=p.time;
    u.force.value=force;
  };
}

// Both tips are sampled together, in metres along the flight path. Keep
// absolute height in history, even when the render origin compresses Y.
export function createTipVortices(group) {
  const mist=createWingMist(group);
  const count=40, stride=count*2;
  const geometry=new THREE.BufferGeometry(), indices=[];
  const position=new THREE.BufferAttribute(new Float32Array(stride*2*3),3).setUsage(THREE.DynamicDrawUsage);
  const uv=new THREE.BufferAttribute(new Float32Array(stride*2*2),2);
  for(let side=0;side<2;side++) for(let i=0;i<count;i++) {
    const k=side*stride+2*i;
    uv.setXY(k,-1,i/(count-1));
    uv.setXY(k+1,1,i/(count-1));
    if(i) indices.push(k-2,k,k-1,k-1,k,k+1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',position);
  geometry.setAttribute('uv',uv);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
    uniforms:{power:{value:0},range:{value:0}},
    vertexShader:`varying vec2 vTrail;
      void main() {
        vTrail=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 vTrail;
      uniform float power,range;
      void main() {
        float x=abs(vTrail.x);
        float core=exp(-x*x*16.);
        float edge=1.-smoothstep(.04,1.,x);
        float fade=exp(-vTrail.y*3.4)*(1.-smoothstep(.52,1.,vTrail.y));
        fade*=smoothstep(.30,.79,1./(range*gl_FragCoord.w));
        gl_FragColor=vec4(mix(vec3(.54,.83,1.),vec3(.93,1.,1.),core),
          power*fade*(.54*edge+.46*core));
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass=true;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Wingtip condensation';
  mesh.frustumCulled=false;
  mesh.visible=false;
  group.add(mesh);
  const makePoint=()=>new THREE.Vector3();
  const tracks=[Array.from({length:count},makePoint),Array.from({length:count},makePoint)];
  const tip=[makePoint(),makePoint()], prev=[makePoint(),makePoint()], edge=makePoint();
  const origin=makePoint(), last=makePoint();
  let wingRef, accumulated=0, head=0, filled=0, active=false;
  return (pilot,p,hide,range=25)=>{
    const wing=pilot.userData.wakeAnchor ?? pilot.userData.wingTip;
    const load=Math.min(1,.76*Math.abs(p.bank)+.68*p.boost);
    const power=hide || !wing || p.held ? 0 : smoothstep(p.speed,48,185)*p.cruise*
      (1-smoothstep(p.height,11600,19200))*(.34+.48*load);
    const corner=power>0?smoothstep(Math.abs(p.turnRate)*p.horizontal,55,300):0;
    mist(pilot,p,pilot.userData.wakeAnchor ? 0 : power*corner*(.67-.36*smoothstep(p.height,1400,8100)));
    mesh.visible=power>.002;
    if(!mesh.visible){active=false;return;}
    material.uniforms.power.value=power;
    material.uniforms.range.value=range;
    origin.copy(pilot.position);
    origin.y=p.height;
    const distance=origin.distanceTo(last);
    const reset=!active || wing!==wingRef || distance>Math.max(100,p.speed*.25);
    edge.set(1,0,0).applyQuaternion(pilot.quaternion);
    for(let s=0;s<2;s++){
      tip[s].set(s?wing[0]:-wing[0],wing[1],wing[2]).applyQuaternion(pilot.quaternion).add(origin);
      if(reset) for(const point of tracks[s]) point.copy(tip[s]);
    }
    const spacing=clamp(p.speed*.009,1.5,4.);
    if(reset) filled=accumulated=0;
    else if(distance>.0001) {
      let next=spacing-accumulated;
      for(;next<=distance;next+=spacing) {
        head=(head+count-1)%count;
        filled=Math.min(count-1,filled+1);
        for(let s=0;s<2;s++) tracks[s][head].lerpVectors(prev[s],tip[s],clamp(next/distance,0,1));
      }
      accumulated=distance+spacing-next;
    }
    const offsetY=pilot.position.y-p.height;
    for(let s=0;s<2;s++){
      prev[s].copy(tip[s]);
      for(let i=0;i<count;i++){
        const point=i ? tracks[s][(head+i-1)%count] : tip[s];
        const k=s*stride+2*i, width=(.11+.10*load+.14*corner)*(1+Math.min(i,filled)*.074);
        const x=point.x, y=point.y+offsetY, z=point.z;
        position.setXYZ(k,x-width*edge.x,y-width*edge.y,z-width*edge.z);
        position.setXYZ(k+1,x+width*edge.x,y+width*edge.y,z+width*edge.z);
      }
    }
    position.needsUpdate=true;
    last.copy(origin);
    active=true;
    wingRef=wing;
  };
}
