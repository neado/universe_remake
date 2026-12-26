import * as THREE from 'three';

// Compact repair station and three-step aerial route. All dimensions are metres
// in the farm-local coordinate system, with the cabinet face toward +Z.
export function createWindmillService(root, layout) {
  const mat = {
    pearl: new THREE.MeshStandardMaterial({ color: 0xd9e8e5, roughness: .29, metalness: .34 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f5e9, roughness: .25, metalness: .2 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe7bd72, roughness: .28, metalness: .67 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x3a7188, roughness: .28, metalness: .5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x17394a, roughness: .36, metalness: .34 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x4aaabd, emissive: 0x073746, emissiveIntensity: .42, roughness: .17, metalness: .12 }),
    cyan: new THREE.MeshBasicMaterial({ color: 0x64fff0 }),
    amber: new THREE.MeshBasicMaterial({ color: 0xffb849 }),
    dim: new THREE.MeshBasicMaterial({ color: 0x426777 }),
  };
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const boxBatches = new Map();
  const dummy = new THREE.Object3D();
  const add = (parent, geometry, material, x, y, z, sx=1, sy=1, sz=1) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    mesh.castShadow = material.isMeshStandardMaterial; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  };
  const box = (parent, material, x,y,z,w,h,d,rotationY=0) => {
    let byMaterial=boxBatches.get(parent);
    if(!byMaterial) boxBatches.set(parent,byMaterial=new Map());
    let matrices=byMaterial.get(material);
    if(!matrices) byMaterial.set(material,matrices=[]);
    dummy.position.set(x,y,z); dummy.rotation.set(0,rotationY,0); dummy.scale.set(w,h,d); dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
  };
  const cyl = (parent, material, x,y,z, rt, rb, h, sides=24) => add(parent,new THREE.CylinderGeometry(rt,rb,h,sides),material,x,y,z);
  const ring = (parent, material, x,y,z, r,t, sides=40) => {
    const mesh=add(parent,new THREE.TorusGeometry(r,t,7,sides),material,x,y,z); mesh.rotation.x=Math.PI/2; return mesh;
  };

  // Service cabinet stays within a 1.1 m wide footprint on the canal-side path.
  const cabinet = new THREE.Group(); cabinet.name = 'Windmill service cabinet';
  cabinet.position.set(layout.ground.x, layout.ground.y ?? 0, layout.ground.z);
  cyl(cabinet,mat.dark,0,.075,0,.57,.61,.15,28);
  cyl(cabinet,mat.gold,0,.155,0,.55,.55,.045,28);
  box(cabinet,mat.dark,0,.62,0,.94,.91,.48);
  box(cabinet,mat.pearl,0,.64,0,.88,.87,.45);
  // Recessed face, framed panel, and top cap make the +Z orientation legible.
  box(cabinet,mat.dark,0,.68,.231,.67,.68,.018);
  box(cabinet,mat.blue,0,.68,.244,.60,.61,.018);
  box(cabinet,mat.gold,0,1.105,0,1.02,.055,.54);
  box(cabinet,mat.pearl,0,1.145,0,.88,.035,.45);
  box(cabinet,mat.cyan,0,1.17,.1,.38,.025,.055);
  const lamps=[];
  for(let i=0;i<3;i++) {
    const x=(i-1)*.19;
    box(cabinet,mat.dark,x,.81,.263,.145,.235,.025);
    box(cabinet,mat.gold,x,.81,.281,.103,.183,.014);
    const lamp=add(cabinet,unitBox,mat.amber,x,.81,.291,.069,.145,.012); lamps.push(lamp);
    // Small tactile service key below each clearly separated indicator.
    cyl(cabinet,mat.pearl,x,.49,.28,.052,.052,.042,12);
    cyl(cabinet,mat.gold,x,.49,.306,.036,.036,.012,12);
  }
  for(const s of [-1,1]) {
    box(cabinet,mat.gold,s*.489,.63,.02,.035,.67,.42);
    box(cabinet,mat.dark,s*.501,.62,.245,.018,.56,.028);
    box(cabinet,mat.blue,s*.34,.31,.12,.13,.095,.12);
  }
  root.add(cabinet);

  // Floating route platforms have a bright top target and contrasting side band.
  const pads=[];
  const targetMeshes=[];
  for(let i=0;i<layout.pads.length;i++) {
    const spec=layout.pads[i], pad=new THREE.Group(); pad.name=`Windmill route platform ${i+1}`;
    pad.position.set(spec.x,spec.y-.126,spec.z);
    const r=spec.r;
    cyl(pad,mat.dark,0,-.09,0,r*.92,r*.99,.18,32);
    cyl(pad,mat.gold,0,.015,0,r*.99,r*.98,.035,32);
    cyl(pad,mat.white,0,.075,0,r*.96,r*.96,.085,32);
    ring(pad,mat.cyan,0,.126,0,r*.84,.022,48);
    ring(pad,mat.gold,0,.126,0,r*.98,.027,48);
    // Three short guide ticks point toward the next step without crossing its landing area.
    for(let j=0;j<3;j++) {
      const a=-Math.PI/2+(j-1)*.20;
      box(pad,mat.blue,Math.cos(a)*r*.60,.123,Math.sin(a)*r*.60,.045,.012,.30,-a);
    }
    const target=ring(pad,mat.cyan,0,.142,0,r*.35,.012,32); target.material=mat.dim; targetMeshes.push(target);
    // Engraved height index at the front rim, kept below the jumpable silhouette.
    for(let j=0;j<=i;j++) box(pad,mat.gold,(j-i*.5)*.12,.132,r*.78,.07,.014,.025);
    if(i===layout.pads.length-1) {
      // Final instrument is mounted on the outside (+X) rim, leaving centre clear.
      const edgeX=r*.78;
      cyl(pad,mat.gold,edgeX,.2,-r*.2,.09,.11,.12,16);
      const vane=new THREE.Group(); vane.name='Wind direction vane'; vane.position.set(edgeX,.28,-r*.2); pad.add(vane);
      box(vane,mat.blue,0,.11,0,.026,.23,.026);
      const arrow=add(vane,new THREE.ConeGeometry(.07,.18,4),mat.gold,0,.25,0); arrow.rotation.x=Math.PI/2;
      const instrument=cyl(pad,mat.dark,edgeX,.22,r*.22,.105,.12,.16,16);
      cyl(pad,mat.glass,edgeX,.315,r*.22,.078,.078,.035,16);
      ring(pad,mat.cyan,edgeX,.34,r*.22,.12,.012,20);
      pads.push({pad,vane,instrument});
    } else pads.push({pad});
    root.add(pad);
  }

  // Static panels, ticks and index marks share one instance batch per parent/material.
  for(const [parent,byMaterial] of boxBatches) for(const [material,matrices] of byMaterial) {
    const batch=new THREE.InstancedMesh(unitBox,material,matrices.length);
    batch.name='Instanced service trim';
    matrices.forEach((matrix,index)=>batch.setMatrixAt(index,matrix));
    batch.instanceMatrix.needsUpdate=true; batch.castShadow=material.isMeshStandardMaterial; batch.receiveShadow=true;
    parent.add(batch);
  }

  return function update({ time=0, reduced=false, observed=false, groundDone=false, galleryDone=false, light=-1, padIndex=-1 }={}) {
    const dt=Number.isFinite(time)?time:0;
    for(let i=0;i<lamps.length;i++) {
      const selected=i===light;
      const done=groundDone;
      lamps[i].material=done?mat.cyan:selected?mat.cyan:observed?mat.amber:mat.dim;
      lamps[i].scale.y=selected&&!reduced ? .145*(1+.08*Math.sin(dt*4.2)): .145;
    }
    for(let i=0;i<targetMeshes.length;i++) {
      targetMeshes[i].material=(i===padIndex|| (i===0&&groundDone)||(i===2&&galleryDone))?mat.cyan:mat.dim;
      if(!reduced) targetMeshes[i].rotation.z=.025*Math.sin(dt*1.6+i*.7);
    }
    for(let i=0;i<pads.length;i++) if(pads[i].vane) {
      pads[i].vane.rotation.y=galleryDone ? 0 : Math.PI * 24/180 + (reduced ? 0 : .035*Math.sin(dt*1.2));
      pads[i].instrument.rotation.y=galleryDone||reduced?0:-dt*.18;
    }
  };
}
