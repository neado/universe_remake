import {MODES,SUN,basis,reading} from './model.js';
import {vertex,deck,cloud,rings} from './weather.js';

export function buildCloudRelief(T,spec,star){
  const group=new T.Group(),r=spec.radius;
  group.position.set(...spec.pos);
  const {x,y,z}=basis(T,spec);
  const weather=new T.Group();
  weather.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  group.add(weather);
  const sun={value:new T.Vector3()},lift={value:MODES.low[1]},cast={value:1};
  const sphere=new T.SphereGeometry(r,172,116);
  const mat=(fragmentShader,u,options)=>new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader,uniforms:{uReliefSun:sun,...u},...options
  });
  const body=new T.Mesh(sphere,mat(deck,{uIceCloudLift:lift,uIceCloudShadow:cast}));
  const veil=new T.Mesh(sphere,mat(cloud,{}, {transparent:true,depthWrite:false}));
  const disk=new T.RingGeometry(1.26*r,2.01*r,320,4).rotateX(-Math.PI/2);
  const ring=new T.Mesh(disk,mat(rings,{uReliefRadius:{value:r}},{transparent:true,side:T.DoubleSide,depthWrite:false}));
  ring.material.forceSinglePass=true;
  body.name='dyson-azure:deep-deck';veil.name='dyson-azure:high-plumes';ring.name='dyson-azure:double-ring';
  weather.add(body,veil,ring);
  const live=star.clone().sub(group.position).normalize();
  let mode=null;
  function natural(){
    mode=null;lift.value=MODES.low[1];cast.value=1;
    veil.scale.setScalar(1+lift.value);
    sun.value.set(live.dot(x),live.dot(y),live.dot(z));
  }
  function setMode(key,shadows=true){
    if(!Object.hasOwn(MODES,key)||typeof shadows!=='boolean')return false;
    mode=key;cast.value=Number(shadows);lift.value=MODES[key][1];
    veil.scale.setScalar(1+lift.value);
    sun.value.set(...SUN);
    return true;
  }
  natural();
  group.userData.planetBody=body;
  group.userData.cloudRelief={setMode,natural,get mode(){return mode;},get shadow(){return !!cast.value;},
    get readout(){return mode?reading(mode,!!cast.value):'';}};
  return {group,body,veil,ring,update(_elapsed,dir){
    if(dir)live.copy(dir).normalize();
    if(!mode)sun.value.set(live.dot(x),live.dot(y),live.dot(z));
  }};
}
