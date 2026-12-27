import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { siteDistance } from '../aurora-survey.js';

// Magnetic capture leaves clearance for all three ribbon configurations.
// The landing solver and the parked ship share this centre above the slab.
export const RING_BERTH_HEIGHT = 1.82;

export function createCourtyardDock(ship, pad) {
  const root = new THREE.Group();
  const terminal = new THREE.Group();
  const lift = new THREE.Group();
  const platform = new THREE.Group();
  const passengerWalk = new THREE.Group();
  root.name = 'Courtyard • independent landing lift';
  lift.name = 'Landing lift • translating platform';
  platform.name = 'Landing platform • ship only';
  passengerWalk.name = 'Passenger approach • fixed ground path';
  root.add(lift, passengerWalk);
  lift.add(platform);

  const enamel = new THREE.MeshStandardMaterial({ color: 0xe9f4f4, metalness: .32, roughness: .28 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xe5b468, metalness: .68, roughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x102b3d, metalness: .5, roughness: .36 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x145572, emissive: 0x0a3246, roughness: .14 });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x83fff5 });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffc575 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x6e91a0, metalness: .72, roughness: .32 });
  function mesh(parent, geometry, material, x, y, z, name = '') {
    const o = new THREE.Mesh(geometry, material);
    o.position.set(x, y, z);
    o.name = name;
    o.castShadow = !material.isMeshBasicMaterial;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const box = (parent, material, x, y, z, w, h, d, name = '', bevel = .035) =>
    mesh(parent, new RoundedBoxGeometry(w, h, d, 2, bevel), material, x, y, z, name);
  const cylinder = (parent, material, x, y, z, rTop, rBottom, h, name = '') =>
    mesh(parent, new THREE.CylinderGeometry(rTop, rBottom, h, 48), material, x, y, z, name);
  function instanced(parent, geometry, material, transforms, name) {
    const result = new THREE.InstancedMesh(geometry, material, transforms.length);
    result.name = name;
    result.castShadow = true;
    result.receiveShadow = true;
    const dummy = new THREE.Object3D();
    transforms.forEach(({x,y,z,ry=0,sx=1,sy=1,sz=1},i) => {
      dummy.position.set(x,y,z); dummy.rotation.set(0,ry,0); dummy.scale.set(sx,sy,sz);
      dummy.updateMatrix(); result.setMatrixAt(i,dummy.matrix);
    });
    result.instanceMatrix.needsUpdate = true;
    parent.add(result);
    return result;
  }

  // The rotating bands stay above the coils, even in wide sail mode.
  cylinder(platform, dark, 0, -.12, 0, 4.66, 4.75, .24, 'Lift perimeter beam');
  // Nested armor lips and recessed shadow lines give the deck a load-bearing profile.
  cylinder(platform, seam, 0, -.238, 0, 4.69, 4.77, .075, 'Lower structural ring');
  cylinder(platform, enamel, 0, -.288, 0, 4.55, 4.63, .045, 'Lower ceramic armor lip');
  cylinder(platform, dark, 0, -.318, 0, 4.51, 4.58, .025, 'Undercut shadow seal');
  cylinder(platform, enamel, 0, .0275, 0, 4.58, 4.58, .055, 'Pearl landing deck');
  const seal = mesh(platform, new THREE.TorusGeometry(4.32, .029, 6, 128), trim, 0, .061, 0, 'Brass deck seal');
  seal.rotation.x = Math.PI / 2;
  const jointTransforms=[];
  for (let i=0;i<16;i++) {
    const a = i * Math.PI/8;
    jointTransforms.push({x:2.97*Math.sin(a),y:.057,z:2.97*Math.cos(a),ry:a});
  }
  instanced(platform,new THREE.BoxGeometry(.024,.006,2.48),dark,jointTransforms,'Sealed radial deck joints');
  const markerTransforms=[];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    markerTransforms.push({x:4.05*Math.cos(a),y:.073,z:4.05*Math.sin(a),ry:-a});
  }
  const markers = new THREE.InstancedMesh(new THREE.BoxGeometry(.62,.026,.09),amber,markerTransforms.length);
  markers.name='Berth radial markers'; markers.castShadow=false; markers.receiveShadow=true;
  const markerDummy=new THREE.Object3D();
  markerTransforms.forEach((t,i)=>{markerDummy.position.set(t.x,t.y,t.z);markerDummy.rotation.y=t.ry;markerDummy.updateMatrix();markers.setMatrixAt(i,markerDummy.matrix);markers.setColorAt(i,i%3===0?new THREE.Color(0xffc575):new THREE.Color(0x83fff5));});
  markers.instanceMatrix.needsUpdate=true; platform.add(markers);
  cylinder(platform, dark, 0, .085, 0, 2.43, 2.52, .06, 'Induction well');
  cylinder(platform, trim, 0, .122, 0, 2.33, 2.41, .045, 'Capture coil housing');
  cylinder(platform, dark, 0, .152, 0, 2.24, 2.27, .036, 'Recessed field plate');
  cylinder(platform, seam, 0, .176, 0, 2.29, 2.31, .018, 'Capture well machined rim');
  const coils = [];
  for (const radius of [.63,1.26,2.09]) {
    const coil = mesh(platform, new THREE.TorusGeometry(radius,.027,6,80),cyan,0,.178,0,'Magnetic induction coil');
    coil.rotation.x = Math.PI/2;
    coils.push(coil);
  }
  // Exposed copper windings, radial isolators and four approach lights.
  for (let i=0;i<24;i++) {
    const a=i*Math.PI/12, sin=Math.sin(a), cos=Math.cos(a);
    const rib = box(platform, i%3 ? trim : enamel, 1.72*sin,.184,1.72*cos,.083,.028,.52,'Coil winding',.012);
    rib.rotation.y=a;
    if (i%6===3) {
      const shoe = box(platform,dark,2.69*sin,.153,2.69*cos,.83,.206,.45,'Magnetic capture shoe');
      shoe.rotation.y=a;
      const guide = box(platform,cyan,2.69*sin,.26,2.69*cos,.55,.025,.09,'Capture status lamp',.01);
      guide.rotation.y=a;
    }
  }
  // Low-profile docking jaws visibly tie the capture well into the outer deck.
  const jawTransforms=[];
  for(let i=0;i<8;i++){const a=i*Math.PI/4;jawTransforms.push({x:3.52*Math.sin(a),y:.105,z:3.52*Math.cos(a),ry:a});}
  instanced(platform,new THREE.BoxGeometry(.24,.19,.52),dark,jawTransforms,'Deck anchor housings');
  const shoeTransforms=[];
  for(let i=0;i<8;i++){const a=i*Math.PI/4;shoeTransforms.push({x:3.52*Math.sin(a),y:.208,z:3.52*Math.cos(a),ry:a});}
  instanced(platform,new THREE.BoxGeometry(.18,.025,.31),trim,shoeTransforms,'Deck anchor pressure shoes');
  ship.position.set(0,RING_BERTH_HEIGHT,0);
  platform.add(ship);

  // Paired guide towers sit outside the rotating ring envelope. The nested
  // piston skirts keep the raised platform connected to the ground.
  for (const x of [-4.93, 4.93]) {
    box(root, dark, x, .108, 0, .54, .3, 9.45, 'Vertical lift guide');
    box(root, trim, x, .26, 0, .075, .034, 9.34, 'Guide rail highlight', .01);
    for (const z of [-3.72, 3.72]) {
      box(root, dark, x, .76, z, .42, 1.52, .46, 'Hydraulic column');
      box(root, enamel, x, .93, z, .47, .91, .51, 'Ceramic actuator cowl');
      box(root, cyan, x, 1.45, z, .42, .08, .46, 'Beacon collar');
      box(root, trim, x, 1.57, z, .51, .11, .55, 'Maintenance cap');
    }
    for (const z of [-3.5, 0, 3.5]) {
      const carriage = box(lift, enamel, x, .2, z, .36, .48, .72, 'Lift roller carriage', .08);
      carriage.position.y = -.04;
    }
  }
  cylinder(root, dark, 0, -.06, 0, 4.37, 4.5, .18, 'Fixed hydraulic base');
  cylinder(lift, glass, 0, -.43, 0, 4.13, 4.13, .52, 'Telescoping lift skirt');
  cylinder(lift, trim, 0, -.302, 0, 4.155, 4.155, .045, 'Lift piston wiper');
  cylinder(lift, cyan, 0, -.365, 0, 4.14, 4.14, .018, 'Lift clearance signal');
  cylinder(lift, dark, 0, -.52, 0, 4.22, 4.22, .18, 'Hydraulic seat');
  for (const x of [-4.55, 4.55]) {
    box(root, dark, x, .115, 0, .28, .23, 9.55, 'Fixed pit curb');
    box(root, cyan, x, .244, 0, .05, .025, 9.25, 'Fixed curb status light', .01);
  }

  // The fixed path ends before the moving rim. The bottom two steps sit
  // outside the disc and the last tread meets its curved edge from above.
  const hatchZ = pad.hatch.z - pad.z;
  const walkEnd = hatchZ + .06;
  const walkStart = -8.4;
  const walkCenter = (walkStart + walkEnd) / 2;
  const walkLength = walkEnd - walkStart;
  box(passengerWalk, dark, 0, -.08, walkCenter, 3.12, .19, walkLength, 'Passenger corridor foundation');
  box(passengerWalk, enamel, 0, .025, walkCenter, 2.82, .06, walkLength, 'Passenger corridor walking surface');
  for (const x of [-1.32, 1.32]) {
    box(passengerWalk, trim, x, .084, walkCenter, .045, .035, walkLength - .26, 'Corridor edge rail', .01);
    box(passengerWalk, cyan, x * .83, .068, walkCenter, .035, .018, walkLength - .45, 'Corridor guide light', .008);
  }
  for (let z = walkStart + .42; z < walkEnd - .08; z += .62) {
    box(passengerWalk, z < hatchZ - .9 ? dark : trim, 0, .061, z, 1.68, .009, .035, 'Corridor direction marker', .003);
  }
  const steps = [];
  const treadDepth = .201, stairWidth = 1.88;
  for (let i=0;i<3;i++) {
    const step = new THREE.Group();
    step.name = 'Berth step ' + (i+1);
    step.position.set(0,.067,walkEnd+(i+.5)*treadDepth);
    passengerWalk.add(step);
    const depth = i===2 ? treadDepth+.055 : treadDepth;
    const extension = (depth-treadDepth)*.5;
    box(step, dark, 0,-.114,extension,stairWidth,.202,depth-.002,'Telescoping riser',.012);
    box(step, enamel, 0,-.012,extension,stairWidth,.024,depth-.002,'Anti-slip tread',.007);
    box(step, trim, 0,-.016,-.099,stairWidth,.032,.018,'Tread nosing',.006);
    for (const side of [-1,1]) box(step,cyan,side*.765,-.037,-.101,.24,.017,.012,'Riser light',.005);
    steps.push(step);
  }

  const airlockX = -3.68, airlockZ = -6.35;
  box(passengerWalk, dark, airlockX, -.08, airlockZ, 4.28,.19,3.54,'Airlock foundation');
  box(passengerWalk, enamel, airlockX, .025, airlockZ, 4.24,.06,3.51,'Airlock apron');
  box(passengerWalk, dark, airlockX, 1.24, airlockZ + 1.19, 3.62,2.42,.27,'Transfer bay rear wall');
  // A stepped pearl-blue service skin wraps the once-black back wall while retaining
  // a deep reveal around each panel and a shadow pocket at the wall foot.
  box(passengerWalk, seam, airlockX, 1.23, airlockZ + 1.345, 3.76,2.43,.055,'Transfer bay back armor reveal',.025);
  box(passengerWalk, enamel, airlockX, 1.25, airlockZ + 1.381, 3.56,2.20,.035,'Transfer bay back pearl cladding',.025);
  box(passengerWalk, dark, airlockX, .22, airlockZ + 1.407, 3.48,.18,.035,'Transfer bay recessed plinth',.01);
  const backPanelTransforms=[];
  for(let i=0;i<5;i++) backPanelTransforms.push({x:airlockX-1.34+i*.67,y:1.28,z:airlockZ+1.405});
  instanced(passengerWalk,new THREE.BoxGeometry(.018,1.82,.018),seam,backPanelTransforms,'Transfer bay vertical panel seams');
  for(const side of [-1,1]) {
    box(passengerWalk, dark,airlockX+side*1.53,1.25,airlockZ+1.411,.34,1.36,.035,'Back wall service recess',.02);
    box(passengerWalk, glass,airlockX+side*1.53,1.25,airlockZ+1.434,.25,1.18,.018,'Back wall blue service panel',.015);
    for(let i=0;i<3;i++) box(passengerWalk,trim,airlockX+side*1.53,.83+i*.32,airlockZ+1.449,.16,.025,.012,'Back wall status etching',.004);
  }
  box(passengerWalk, enamel, airlockX, 2.57, airlockZ + .49, 3.88,.23,2.22,'Transfer bay canopy',.11);
  box(passengerWalk, cyan, airlockX, 2.425, airlockZ - .41, 3.56,.045,.066,'Airlock work light');
  for (const side of [-1,1]) {
    box(passengerWalk, enamel, airlockX+side*1.72,1.26,airlockZ+.52,.24,2.4,1.56,'Transfer bay flank');
    for(let i=0;i<4;i++) box(passengerWalk, trim,airlockX+side*1.84,.6+i*.16,airlockZ+.67,.04,.04,.82,'Cooling fin',.01);
  }
  const portal = new THREE.Group();
  portal.name = 'Hatch portal • forward of ship';
  portal.position.set(airlockX, .06, airlockZ);
  passengerWalk.add(portal);
  for (const x of [-1.52, 1.52]) {
    box(portal, dark, x, 1.15, 0, .24, 2.3, .34, 'Portal jamb');
    box(portal, enamel, x, 1.18, -.04, .12, 2.12, .38, 'Portal bright edge');
    box(portal, cyan, x * .87, 1.13, .13, .035, 1.78, .025, 'Portal status strip', .008);
  }
  box(portal, dark, 0, 2.21, 0, 3.26, .32, .42, 'Portal lintel');
  box(portal, trim, 0, 2.03, .05, 2.55, .05, .07, 'Portal crown line');
  const door = new THREE.Group();
  door.name = 'Berth A • sliding passenger hatch';
  portal.add(door);
  const doorLeaf = box(door, glass, 0, 1.04, .02, 2.78, 2.04, .12, 'Hatch leaf');
  box(door, trim, 0, 1.19, -.063, 2.38, 1.06, .035, 'Cabin porthole surround');
  box(door, dark, 0, 1.19, -.09, 2.23, .92, .035, 'Airlock glass');
  box(door, cyan, 0, .43, -.063, 2.2, .036, .025, 'Hatch guide light');
  cylinder(terminal, dark, 0, .12, 0, .68, .75, .24, 'Terminal foot');
  cylinder(terminal, trim, 0, .27, 0, .55, .6, .08, 'Terminal gold band');
  cylinder(terminal, enamel, 0, .79, 0, .42, .52, .98, 'Terminal body');
  cylinder(terminal, glass, 0, 1.35, 0, .48, .42, .18, 'Terminal crown');
  const prism = mesh(terminal, new THREE.OctahedronGeometry(.25), cyan, 0, 1.73, 0, 'Berth status crystal');
  prism.scale.y = 1.35;
  const indicators = [-1, 0, 1].map(i => box(terminal, glass.clone(), i * .2, 1.05, .43, .13, .035, .12, 'Lift status indicator'));

  const approachLights = [];
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    const light=mesh(platform,new THREE.BoxGeometry(.34,.018,.045),cyan,3.2*Math.cos(a),.078,3.2*Math.sin(a),'Approach sequence light');
    light.material=cyan.clone();
    light.rotation.y=-a; approachLights.push(light);
  }

  let liftProgress = 0;
  let doorOpen = 0;
  function sampleFootY(x, z) {
    const ax = Math.abs(x), az = Math.abs(z);
    if (ax <= 1.42 && z >= walkStart && z <= walkEnd) return .055;
    if (ax <= stairWidth/2 && z > walkEnd && z < walkEnd + treadDepth * steps.length + .055) {
      return steps[Math.min(steps.length-1,Math.floor((z-walkEnd)/treadDepth))].position.y;
    }
    if (Math.abs(x-airlockX)<=2.12 && Math.abs(z-airlockZ)<=1.755) return .055;
    if (Math.hypot(ax,az) <= 4.58) return .055 + lift.position.y;
    return null;
  }
  root.userData.sampleFootY = sampleFootY;
  return {
    root,
    terminal,
    lift,
    sampleFootY,
    update(power, time, reduced, field, player, dt, approachHeight, approachSpeed) {
      const nearHatch = siteDistance(player, pad) <= pad.range;
      const requested = nearHatch && !player.flying ? 1 : 0;
      liftProgress = reduced ? requested : THREE.MathUtils.damp(liftProgress, requested, 1.15, dt);
      // Move the whole deck and its contact points as a single rigid unit.
      lift.position.y = .56 * liftProgress;
      for (let i=0;i<coils.length;i++) coils[i].position.y=.178+(reduced ? 0 : .009*Math.sin(time*2+i));
      for (let i=0;i<steps.length;i++) steps[i].position.y = .067 + lift.position.y * (i+1)/steps.length;
      const nearBay = Math.hypot(player.x-pad.x-airlockX, player.z-pad.z-airlockZ) < 2.6;
      const open = requested || (nearBay && !player.flying) ? 1 : 0;
      doorOpen = reduced ? open : THREE.MathUtils.damp(doorOpen,open,7,dt);
      // Retract the leaves within the lintel (nothing slides into a walking lane).
      door.scale.y = 1 - .97*doorOpen;
      door.position.y = 2.04 * doorOpen;
      doorLeaf.material.emissive?.setHex(requested ? 0x16404c : 0x071a27);
      prism.position.y = 1.73 + (reduced ? 0 : .055 * Math.sin(time * 2.2));
      prism.rotation.y = reduced ? 0 : time * .72;
      cyan.color.setHex(requested ? 0xffd28b : power ? 0x78fff1 : 0x56c8ed);
      indicators.forEach((indicator, i) => indicator.material.emissive.setHex(
        i === 1 ? (requested ? 0xd8782a : 0x0b5363) : (power ? 0x124454 : 0x071d2a)));
      // Optional approach telemetry uses metres above the capture datum and m/s.
      // Missing values preserve the legacy steady-light behavior.
      if(Number.isFinite(approachHeight)) {
        const distance=Math.max(0,approachHeight), speed=Math.max(0,Number(approachSpeed)||0);
        const phase=reduced?0:time*(1.25+Math.min(speed,12)*.22);
        const active=Math.min(approachLights.length,Math.max(1,Math.ceil((1-THREE.MathUtils.clamp(distance/18,0,1))*approachLights.length)));
        approachLights.forEach((light,i)=>{
          const material=light.material;
          const chase=i===Math.floor((phase%(Math.PI*2))/(Math.PI*2)*approachLights.length);
          material.color.setHex(distance<.12?0xffd28b:(chase?0xb9fff9:0x55c8e7));
          material.opacity=i<active?.92:.28;
          material.transparent=true;
        });
      }
    },
  };
}
