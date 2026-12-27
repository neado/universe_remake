import * as THREE from 'three';
import { isSolarSystemWorld, nextSite } from '../aurora-survey.js';
import { createAuroraFauna } from './aurora-fauna.js';
import { createBerthAirflow } from './berth-airflow.js';
import { createCourtyardDock } from './courtyard-dock.js';
import { createAuroraDock } from './aurora-dock.js';
import { createMarsEcosphere } from './mars-ecosphere.js';

const TAU = Math.PI * 2;

// Ground assets are constructed in the same local frame as the approach path.
export function createAuroraField(seed, height, sites, ship, groundContact, scene, {
  mars = false, markedPad = false, terrain = null, station = null, courtyard = false,
} = {}) {
  const group = new THREE.Group();
  const [pad, ray, warden, relay] = sites;
  const solarOnly = isSolarSystemWorld(seed);
  const animals = solarOnly ? [] : [ray, warden].map((site) => {
    const node = createAuroraFauna(site.visualKind || site.type);
    group.add(node);
    return { node, site, shade: groundContact(scene, seed) };
  });
  const ice = new THREE.MeshBasicMaterial({ color: '#90fbff' });
  const amber = new THREE.MeshBasicMaterial({ color: '#ffb65c' });
  const make = (root, geometry, material, y = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.y = y;
    root.add(part);
    return part;
  };
  const ring = (root, r, w, mat, y) => {
    const part = make(root, new THREE.TorusGeometry(r, w, 6, 72), mat, y);
    part.rotation.x = Math.PI / 2;
    return part;
  };
  const observationSites = solarOnly ? [ray, warden].map((site, index) => {
    const marker = new THREE.Group();
    marker.name = index === 0 ? 'Wind-field observation marker' : 'Ground-sample observation marker';
    const ceramic = new THREE.MeshStandardMaterial({ color: '#f4f3e8', roughness: .8, metalness: .02 });
    const gold = new THREE.MeshStandardMaterial({ color: '#cda45d', roughness: .64, metalness: .13 });
    const cyan = new THREE.MeshBasicMaterial({ color: '#8fe9e8' });
    const foot = make(marker, new THREE.CylinderGeometry(.56,.62,.08,32), ceramic, .07);
    foot.name = 'Grounded ceramic survey plate';
    const trim = ring(marker,.59,.026,gold,.045);
    trim.name = 'Pale gold edge';
    const lamp = make(marker, new THREE.SphereGeometry(.055,12,8), cyan, .14);
    lamp.name = 'Restrained cyan status light';
    marker.position.set(site.x,height(site.x,site.z,seed),site.z);
    group.add(marker);
    return marker;
  }) : [];
  const dock = courtyard ? createCourtyardDock(ship, pad) : createAuroraDock(ship, mars || markedPad);
  dock.root.position.set(pad.x, height(pad.x, pad.z, seed), pad.z);
  group.add(dock.root);
  const airflow = courtyard && createBerthAirflow(dock);
  const terminal = dock.terminal;
  terminal.position.set(relay.x, height(relay.x, relay.z, seed), relay.z);
  group.add(terminal);
  const ecosphere = mars && terrain && station?.stationAnchor && station?.wingAnchor
    ? createMarsEcosphere({height:(x,z)=>height(x,z,seed),sites,terrain,station}) : null;
  if (ecosphere) group.add(ecosphere.root);
  const field = new THREE.Group();
  field.position.copy(terminal.position);
  group.add(field);
  const veil = ecosphere || courtyard ? null : make(field, new THREE.SphereGeometry(54,64,32,0,TAU,0,Math.PI*.52),
    new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending,
      uniforms:{ uTime:{value:0} },
      vertexShader:`varying vec3 dir;
        void main(){dir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 dir; uniform float uTime;
        void main(){
          vec3 n=normalize(dir);float angle=atan(n.z,n.x);
          float ribbon=sin(angle*8.+n.y*6.+uTime*.33)*.075+sin(angle*3.+uTime*.19)*.12;
          float beam=pow(.5+.5*sin(angle*95.+n.y*7.+uTime),3.);
          float height=n.y-.38-ribbon;
          float strength=exp(-abs(height)*10.)*(.26+.24*beam);
          gl_FragColor=vec4(mix(vec3(.08,.94,1.),vec3(.48,.36,1.),smoothstep(-.04,.2,height)),strength);
        }`
    }));
  const waypoint = new THREE.Group();
  const halo = ring(waypoint,.86,.029,ice,.13);
  const arrow = make(waypoint,new THREE.ConeGeometry(.19,.33,4),amber,0);
  arrow.rotation.x = Math.PI;
  group.add(waypoint);
  const dots = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.084),ice,24);
  dots.frustumCulled = false;
  group.add(dots);
  const beams = new THREE.Group();
  terminal.add(beams);
  const glow = new THREE.MeshBasicMaterial({color:'#7effef',transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending});
  make(beams,new THREE.CylinderGeometry(.17,.038,43,8),glow,22);
  make(beams,new THREE.CylinderGeometry(.036,.025,43,6),ice,22);
  const temp = new THREE.Object3D();
  const fieldClock = { power: 0 };
  function dockHeight(x, z) {
    if (!dock.sampleFootY) return null;
    const base = dock.root.position;
    const y = dock.sampleFootY(x - base.x, z - base.z);
    return y == null ? null : y + base.y;
  }
  const liftHeight = () => dock.lift?.position.y ?? 0;
  return { group, ecosphere, observationSites, dockHeight, liftHeight, update(f, player, time, dt, reduced, approachHeight = 0, speed = 0) {
    const low = player.altitude < 78 && !(courtyard && f.training);
    group.visible = low;
    ship.visible = !player.flying;
    if (ship.visible) ship.userData.animate(time, 0, reduced);
    const target = f.navigate === 'ship' ? pad
      : f.navigate === 'wing' && f.wingAnchor ? f.wingAnchor : nextSite(f);
    fieldClock.power = Math.min(1, fieldClock.power + dt * 1.1);
    for (const [i, entry] of animals.entries()) {
      const { site, node, shade } = entry;
      const d = Math.hypot(player.x-site.x, player.z-site.z);
      const bonded = f.step > i + 1;
      const land = height(site.x,site.z,seed);
      const flyingAlongside = f.companion && i === 0;
      const lift = i === 0 ? site.lift ?? 0 : .04;
      node.position.set(site.x, land + lift, site.z);
      const facing = flyingAlongside ? site.yaw ?? 0 : Math.atan2(player.x - site.x, player.z - site.z);
      const turn = facing - node.rotation.y;
      node.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (reduced ? 1 : 1 - Math.exp(-dt * 11));
      node.userData.animate({ time, dt, bonded, scanning: f.scan, near: d < 7, reduced });
      shade(site.x, site.z, low, i === 0 ? 2.25 + lift : 0);
    }
    const powered = f.step >= 4;
    if (!powered) fieldClock.power = 0;
    dock.update(powered ? 1 : 0, time, reduced, f, player, dt, approachHeight, speed);
    if (airflow) airflow(approachHeight, speed, player.flying, dt, reduced);
    beams.visible = powered && !courtyard;
    if (ecosphere) ecosphere.update(powered ? (reduced ? 1 : fieldClock.power) : 0,time,reduced,player.altitude);
    else if (veil) {
      field.visible=powered;
      field.scale.setScalar(reduced ? 1 : Math.max(.01,fieldClock.power));
      veil.material.uniforms.uTime.value = time;
    }
    waypoint.visible = dots.visible = !f.indoors && !f.training && (f.step > 0 || Boolean(f.navigate)) && !player.flying && !f.syncing;
    if (!waypoint.visible) return;
    const aim = target.hatch ?? target;
    waypoint.position.set(aim.x,height(aim.x,aim.z,seed),aim.z);
    arrow.position.y = (target === ray ? 5 : target === pad ? 3.2 : 3.65) + .14 * Math.sin(time*3);
    halo.scale.setScalar(1.3 + .14 * Math.sin(time*2.3));
    const leg = f.walk?.path[f.walk.cursor] ?? aim;
    const dx=leg.x-player.x, dz=leg.z-player.z;
    const distance = Math.hypot(dx,dz);
    dots.count = Math.min(24, Math.max(0,Math.floor((distance - 2) / .8)));
    for(let j=0; j<dots.count; j++) {
      const ratio=(j+1+(reduced ? 0 : time*1.8)%1)/(dots.count+2);
      const x=player.x+dx*ratio, z=player.z+dz*ratio;
      temp.position.set(x,height(x,z,seed)+.18,z);
      temp.rotation.set(0,0,0);
      temp.updateMatrix();
      dots.setMatrixAt(j,temp.matrix);
    }
    dots.instanceMatrix.needsUpdate=true;
  }};
}
