import * as THREE from 'three';
import { createBoostView } from './earth-boost.js';

const {clamp, smoothstep, damp} = THREE.MathUtils;

// A small camera-centred volume gives the eye nearby motion even when the
// terrain below is many kilometres away. The sites are fixed in the moving
// air, so a turn changes the view of the same particles, not their seeds.
function createAirflow(group) {
  const count=1320, sites=new Float32Array(count*4);
  let seed=352;
  for(let i=0;i<sites.length;i++) sites[i]=(seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
  geometry.setIndex([0,1,2,2,1,3]);
  geometry.setAttribute('site',new THREE.InstancedBufferAttribute(sites,4));
  geometry.instanceCount=count;
  const uniforms={travel:{value:new THREE.Vector3()},wind:{value:new THREE.Vector3()},strength:{value:0}};
  const material=new THREE.ShaderMaterial({
    uniforms,depthWrite:false,transparent:true,side:THREE.DoubleSide,toneMapped:false,
    vertexShader:`
      uniform vec3 travel,wind;
      uniform float strength;
      attribute vec4 site;
      varying vec3 vLine;
      void main(){
        vec3 origin=(fract(site.xyz-travel/128.)-.5)*128.;
        vec3 view=mat3(viewMatrix)*origin;
        float radius=length(origin);
        float fade=smoothstep(8.,21.,radius)*(1.-smoothstep(42.,63.,radius))*smoothstep(5.,16.,-view.z);
        vec3 sweep=mat3(viewMatrix)*wind*(.42+.82*site.w);
        vec4 centre=projectionMatrix*vec4(view,1.);
        vec2 screen=centre.xy/max(1.,centre.w);
        // Project the local velocity tangent. Its direction reverses in a
        // climb and converges on the actual course, even during a sideslip.
        vec2 delta=sweep.xy+view.xy*sweep.z/max(1.,-view.z);
        vec2 normal=vec2(-delta.y,delta.x)/max(.001,length(delta));
        float width=(.042+.055*site.w)*clamp(-view.z/30.,.60,1.26);
        vec3 p=view+sweep*(position.y-.5);
        p.xy+=normal*position.x*width;
        float edge=smoothstep(.36,.93,length(screen));
        vLine=vec3(position.xy,fade*edge*strength*(.55+.45*site.w));
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 vLine;
      void main(){
        float edge=1.-smoothstep(.03,1.,abs(vLine.x));
        float tail=smoothstep(0.,.12,vLine.y)*(1.-smoothstep(.13,1.,vLine.y));
        gl_FragColor=vec4(.80,.94,1.,edge*tail*vLine.z);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass=true;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Atmospheric slipstream';
  mesh.frustumCulled=false;
  mesh.visible=false;
  group.add(mesh);
  return {mesh,uniforms};
}

// The two nozzles move with the selected hull. Project a tapered luminous
// core along each real exhaust axis and keep its cross-section facing the eye.
function createExhaust(group) {
  const jets=new THREE.Group();
  jets.name='Flight exhaust';
  const geometry=new THREE.PlaneGeometry(2,1);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
    uniforms:{power:{value:0},boost:{value:0},time:{value:0},tint:{value:new THREE.Color()}},
    vertexShader:`
      varying vec2 vJet;
      uniform float power,boost;
      void main(){
        float t=uv.y;
        vec3 origin=modelViewMatrix[3].xyz;
        vec3 axis=modelViewMatrix[2].xyz;
        vec2 projected=axis.xy+origin.xy*axis.z/max(1.,-origin.z);
        vec2 side=vec2(-projected.y,projected.x)/max(.0001,length(projected));
        float width=(.30+.23*power+.56*boost)*(1.-.73*t);
        vec3 p=origin+axis*t*(.8+power*4.6+boost*10.7);
        p.xy+=side*position.x*width;
        vJet=vec2(position.x,t);
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vJet;
      uniform float power,boost,time;
      uniform vec3 tint;
      void main(){
        float t=vJet.y;
        float x=abs(vJet.x+.054*sin(t*14.-time*10.)*t);
        float pulse=.94+.06*sin(22.*t-12.*time);
        float diamond=.5+.5*cos(34.*t-1.1*sin(8.*time));
        float radius=.20+.11*boost*diamond;
        float core=exp(-x*x/(radius*radius))*(1.-smoothstep(.16,.95,t));
        float halo=(1.-smoothstep(.04,1.,x))*(1.-smoothstep(.24,1.,t));
        float a=power*(.82*halo*pulse+.70*core);
        vec3 hot=mix(tint,vec3(.94,1.,1.),min(1.,core*(1.3+.5*boost)));
        gl_FragColor=vec4(hot,min(a,1.));
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass=true;
  for(let i=0;i<2;i++) jets.add(new THREE.Mesh(geometry,material));
  jets.visible=false;
  group.add(jets);
  return {jets,uniforms:material.uniforms};
}

export function createFlightMotion(group) {
  const flow=createAirflow(group), exhaust=createExhaust(group);
  const rush=createBoostView(group);
  const velocity=new THREE.Vector3();
  let previous, clock, lag=0, spool=0, cornerLag=0;
  const motion={
    fov:0, pitch:0, yaw:0, pull:0, aim:0, power:0, skim:0, turn:0,
    reset(){
      flow.mesh.visible=exhaust.jets.visible=rush.mesh.visible=false;
      spool=cornerLag=motion.skim=motion.turn=0;
      previous=undefined;
      lag=motion.fov=motion.pitch=motion.yaw=motion.pull=motion.aim=motion.power=0;
    },
    update(pilot,p,manual,first,reduced){
      if(reduced || p.held){motion.reset();return;}
      const fresh=previous!==manual || p.time<clock || p.time-clock>.5;
      const dt=fresh?0:p.time-clock;
      previous=manual;
      clock=p.time;
      const speed=p.speed, boost=p.boost;
      const air=1-smoothstep(p.height,15500,33500);
      const moving=smoothstep(speed,32,310);
      const thrust=manual.thrust;
      const lift=clamp(-p.sink/390,-1,1)*(1-p.cruise);
      const load=clamp(Math.abs(p.bank),0,1);
      // Compare the present speed with a damped copy to get a bounded
      // acceleration cue. Do not integrate a lag on world positions.
      const travel=clamp(speed/415,0,1);
      if(fresh) lag=travel;
      lag=damp(lag,travel,3.1,dt);
      const kick=travel-lag;
      const follow=(value,target,rate)=>fresh?target:damp(value,target,rate,dt);
      // The nozzle opens quickly, then the camera catches up. A sustained
      // burn produces one impulse. Releasing the key cannot retrigger it.
      spool=follow(spool,boost,3.8);
      const surge=clamp((boost-spool)*2.05,0,1);
      const burn=boost*smoothstep(speed,18,155);
      const onset=surge*smoothstep(speed,6,75);
      // Near-field optical flow grows with horizontal speed / height.
      // A vertical dive alone must not start a ground rush or a bank cue.
      const forward=p.cruise*smoothstep(p.horizontal,65,195);
      const skim=forward*smoothstep(p.horizontal/Math.max(15,p.clearance),.85,10)
        *(1-smoothstep(p.clearance,45,230));
      motion.skim=follow(motion.skim,skim,8);
      const turn=clamp(p.turnRate*p.horizontal/285,-1,1)*forward;
      motion.turn=follow(motion.turn,turn,10);
      const corner=Math.abs(motion.turn);
      cornerLag=follow(cornerLag,corner,3.1);
      const bite=clamp((corner-cornerLag)*2.6,0,1);
      const groundRush=motion.skim*(.43+.57*burn);
      velocity.set(manual.vx,manual.vy,manual.vz).normalize();
      rush.update(velocity,burn,Math.min(1,onset+.51*bite),dt,pilot.userData.variant==='solaris',
        groundRush,motion.turn);
      // Vertical thrust needs a gentler release than a forward burn. The
      // player still needs to see the same patch of ground when levelling.
      motion.fov=follow(motion.fov,Math.min(32,3.4*moving+4.8*thrust+14.5*burn+
        9*onset+5*kick*thrust+4.6*groundRush+1.6*corner+3.5*bite),2.8+3.2*thrust+9*onset+6*bite);
      motion.pitch=follow(motion.pitch,.041*lift-.015*kick*thrust-.053*motion.skim-.018*bite,2.5+4*thrust);
      // Lead into the bend, draw the fighter closer once the initial pull ends.
      motion.pull=follow(motion.pull,1.8*burn+4.2*kick+5.6*onset+1.7*bite-3.1*groundRush-1.1*corner,6+7*onset);
      motion.yaw=follow(motion.yaw,p.turnRate*.215+.053*motion.turn,7);
      motion.aim=follow(motion.aim,p.turnRate*.066+.071*motion.turn,6.2);
      motion.power=follow(motion.power,Math.min(1,.64*thrust+.36*boost+.46*surge),12);
      const strength=air*moving*(.23+.17*boost+.09*load+.17*groundRush+.09*corner)
        *smoothstep(p.clearance,1,13);
      flow.mesh.visible=strength>.002;
      if(flow.mesh.visible){
        const u=flow.uniforms;
        u.strength.value=strength;
        u.wind.value.copy(velocity).multiplyScalar(.6+1.4*moving+4.6*boost);
        u.travel.value.addScaledVector(velocity,dt*(25+39*moving+32*boost));
        const travel=u.travel.value;
        travel.x%=128;
        travel.y%=128;
        travel.z%=128;
      }
      const {jets,uniforms}=exhaust;
      const engines=pilot.userData.engines;
      jets.visible=!first && !p.held && motion.power>.01 && engines.length===2;
      if(!jets.visible)return;
      jets.position.copy(pilot.position);
      jets.quaternion.copy(pilot.quaternion);
      for(let i=0;i<2;i++) jets.children[i].position.copy(engines[i].position);
      uniforms.time.value=p.time;
      uniforms.power.value=motion.power;
      uniforms.boost.value=Math.min(1,boost+.55*onset);
      uniforms.tint.value.setHex(pilot.userData.variant==='solaris'?0xffa547:0x24bcff);
    },
  };
  return motion;
}
