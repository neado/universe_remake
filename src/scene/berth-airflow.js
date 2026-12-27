import * as THREE from 'three';

// The ship is magnetically suspended. Ground wash peaks as it brakes and
// decays once the cradle carries the weight. All offsets are pad-local metres.
export function berthWash(height, speed, active) {
  const proximity = 1-THREE.MathUtils.smoothstep(height, 1, 16);
  return active ? proximity * (.24 + .76 * Math.min(1, Math.abs(speed)/3.5)) : 0;
}

export function createBerthAirflow(dock) {
  const n=112, positions=new Float32Array(n*9), tints=new Float32Array(n*9);
  const geometry=new THREE.BufferGeometry(), xyz=new THREE.BufferAttribute(positions,3);
  xyz.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('color',new THREE.BufferAttribute(tints,3));
  const flecks=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    side:THREE.DoubleSide,vertexColors:true,transparent:true,opacity:0,depthWrite:false,
  }));
  flecks.name='Apron • windborne seeds';
  flecks.material.forceSinglePass=true;
  flecks.visible=false;
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),10);
  dock.root.add(flecks);
  const scatter=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    const a=2.399963*i;
    scatter.set([Math.cos(a),Math.sin(a),(i*.32857)%1,.55+((i*.28671)%1)*.74],4*i);
    const color=new THREE.Color(i%4===0 ? '#d8b673' : i%3===0 ? '#92ad63' : '#fff1c9');
    color.toArray(tints,9*i); color.multiplyScalar(.71).toArray(tints,9*i+3);
    color.multiplyScalar(.64).toArray(tints,9*i+6);
  }

  // Ground the ring on its receiving plate. Vertex opacity keeps the shadow
  // soft even on hardware with real-time shadow maps disabled.
  const disk=new THREE.CircleGeometry(1,48), rgba=[];
  for(let i=0;i<disk.attributes.position.count;i++)rgba.push(1,1,1,i===0?1:0);
  disk.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
  const shadow=new THREE.Mesh(disk,new THREE.MeshBasicMaterial({
    color:0x041421,transparent:true,depthWrite:false,vertexColors:true,
  }));
  shadow.name='Berth • proximity shadow';
  shadow.rotation.x=-Math.PI*.5;
  shadow.position.y=.214;
  dock.lift.add(shadow);
  let intensity=0, clock=0;
  return (height,speed,flying,dt,reduced)=>{
    const falloff=1-THREE.MathUtils.smoothstep(height,0,13);
    shadow.visible=falloff>0;
    shadow.scale.setScalar(2.12+1.74*(1-falloff));
    shadow.material.opacity=.68*falloff;
    const step=Math.min(.08,Math.max(0,dt));
    const target=berthWash(height,speed,flying);
    intensity=reduced?0:THREE.MathUtils.damp(intensity,target,target>intensity?5.8:2.45,step);
    flecks.visible=intensity>.021;
    if(!flecks.visible)return;
    clock+=step*(1.02+.44*intensity);
    flecks.material.opacity=Math.min(.86,intensity*1.7);
    for(let i=0;i<n;i++){
      const j=4*i,x=scatter[j],z=scatter[j+1],w=scatter[j+3];
      const t=(scatter[j+2]+clock*w)%1, crest=4*t*(1-t);
      const radius=4.76+(1-(1-t)*(1-t))*3.8*w, drift=.45*t*w;
      const px=x*radius-z*drift, pz=z*radius+x*drift;
      const y=.045+crest*(.21+intensity*.51)*w, len=crest*(.045+.098*w);
      const k=i*9;
      positions[k]=px+x*len;positions[k+1]=y;positions[k+2]=pz+z*len;
      positions[k+3]=px-x*len;positions[k+4]=y+.031*crest;positions[k+5]=pz-z*len;
      positions[k+6]=px-z*.039*crest;positions[k+7]=y+.046*crest;positions[k+8]=pz+x*.039*crest;
    }
    xyz.needsUpdate=true;
  };
}
