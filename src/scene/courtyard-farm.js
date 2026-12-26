import * as THREE from 'three';
import { createWindmillService } from './windmill-service.js';
import { SERVICE } from '../windmill-task.js';
import farmLayout from '../data/courtyard-farm.json' with { type: 'json' };

const palette = {
  pearl: new THREE.MeshStandardMaterial({ color: '#c7d7d5', roughness: .3, metalness: .36 }),
  shell: new THREE.MeshStandardMaterial({ color: '#46748a', roughness: .32, metalness: .48 }),
  glass: new THREE.MeshStandardMaterial({ color: '#63d6e8', emissive: '#0b5262', emissiveIntensity: .48, roughness: .2, metalness: .13, transparent: true, opacity: .48, depthWrite: false, side: THREE.DoubleSide }),
  cyan: new THREE.MeshBasicMaterial({ color: '#62fff0' }),
  gold: new THREE.MeshStandardMaterial({ color: '#f1c477', emissive: '#593515', emissiveIntensity: .23, roughness: .25, metalness: .68 }),
  field: new THREE.MeshStandardMaterial({ color: '#9bc96c', roughness: .76 }),
  soil: new THREE.MeshStandardMaterial({ color: '#546e4d', roughness: .91 }),
};
function bladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-.14, .08); s.quadraticCurveTo(-.22, .72, -.34, 1.92);
  s.quadraticCurveTo(-.04, 1.8, .16, 2.08); s.quadraticCurveTo(.11, .8, .14, .08); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .035, bevelThickness: .025 });
}
const bladeGeo = bladeGeometry();

function cropClusterGeometry() {
  const positions=[], indices=[];
  const tri=(a,b,c)=>{const n=positions.length/3;positions.push(...a,...b,...c);indices.push(n,n+1,n+2);};
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
  // Broad, narrow grass leaves curve outward in layered directions.
  for(let i=0;i<7;i++){
    const a=i*2.399963, dx=Math.cos(a), dz=Math.sin(a), px=-dz, pz=dx;
    const center=(r,y)=>[dx*r,y,dz*r], edge=(r,y,w,s)=>{const c=center(r,y);return[c[0]+px*w*s,c[1],c[2]+pz*w*s];};
    const bl=edge(.035,.06,.035,-1),br=edge(.035,.06,.035,1),ml=edge(.15,.25,.045,-1),mr=edge(.15,.25,.045,1),tl=center(.28,.48);
    quad(bl,br,mr,ml);tri(ml,mr,tl);quad(br,bl,ml,mr);tri(mr,ml,tl);
  }
  // Short seed heads sit above the leaf bundle, with no tall rigid rods.
  for(let i=0;i<3;i++){
    const a=i*2.094+0.25,r=.045, y=.3+i*.035, h=.27-i*.025, cx=Math.cos(a)*r, cz=Math.sin(a)*r, sides=5, base=positions.length/3;
    for(let j=0;j<sides;j++){const t=j*2*Math.PI/sides;positions.push(cx+Math.cos(t)*.045,y,cz+Math.sin(t)*.045);}
    positions.push(cx+Math.cos(a)*.055,y+h,cz+Math.sin(a)*.055);
    for(let j=0;j<sides;j++)indices.push(base+j,base+(j+1)%sides,base+sides);
  }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3)); geo.setIndex(indices); geo.computeVertexNormals(); return geo;
}
const cropGeo=cropClusterGeometry();
const cropMat=new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.78, metalness:.02, side:THREE.DoubleSide });
const cropColors=[new THREE.Color('#86a94f'),new THREE.Color('#c5a353'),new THREE.Color('#a2b754')];

function windmill(root, spec, rotors) {
  const { x, z, scale: k, speed } = spec;
  const tower = new THREE.Group(); tower.position.set(x, 0, z);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.23*k, .43*k, 6.4*k, 12), palette.pearl); mast.position.y = 3.2*k;
  const foot = new THREE.Mesh(new THREE.TorusGeometry(.48*k, .055*k, 8, 28), palette.cyan); foot.rotation.x = Math.PI/2; foot.position.y = .28*k;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.42*k, .3*k, .42*k, 12), palette.gold); neck.position.y = 6.27*k;
  const nacelle = new THREE.Mesh(new THREE.BoxGeometry(.9*k, .53*k, .75*k), palette.shell); nacelle.position.set(0,6.4*k,-.12*k);
  tower.add(mast, foot, neck, nacelle);
  const rotor = new THREE.Group(); rotor.position.set(0,6.4*k,.57*k); rotor.userData.windmill = true;
  const g = new THREE.Group();
  for (let i=0;i<5;i++) { const blade = new THREE.Mesh(bladeGeo, palette.gold); blade.rotation.z = i*Math.PI*2/5; blade.position.z=-.035*k; blade.scale.setScalar(k); g.add(blade); }
  rotor.add(g);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(.27*k,16,12), palette.cyan); rotor.add(hub);
  const hubRing = new THREE.Mesh(new THREE.TorusGeometry(.3*k,.045*k,8,24), palette.pearl); hubRing.position.z=.12*k; rotor.add(hubRing);
  tower.add(rotor); root.add(tower); rotors.push({ rotor, speed, spec, hub });
}

export function createFutureFarm(ground, x, z) {
  const root = new THREE.Group(); root.name = 'Courtyard farm · fields, canal and windmills';
  root.position.set(x, ground(x,z), z);
  const rotors=[];
  for (const pz of farmLayout.plots.z) for (const px of farmLayout.plots.x) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(farmLayout.plots.width,.16,farmLayout.plots.depth), palette.field); pad.position.set(px,.08,pz); root.add(pad);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(4.9,.055,6.25),palette.soil); soil.position.set(px,.185,pz); root.add(soil);
    // Recess a single torus plane consistently so every left/right plot reads the same.
    const trim=new THREE.Mesh(new THREE.TorusGeometry(2.68,.025,6,32),palette.cyan); trim.rotation.x=Math.PI/2; trim.scale.set(1,1.26,1); trim.position.set(px,.22,pz); root.add(trim);
  }
  const cropBatch=new THREE.InstancedMesh(cropGeo,cropMat,360); cropBatch.name='Instanced crop bundles · 360 plants';
  const dummy=new THREE.Object3D(); let plant=0;
  for(const pz of farmLayout.plots.z) for(const px of farmLayout.plots.x) for(let row=-2;row<=2;row++) for(let j=0;j<12;j++) {
    const u=(j+.5)/12, jitter=Math.sin((plant+13)*12.9898)*.11, pxn=px+row*.89+jitter*.32, pzn=pz+(u-.5)*5.6+jitter;
    const height=.78+((plant*37)%19)/100, spread=.82+((plant*23)%17)/100;
    dummy.position.set(pxn,.225,pzn); dummy.rotation.set(0,((plant*11)%31)*.13,0); dummy.scale.set(spread,height,spread); dummy.updateMatrix(); cropBatch.setMatrixAt(plant,dummy.matrix);
    cropBatch.setColorAt(plant,cropColors[(plant+Math.floor(plant/11))%cropColors.length]); plant++;
  }
  cropBatch.count=plant; cropBatch.instanceMatrix.needsUpdate=true; if(cropBatch.instanceColor)cropBatch.instanceColor.needsUpdate=true; root.add(cropBatch);
  const { width, zStart, zEnd } = farmLayout.canal;
  const length=Math.abs(zEnd-zStart);
  const bed=new THREE.Mesh(new THREE.BoxGeometry(width+.2,.08,length+.1),palette.soil);
  bed.position.set(0,.055,(zStart+zEnd)*.5); root.add(bed);
  const stream=palette.glass.clone();
  stream.color.setHex(0x34c8dc);
  stream.opacity=.78;
  const water=new THREE.Mesh(new THREE.BoxGeometry(width,.09,length),stream);
  water.name='Windmill · irrigation';
  root.add(water);
  const ripples=new THREE.InstancedMesh(new THREE.BoxGeometry(.62,.009,.052),palette.cyan,17);
  ripples.frustumCulled=false;
  root.add(ripples);
  for(const pz of farmLayout.bridges) {
    const deck=new THREE.Mesh(new THREE.BoxGeometry(8.2,.22,.8),palette.pearl); deck.position.set(0,.28,pz); root.add(deck);
    for(const px of [-3.6,3.6]) { const rail=new THREE.Mesh(new THREE.BoxGeometry(.08,.34,.95),palette.gold); rail.position.set(px,.51,pz); root.add(rail); }
  }
  for(const spec of farmLayout.windmills) windmill(root,spec,rotors);
  const fault = rotors.find(item => item.spec.x === farmLayout.canal.x);
  fault.hub.material=palette.cyan.clone();
  fault.rotor.name='Windmill · central rotor';
  const service=createWindmillService(root,SERVICE);
  for(const {x:px,z:pz,scale:k} of farmLayout.greenhouses) {
    const pod=new THREE.Group(); pod.position.set(px,0,pz);
    const base=new THREE.Mesh(new THREE.BoxGeometry(5.8*k,.22*k,3.2*k),palette.shell); base.position.y=.14*k; pod.add(base);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI/2),palette.glass); dome.scale.set(3.0*k,1.58*k,1.62*k); dome.position.y=.24*k; pod.add(dome);
    // Meridians and hoops give the glass a readable structural cage.
    for(let i=-2;i<=2;i++) { const rib=new THREE.Mesh(new THREE.CylinderGeometry(.025*k,.025*k,2.95*k,6),palette.pearl); rib.position.set(i*.68*k,1.04*k,0); rib.rotation.z=i*.28; pod.add(rib); }
    for(const yy of [.62,1.08,1.48]) { const hoop=new THREE.Mesh(new THREE.TorusGeometry(1.55*k,.025*k,6,32),palette.gold); hoop.rotation.x=Math.PI/2; hoop.scale.set(1.75,1,1); hoop.position.y=yy*k; pod.add(hoop); }
    const sign=new THREE.Mesh(new THREE.BoxGeometry(4.35*k,.06*k,.045*k),palette.cyan); sign.position.set(0,.52*k,-1.63*k); pod.add(sign); root.add(pod);
  }
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  const state = root.userData.windmillState = { fixed:false, fill:.5, age:0 };
  root.userData.layout=farmLayout;
  let first=true;
  root.userData.animate=({time=0,dt=0,reduced=false,windmill:t}={})=>{
    const fixed=!!t?.fixed;
    const step=Math.min(.12,Math.max(0,dt));
    if (fixed !== state.fixed || first) {
      state.age = first && fixed ? 4 : 0;
      state.fixed = fixed;
      fault.hub.material.color.setHex(fixed ? 0x76fff0 : 0xff9e49);
    }
    if (fixed) state.age=reduced ? 4 : state.age+step;
    const age=state.age;
    // Ease out the reverse kick before engaging the turbine. Integrate the
    // start from rest so a repair cannot jump to the global clock's phase.
    for (const item of rotors) {
      if (item !== fault) {
        if (!reduced) item.rotor.rotation.z+=step*item.speed;
      } else if (!fixed) item.rotor.rotation.z=0;
      else if (reduced) item.rotor.rotation.z=.47;
      else if (age<.36) item.rotor.rotation.z=-.12*Math.sin(age/.36*Math.PI);
      else item.rotor.rotation.z+=step*item.speed*1.18*THREE.MathUtils.smoothstep(age,.36,1.65);
    }
    state.fill=.5+.5*THREE.MathUtils.smoothstep(age,.38,3.2);
    water.scale.z=state.fill;
    water.position.set(0,.16,zStart-length*state.fill*.5);
    const advance=reduced ? 0 : (time*.122)%1;
    let visible=0;
    for (let i=0;i<17;i++) {
      const u=(i/17+advance)%1;
      if (u>state.fill) continue;
      dummy.position.set(Math.sin(i*4.7)*.16,.215,zStart-length*u);
      dummy.rotation.set(0,.13*Math.sin(i*2.8),0);
      dummy.scale.set(.32+.68*(i%4)/3,1,1);
      dummy.updateMatrix();
      ripples.setMatrixAt(visible++,dummy.matrix);
    }
    ripples.count=visible;
    ripples.instanceMatrix.needsUpdate=true;
    service({ time, reduced, observed:t?.observed, groundDone:t?.done.ground,
      galleryDone:t?.done.gallery, light:t?.light, padIndex:t?.focus==='gallery' ? Math.min(2,t.safe+1) : -1 });
    first=false;
  };
  return root;
}
