import * as THREE from 'three';

const { clamp, smoothstep } = THREE.MathUtils;

// Hinge at the inside edge of the existing skinned cover in right-hand space.
// A translucent chart unfolds over the paper. Never transform the skin twice.
export function mountSurveyLeaf(model,reader = false) {
  const hand = model.getObjectByName('J_Bip_R_Hand');
  if (!hand) return null;
  const spine = new THREE.Group(), leaf = new THREE.Group();
  spine.name = 'Gilt chart hinge';
  spine.position.set(-.078,-.019,.105);
  spine.rotation.set(-.025,-.336,.03,'YXZ');
  hand.add(spine);
  spine.add(leaf);
  const light = new THREE.MeshBasicMaterial({ color:0x96ffef, toneMapped:false });
  const vellum = new THREE.MeshBasicMaterial({ color:0x174b60, transparent:true, opacity:.86,
    side:THREE.DoubleSide, depthWrite:false });
  const gold = new THREE.MeshBasicMaterial({ color:0xffda8b, toneMapped:false });
  function line(parent, x, z, width, depth, material, y=reader ? -.003 : .002) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(width,.0018,depth), material);
    strip.position.set(x,y,z);
    parent.add(strip);
    return strip;
  }
  line(leaf,-.081,0,.162,.23,vellum,0);
  for (const sign of [-1,1]) {
    line(leaf,-.081,sign*.108,.154,.004,gold);
    line(leaf,-.081+sign*.076,0,.003,.214,gold);
  }
  const rose = new THREE.Mesh(new THREE.TorusGeometry(.043,.0025,4,28),light);
  rose.rotation.x = Math.PI/2;
  rose.position.set(-.084,reader ? -.004 : .003,.038);
  leaf.add(rose);
  line(leaf,-.084,.038,.007,.098,gold);
  line(leaf,-.084,.038,.098,.006,light);
  const bars = Array.from({length:4},(_,i) => line(leaf,-.08,-.03-i*.019,.12-i*.012,.006,light));
  const edge = line(spine,-.161,0,.006,.227,light);
  // The two gilt inlays remain on the cover between readings. The compass
  // on the fold-out chart compares the live dial with the recorded vane.
  const stamps = [-1,1].map(side => line(hand,-.078+side*.026,-.006,.009,.153,side<0?light:gold,-.017));
  const pointers = [light,gold].map(mat => {
    const dial = new THREE.Group();
    dial.position.set(-.084,reader ? -.005 : .005,.038);
    leaf.add(dial);
    line(dial,0,.022,.005,.046,mat,0);
    return dial;
  });
  spine.visible = false;
  for (const stamp of stamps) stamp.visible = false;
  return (pose, step, reduced, windmill) => {
    stamps[0].visible = !!windmill?.done.ground;
    stamps[1].visible = !!windmill?.done.gallery;
    pointers[0].visible = pointers[1].visible = Boolean(windmill?.observed && windmill.book);
    pointers[0].rotation.y = (windmill?.angle ?? 0) * Math.PI/180;
    pointers[1].rotation.y = Math.PI*24/180;
    spine.visible = pose.weight > .015 && pose.gesture !== 'call';
    if (!spine.visible) return;
    const amount = reduced ? 1 : smoothstep(pose.weight,0,.9);
    leaf.rotation.z = -2.55 * amount;
    leaf.visible = amount > .06;
    edge.scale.z = .15 + amount*.85;
    light.color.setHex(pose.gesture === 'tune' ? 0xffd596 : 0x77fff1);
    bars.forEach((bar,i) => {
      if (!windmill?.book) { bar.visible = i <= step; bar.material=light; return; }
      bar.visible = i<3;
      const marked = windmill.puzzle === 'ground' ? i < windmill.match :
        i === 0 ? windmill.observed : i === 1 ? windmill.done.ground : windmill.done.gallery;
      bar.material=marked ? gold : light;
    });
  };
}

// The read starts on the live wrist. Keep the target when the quest advances
// so the final pulse never jumps to the next instrument during the release.
export function createSurveyTrace(root, ground) {
  const light = new THREE.MeshBasicMaterial({ color:0x8bfff5, transparent:true, depthWrite:false,
    toneMapped:false, side:THREE.DoubleSide });
  const cluster = new THREE.Group();
  cluster.name = 'Ledger • signal path';
  const probe = new THREE.Mesh(new THREE.IcosahedronGeometry(.053,1),light);
  const halo = new THREE.Mesh(new THREE.RingGeometry(.93,1,48),light);
  const path = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.034),light,22);
  path.frustumCulled = false;
  cluster.add(path, probe, halo);
  cluster.visible = false;
  root.add(cluster);
  const start = new THREE.Vector3(), end = start.clone(), sample = new THREE.Object3D();
  const jets = [];
  for (const side of [-1,1]) {
    const material = new THREE.MeshBasicMaterial({ color:0x9bffef, transparent:true, opacity:.68, depthWrite:false });
    const plume = new THREE.Mesh(new THREE.ConeGeometry(.056,.46,10),material);
    plume.rotation.x = Math.PI;
    plume.visible = false;
    jets.push({ plume,side });
    root.add(plume);
  }
  return ({ player, pose, site, age, disabled, thrust, reduced }) => {
    for (const {plume,side} of jets) {
      plume.visible = !!thrust && !disabled;
      if (!plume.visible) continue;
      plume.position.set(side*.19,.015,.1).applyQuaternion(player.quaternion).add(player.position);
      plume.scale.y = reduced ? .42 : 1;
    }
    cluster.visible = Boolean(!disabled && site && pose?.weight > .1 && pose.gesture !== 'call');
    if (!cluster.visible) return;
    const hand = player.userData.controlledCharacter?.getObjectByName('J_Bip_L_Hand');
    if (!hand) { cluster.visible = false; return; }
    hand.getWorldPosition(start);
    const h = site.type === 'ray' ? 2.36 : site.type === 'warden' ? 1.67 : 1.92;
    end.set(site.x, ground(site.x,site.z) + (site.height ?? h), site.z);
    const range = start.distanceTo(end);
    const t = reduced ? 1 : smoothstep(age,.14,.48);
    light.color.setHex(pose.gesture === 'tune' ? 0xffd684 : 0x81fffa);
    light.opacity = .87*pose.weight;
    halo.position.copy(end);
    halo.lookAt(player.position.x,end.y,player.position.z);
    halo.scale.setScalar((site.type === 'ray' ? .81 : .53)*(reduced ? 1 : .5 + t*.8));
    halo.visible = t > .38;
    path.visible = probe.visible = range < 18 && !reduced;
    if (!path.visible) return;
    const count = path.count = Math.min(22,Math.ceil(range*3));
    for (let i=0;i<=count;i++) {
      const u = i/count * t;
      sample.position.lerpVectors(start,end,u);
      sample.position.y += 4*u*(1-u)*Math.min(.55,range*.085);
      if (i === count) { probe.position.copy(sample.position); break; }
      sample.scale.setScalar(.65 + .35*i/count);
      sample.updateMatrix();
      path.setMatrixAt(i,sample.matrix);
    }
    path.instanceMatrix.needsUpdate = true;
  };
}

// Pool the small grass fragments kicked up by the boots.
export function createMeadowContact(parent, ground) {
  const geometry = new THREE.ConeGeometry(.012,.096,3);
  const material = new THREE.MeshBasicMaterial({ color:0xffffff, side:THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geometry,material,48);
  mesh.name = 'Meadow • boot contact';
  mesh.frustumCulled = false;
  mesh.visible = false;
  parent.add(mesh);
  const pieces = Array.from({length:48}, () => ({life:0}));
  const transform = new THREE.Object3D(), grass = new THREE.Color();
  let index = 0, lastStep, delay = 0;
  return ({ x,z,yaw, motion:m, dt, disabled }) => {
    if (disabled) {
      mesh.visible = false;
      for (const s of pieces) s.life = 0;
      lastStep = undefined;
      return;
    }
    delay = Math.max(0,delay-dt);
    const step = Math.floor(m.stride/Math.PI);
    const slide = m.slide > .2 || (m.skating && m.speed > 1) || m.rollLeft > 0;
    const impact = m.impactPeak;
    const walking = !m.airborne && m.speed > 1 && lastStep != null && step !== lastStep;
    lastStep = step;
    const emit = !m.airborne && (impact > .08 || (slide && !delay) || walking);
    if (emit) {
      const side = ((step & 1) ? 1 : -1) * .115;
      const burst = impact > .08 ? 18 : slide ? 7 : 3;
      delay = .046;
      for (let i=0; i<burst; ++i) {
        const s = pieces[index++ % pieces.length];
        const angle = index*2.4, kick = .26 + (slide ? 1.35 : 1.8*impact);
        s.x = x + side*Math.cos(yaw) + .09*Math.sin(angle);
        s.z = z - side*Math.sin(yaw) + .09*Math.cos(angle);
        s.y = ground(s.x,s.z) + .05;
        s.vx = kick*Math.sin(angle) - m.vx*.12 - (m.carve ?? 0)*1.85*Math.cos(yaw);
        s.vz = kick*Math.cos(angle) - m.vz*.12;
        s.vy = .58 + (index%5)*.12 + impact*.52;
        s.a = angle;
        s.life = .38;
      }
    }
    let count = 0;
    for (const s of pieces) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.x += s.vx*dt;
      s.z += s.vz*dt;
      s.vy -= 5.3*dt;
      s.y += s.vy*dt;
      transform.position.set(s.x,s.y,s.z);
      transform.rotation.set(1.25+s.life*8,s.a,s.life*4);
      transform.scale.setScalar(clamp(s.life*4,0,1));
      transform.updateMatrix();
      mesh.setColorAt(count,grass.setHex(count%2 ? 0x94b650 : 0xdbe992));
      mesh.setMatrixAt(count++,transform.matrix);
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  };
}
