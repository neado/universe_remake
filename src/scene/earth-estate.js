import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const barns=[[-43,-72,5.4],[-13,-104,4.9],[-55,-107,4.1]];
// Metres in the same tangent frame as the expedition grid, north is -z.
export function inEstate(x,z) {
  return (x>-84 && x<30 && z< -41 && z> -153)
    || Math.hypot(x-57,z+56)<20 || (x>17 && x<72 && z< -16 && z> -63);
}

// One draw for the stonework, barns, paddock rails and viewing terrace.
// Bake local transforms so only the mill rotor needs a per-frame update.
function architecture() {
  const pieces=[],pose=new THREE.Object3D(),tint=new THREE.Color();
  function add(g,paint,x,y,z,rx=0,ry=0,rz=0){
    pose.position.set(x,y,z);
    pose.rotation.set(rx,ry,rz,'YXZ');
    pose.updateMatrix();
    g.applyMatrix4(pose.matrix);
    const colors=new Float32Array(g.attributes.position.count*3);
    tint.set(paint);
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    pieces.push(g);
  }
  return {
    box:(paint,x,y,z,w,h,d,rx,ry,rz)=>add(new THREE.BoxGeometry(w,h,d),paint,x,y,z,rx,ry,rz),
    drum:(paint,x,y,z,top,base,h,rx,ry,rz)=>add(new THREE.CylinderGeometry(top,base,h,24),paint,x,y,z,rx,ry,rz),
    hoop:(paint,x,y,z,r,t,rx=Math.PI/2,ry=0)=>add(new THREE.TorusGeometry(r,t,7,64),paint,x,y,z,rx,ry),
    finish(name){
      const mesh=new THREE.Mesh(mergeGeometries(pieces),new THREE.MeshStandardMaterial({
        vertexColors:true,roughness:.77,metalness:.035,
      }));
      mesh.name=name;
      mesh.castShadow=mesh.receiveShadow=true;
      return mesh;
    },
  };
}

export function addEstate(group,ground) {
  const estate=architecture(),wheel=architecture();
  const {box,drum,hoop}=estate;
  const cream='#fff3d0',white='#fffdeb',red='#c04c32',tile='#e4693d',wood='#86472d';
  const navy='#164564',aqua='#49caba',brass='#e8ad52';
  const mx=-24,mz=-74,my=ground(mx,mz);
  drum(cream,mx,my+4.5,mz,2.22,3.4,11.4);
  drum(wood,mx,my+.32,mz,3.36,3.43,.67);
  drum(navy,mx,my+9.94,mz,2.54,2.54,.62);
  drum(red,mx,my+11.7,mz,.23,3.04,3.27);
  drum(brass,mx,my+13.48,mz,.16,.31,.5);
  drum(wood,mx,my+5.2,mz,3.85,3.78,.32);
  hoop(cream,mx,my+6.22,mz,3.65,.079);
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    box(wood,mx+3.65*Math.cos(a),my+5.69,mz+3.65*Math.sin(a),.102,1.07,.102);
  }
  for(const sign of [-1,1]){
    box(navy,mx+sign*3.02,my+3.1,mz,.21,1.18,.64);
    box(navy,mx+sign*2.54,my+7.53,mz,.21,1.2,.64);
  }
  box(wood,mx,my+1.15,mz+3.15,1.46,2.58,.31);
  drum(wood,mx,my+9.6,mz+2.54,.44,.44,4.46,Math.PI/2);
  wheel.drum(brass,0,0,.31,.49,.63,.64,Math.PI/2);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    const blade=(paint,r,offset,z,w,h,d)=>{
      const x=-Math.sin(a)*r+Math.cos(a)*offset;
      const y=Math.cos(a)*r+Math.sin(a)*offset;
      wheel.box(paint,x,y,z,w,h,d,0,0,a);
    };
    blade(wood,4.13,0,0,.21,8.26,.21);
    blade(white,5.06,.69,0,1.29,5.56,.088);
    blade(tile,7.49,.69,.058,1.29,.56,.06);
    for(let j=0;j<5;j++)blade(wood,2.45+j*1.14,.7,.073,1.36,.067,.051);
  }
  const rotor=wheel.finish('Harvest mill sails');
  rotor.position.set(mx,my+9.6,mz+4.63);
  group.add(rotor);
  // Barns and separate storage silos beyond the pale paddock fence.
  for(const [x,z,w] of barns){
    const y=ground(x,z);
    box(red,x,y+.82,z,2*w,5.92,7.9);
    // Fill the gables under both roof planes.
    for(let j=0;j<8;j++){
      box(red,x,y+3.73+j*.228,z,2*w*(1.-j*.115),.29,7.89);
    }
    for(const side of [-1,1]){
      box(cream,x+side*(w-.18),y+1.93,z+4,.25,3.91,.23);
      box(wood,x+side*w*.48,y+4.58,z,w*1.27,.37,8.95,0,0,-side*.41);
      box(tile,x+side*w*.48,y+4.77,z,w*1.27,.224,8.99,0,0,-side*.41);
      box(cream,x+side*1.57,y+1.55,z+4.01,.19,3.35,.14);
    }
    box(navy,x,y+1.47,z+4,2.95,3.12,.12);
    box(cream,x,y+3.19,z+4,3.39,.25,.22);
    drum(cream,x+w+2.6,y+1.12,z-2,1.78,1.78,9.13);
    hoop(brass,x+w+2.6,y+4.82,z-2,1.785,.108);
    drum(navy,x+w+2.6,y+6.42,z-2,.06,2.01,1.73);
  }
  function fence(x,z,dx,dz,count){
    let previous=ground(x,z);
    const distance=Math.hypot(dx,dz);
    for(let j=0;j<=count;j++){
      const px=x+j*dx,pz=z+j*dz,y=ground(px,pz);
      box(cream,px,y+.42,pz,.166,1.58,.166);
      if(j)for(const height of [.39,.99]){
        box(cream,px-dx*.5,(previous+y)*.5+height,pz-dz*.5,
          Math.hypot(distance,y-previous)+.06,.123,.119,0,-Math.atan2(dz,dx),Math.atan2(y-previous,distance));
      }
      previous=y;
    }
  }
  fence(-66,-47,3,0,18);
  fence(-7,-47,3,0,10);
  fence(-67,-47,0,-3,20);
  fence(24,-47,0,-3,20);
  // Crescent overlook on the east ridge. Two nested arcs frame the sky
  // above a turquoise observation lens and a circular limestone terrace.
  const x=57,z=-56,y=ground(x,z)+1.42;
  drum('#b7a184',x,y-2.34,z,7.83,8.84,4.53);
  drum(cream,x,y,z,8.44,8.58,.42);
  drum(navy,x,y+.23,z,6.34,6.34,.15);
  drum(aqua,x,y+.35,z,5.94,5.94,.12);
  hoop(brass,x,y+.45,z,5.52,.074);
  for(const sign of [-1,1]){
    hoop(white,x,y+6.62,z,6.38,.35,.32,sign*.74);
    hoop(brass,x,y+6.62,z,6.03,.089,.32,sign*.74);
  }
  drum(navy,x,y+1.34,z,1.16,2.4,2.09);
  drum(white,x,y+2.39,z,2.74,1.13,.54);
  hoop(aqua,x,y+5.42,z,2.05,.28,.025,-.71);
  for(let j=0;j<15;j++){
    const a=2*Math.PI*j/18+.89;
    box(white,x+7.9*Math.cos(a),y+.79,z+7.9*Math.sin(a),.17,1.36,.17);
    box(brass,x+7.81*Math.cos(a+.175),y+1.46,z+7.81*Math.sin(a+.175),2.78,.14,.14,0,-a-.175+Math.PI/2);
  }
  for(const sign of [-1,1]) for(const d of [2.7,7.2,14.7,23.8]){
    const px=sign*2.34,pz=3.5-d,py=ground(px,pz);
    drum(navy,px,py+.199,pz,.078,.122,.53);
    drum(cream,px,py+.48,pz,.112,.088,.136);
    drum(brass,px,py+.567,pz,.114,.114,.057);
  }
  group.add(estate.finish('Valley farm and sky terrace'));
  return rotor;
}

export function estateFootprints() {
  const footprints=[[-24,-74,3.46,13], [57,-56,8.21,13]];
  for(const [x,z,w] of barns){
    footprints.push([x,z,w,6],[x+w+2.6,z-2,1.85,7]);
  }
  return footprints;
}

export function estateObstacles(ground) {
  return estateFootprints().map(([x,z,r,h])=>{
    const y=ground(x,z);
    return {x,z,r,yMin:y-4,yMax:y+h,kind:'earth-estate'};
  });
}
