import * as T from 'three';
import { CHAMBER } from './mars-airlock.js';

const alloy=(color,roughness=.78)=>new T.MeshStandardMaterial({color,roughness,metalness:.12});
const light=color=>new T.MeshBasicMaterial({color});
const block=(g,mat,x,y,z,w,h,d)=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
  o.position.set(x,y,z);g.add(o);return o;
};

export function marsAirlockGroundCue(site, sample) {
  const vertices=[], triangles=[], segments=44;
  const left=.84,right=.927;
  for(let i=0;i<=segments;i++){
    const a=2*Math.PI*i/segments;
    for(const r of [left,right]){
      const x=site.x+Math.cos(a)*r,z=site.z+Math.sin(a)*r;
      vertices.push(x,sample(x,z)+.043,z);
    }
    if(i<segments){const p=i*2;triangles.push(p,p+1,p+2,p+2,p+1,p+3);}
  }
  const ring=new T.BufferGeometry();
  ring.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  ring.setIndex(triangles);
  const o=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xd1ac79,side:T.DoubleSide}));
  o.name='Mars EVA transfer stop / painted perimeter';
  return o;
}

export function createMarsChamberVisual() {
  const scene=new T.Scene();
  scene.background=new T.Color(0x162022);
  const camera=new T.PerspectiveCamera(73,1,.045,40);
  const room=new T.Group();scene.add(room);
  const ceramic=alloy(0xd6d0bd,.71), mineral=alloy(0x9ca395), basal=alloy(0x40545a);
  const petrol=alloy(0x638984,.69), joint=alloy(0x849793), gasket=alloy(0x273539);
  const amber=light(0xe3bc81), day=light(0xe8e5cf), mint=light(0x98b8a7);
  const shade=light(0x26383a);
  let disposed=false;
  const dispose=()=>{
    if(disposed)return;
    disposed=true;
    const materials=new Set([amber,day,mint,shade,ceramic,petrol,basal,joint,gasket,mineral]);
    room.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
    for(const m of materials)m.dispose();
  };
  try {
    const floor=block(room,mineral,0,-.082,-1.73,3.69,.164,7.02);floor.name='Closed chamber floor';
    block(room,ceramic,0,2.71,-1.73,3.68,.18,7.00);
    const side=1.76;
    for(const x of [-side,side]){
      block(room,ceramic,x,1.36,-1.74,.16,2.67,6.98);
      block(room,gasket,x*.945,.106,-1.72,.065,.20,6.97);
      block(room,petrol,x*.945,1.10,-1.76,.05,.053,6.58);
      block(room,day,x*.89,2.598,-1.75,.055,.015,6.06);
    }
    for(const z of [-4.44,-2.50,-.9,1.29]){
      for(const x of [-1.69,1.69])block(room,joint,x,1.311,z,.12,2.616,.135);
      block(room,basal,0,2.56,z,3.45,.145,.158);
    }
    // Outer bulkhead never opens in this visual, including after a back-out.
    block(room,joint,0,1.30,1.742,3.60,2.61,.18);
    block(room,basal,0,1.268,1.624,1.77,2.41,.117);
    block(room,gasket,0,1.271,1.554,1.46,2.13,.014);
    block(room,amber,0,2.177,1.542,.39,.041,.016);
    block(room,joint,0,.13,1.534,.81,.08,.073);
    // The inner gate is drawn on the boundary actually enforced by the walker.
    const g=CHAMBER.innerZ;
    for(const x of [-1.413,1.413]) block(room,petrol,x,1.24,g,.734,2.48,.16);
    block(room,basal,0,2.521,g,3.56,.31,.18);
    const innerStatus=block(room,amber,0,2.397,g+.105,.57,.041,.02);
    const panels=[-1,1].map(k=>block(room,gasket,k*.51,1.166,g,1.021,2.335,.10));
    for(const x of [-1.21,1.21]) block(room,amber,x,1.309,g+.093,.026,.325,.012);
    // Real inspection endpoint with a framed sample/view and a readout. The
    // rest of the station is deliberately not a walk-through set in this slice.
    block(room,ceramic,0,1.314,-5.29,3.60,2.62,.17);
    block(room,petrol,0,1.384,-5.166,2.26,.92,.19);
    block(room,shade,0,1.384,-5.061,1.96,.69,.027);
    for(const [x,h] of [[-.65,.24],[-.52,.27],[-.40,.26],[-.26,.18],[-.13,.232],[-.02,.28],[.12,.29],[.24,.291],[.38,.28],[.51,.32],[.66,.30]]){
      block(room,mint,x,1.13+h*.5,-5.040,.046,h,.018);
    }
    block(room,day,0,1.666,-5.034,1.63,.023,.016);
    block(room,amber,0,.955,-4.988,.60,.025,.018);
    block(room,gasket,0,.822,-5.039,1.87,.156,.30);
    const hemi=new T.HemisphereLight(0xf1efe2,0x5d756a,1.57);
    const bounce=new T.DirectionalLight(0xf7e7cd,1.45);
    bounce.position.set(1.6,3.6,.90);
    scene.add(hemi,bounce);

    function draw(renderer, c) {
      if(renderer.getContext().isContextLost()) throw new Error('Mars chamber graphics context lost');
      const box=renderer.domElement;
      const aspect=Math.max(1,box.clientWidth||box.width)/Math.max(1,box.clientHeight||box.height);
      if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
      const open=c.phase==='open';
      panels.forEach((p,i)=>{p.visible=!open;p.position.x=i?.51:-.51;});
      innerStatus.material=open?mint:amber;
      camera.position.set(c.x,1.59,c.z);
      camera.rotation.order='YXZ';
      camera.rotation.y=c.yaw;
      camera.rotation.x=c.pitch;
      const autoClear=renderer.autoClear;
      try {
        renderer.autoClear=true;
        renderer.setRenderTarget(null);
        renderer.render(scene,camera);
      } finally { renderer.autoClear=autoClear; }
    }
    return {scene,camera,draw,dispose};
  } catch (error) {
    dispose();
    throw error;
  }
}
