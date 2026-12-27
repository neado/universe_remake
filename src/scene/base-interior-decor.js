import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { nurserySky } from './gallery-vistas.js';
import { createSkyField } from './light-chase-sky.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function box(name, material, position, size, radius = .08, parent) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 3, radius), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function muralMaterial(phase = 0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      field: { value: createSkyField() }, pixels: { value: new THREE.Vector2(640, 360) },
      site: { value: 2 }, seconds: { value: 0 }, aspect: { value: 3.34 / 1.72 }, approach: { value: .52 },
      longitude: { value: 0 }, latitude: { value: 0 }, pulse: { value: 0 }, warp: { value: 0 },
      muralVariant: { value: phase },
    },
    vertexShader: `varying vec2 screen; void main(){screen=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: nurserySky,
    toneMapped: false,
  });
}

function contactShadow(parent, x, z, width, depth, opacity = .2) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uOpacity: { value: opacity } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv;uniform float uOpacity;void main(){vec2 p=(vUv-.5)*2.;float r=dot(p,p);float a=exp(-r*5.2)*smoothstep(1.,.22,r)*uOpacity;gl_FragColor=vec4(.025,.035,.055,a);}',
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  shadow.name = 'Soft furniture contact shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, .136, z);
  shadow.renderOrder = 1;
  parent.add(shadow);
  return shadow;
}

function leafGeometry(length, width) {
  const positions = [], uvs = [], indices = [];
  const along = 10, across = 4;
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const breadth = Math.pow(Math.sin(Math.PI * t), .72) * width;
    const centerX = .035 * Math.sin(t * Math.PI);
    for (let j = 0; j <= across; j++) {
      const side = (j / across) * 2 - 1;
      positions.push(centerX + side * breadth * .5, -length * t, .075 * Math.sin(Math.PI * t) * (1 - side * side));
      uvs.push(j / across, t);
      if (i < along && j < across) {
        const a = i * (across + 1) + j, b = a + across + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function potAndPlant(parent, x, z, materials, scale = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.28 * scale, .38 * scale, .42 * scale, 18), materials.pot);
  pot.name = 'Ceramic indoor plant pot'; pot.position.set(x, .34 * scale, z); pot.castShadow = true; pot.receiveShadow = true; parent.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(.24 * scale, .24 * scale, .025 * scale, 16), materials.soil);
  soil.position.set(x, .55 * scale, z); parent.add(soil);
  const leafMat = [materials.leaf, materials.leafLight];
  const stemMat = new THREE.MeshStandardMaterial({ color: '#739c83', roughness: .78 });
  const veinMat = new THREE.MeshStandardMaterial({ color: '#a6c6a1', roughness: .72 });
  const count = 13;
  for (let i = 0; i < count; i++) {
    const a = i * 2.399, length = (.48 + (i % 5) * .075) * scale, width = (.19 + (i % 3) * .035) * scale;
    const reach = (.12 + (i % 3) * .045) * scale;
    const base = V(x + Math.cos(a) * reach, .55 * scale, z + Math.sin(a) * reach);
    const tip = V(x + Math.cos(a) * (.19 + (i % 3) * .045) * scale, (.86 + (i % 5) * .07) * scale, z + Math.sin(a) * (.19 + (i % 3) * .045) * scale);
    const stemCurve = new THREE.CatmullRomCurve3([V(x, .55 * scale, z), base.clone().lerp(tip, .48), tip]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, .018 * scale, 5, false), stemMat);
    stem.name = 'Plant stem'; stem.castShadow = true; parent.add(stem);
    const leaf = new THREE.Mesh(leafGeometry(length, width), leafMat[i % 2]);
    leaf.name = 'Veined broad leaf';
    leaf.position.copy(tip);
    leaf.rotation.set(-.12 - (i % 3) * .1, a, .12 * Math.sin(a));
    leaf.castShadow = true; leaf.receiveShadow = true; parent.add(leaf);
    const veinCurve = new THREE.CatmullRomCurve3([V(0, 0, .006), V(.015 * scale, -length * .48, .075 * Math.sin(Math.PI * .48) + .006), V(.035 * Math.sin(Math.PI) * scale, -length, .006)]);
    const vein = new THREE.Mesh(new THREE.TubeGeometry(veinCurve, 10, .009 * scale, 4, false), veinMat);
    vein.name = 'Leaf midrib'; leaf.add(vein);
  }
  return pot;
}

export function installBaseInteriorDecor(root, room, materials) {
  if (!root || !room || root.userData.baseInteriorDecor) return root?.userData.baseInteriorDecor;
  const m = {
    wood: new THREE.MeshStandardMaterial({ color: '#4b3040', roughness: .48, metalness: .18 }),
    woodLight: new THREE.MeshStandardMaterial({ color: '#a97863', roughness: .38, metalness: .12 }),
    fabric: new THREE.MeshStandardMaterial({ color: '#234e68', roughness: .85, metalness: .02 }),
    fabricRose: new THREE.MeshStandardMaterial({ color: '#b8758b', roughness: .82, metalness: .02 }),
    brass: new THREE.MeshStandardMaterial({ color: '#e6bd72', roughness: .3, metalness: .68 }),
    pot: new THREE.MeshStandardMaterial({ color: '#c78371', roughness: .5, metalness: .08 }),
    soil: materials.soil,
    leaf: materials.leaf,
    leafLight: materials.leafLight,
    glass: materials.glassLight,
    light: materials.light,
  };
  const decor = new THREE.Group(); decor.name = 'Base first floor · curated furnishings and murals'; room.add(decor);
  const seam = new THREE.MeshStandardMaterial({ color: '#d8b38e', roughness: .82 });
  const piping = new THREE.MeshStandardMaterial({ color: '#ead5be', roughness: .68 });

  // A quiet lounge arrangement keeps the central operations console readable.
  for (const [x, z, rot, cloth] of [[-3.88, -1.35, .11, m.fabric], [-6.34, -1.35, -.11, m.fabricRose]]) {
    contactShadow(decor, x, z, 1.72, 1.45, .26);
    box('Lounge armchair frame', m.wood, [x, .43, z], [1.42, .15, 1.16], .11, decor);
    box('Lounge armchair seat', cloth, [x, .565, z - .015], [1.21, .22, .91], .18, decor);
    const cushionEdge = box('Lounge seat welt', piping, [x, .477, z - .015], [1.17, .035, .875], .08, decor);
    cushionEdge.position.y = .477;
    const back = box('Lounge armchair back', cloth, [x, 1.115, z + .37], [1.2, .94, .19], .13, decor);
    back.rotation.y = rot;
    box('Lounge back cushion', cloth, [x, 1.15, z + .225], [1.02, .69, .14], .12, decor).rotation.y = rot;
    for (const sx of [-.57, .57]) {
      box('Lounge chair side rail', m.wood, [x + sx, .71, z], [.16, .53, .88], .08, decor);
      box('Lounge chair upholstered arm', cloth, [x + sx, .99, z - .015], [.2, .13, .94], .07, decor);
      box('Lounge arm piping', piping, [x + sx, 1.055, z - .015], [.18, .025, .88], .012, decor);
      // Two short brass sockets visibly join each leg to the seat frame.
      for (const sz of [-.34, .34]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(.047, .055, .34, 10), m.brass);
        leg.name = 'Brass lounge leg'; leg.position.set(x + sx * .82, .30, z + sz); leg.castShadow = true; leg.receiveShadow = true; decor.add(leg);
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(.064, .064, .065, 12), m.woodLight);
        socket.name = 'Chair leg frame socket'; socket.position.set(x + sx * .82, .445, z + sz); decor.add(socket);
      }
    }
    // Fine stitched perimeter marks read as upholstery seams at close range.
    for (const dx of [-.47, .47]) for (const dz of [-.32, .32]) {
      const stitch = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), seam);
      stitch.name = 'Upholstery stitch'; stitch.position.set(x + dx, .68, z + dz); decor.add(stitch);
    }
  }
  for (const x of [-5.11, -7.58]) {
    contactShadow(decor, x, -1.38, 1.08, 1.04, .19);
    box('Side table pedestal', m.wood, [x,.31,-1.38],[.24,.4,.24],.05,decor);
    box('Table plinth', m.brass, [x,.16,-1.38],[.57,.065,.57],.03,decor);
    box('Reading table', m.woodLight, [x, .56, -1.38], [.76, .12, .76], .06, decor);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.18, .2, .09, 16), m.brass); foot.name = 'Reading lamp weighted base'; foot.position.set(x, .664, -1.38); foot.castShadow = true; decor.add(foot);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.035, .055, .18, 10), m.brass); stem.position.set(x, .81, -1.38); decor.add(stem);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), m.light); lamp.name = 'Warm reading lamp'; lamp.position.set(x, .82, -1.38); decor.add(lamp);
  }
  // Plants give the first floor a lived-in rhythm while staying outside the walk lane.
  for (const [x, z, scale] of [[-7.04, 3.12, 1.22], [7.25, -3.78, .96], [-7.68, -3.75, .72]]) {
    contactShadow(decor, x, z, .98 * scale, .94 * scale, .24);
    potAndPlant(decor, x, z, m, scale);
  }

  // A triptych of framed deep-space murals makes the room readable from the
  // existing portrait, profile and arc camera presets.
  const frameShadow = new THREE.MeshStandardMaterial({ color: '#272c44', roughness: .7 });
  const frameMat = m.brass, panels = [];
  for (const [x,z,phase,angle] of [[-6.92,4.93,-.75,Math.PI],[-8.94,-.86,0,Math.PI/2],[6.92,4.93,.85,Math.PI]]) {
    const panel = new THREE.Group();
    panel.position.set(x, 0, z);
    panel.rotation.y = angle;
    decor.add(panel);
    // A framed backing, hanging cleat and floor-bearing uprights give every
    // picture a plausible installation against the room's glazed wall.
    box('Mural solid backing board', frameShadow, [0, 1.77, -.09], [3.44, 1.82, .09], .035, panel);
    box('Crab-class nebula mural frame', frameMat, [0, 1.77, 0], [3.56, 1.92, .08], .06, panel);
    box('Mural wall hanging cleat', m.wood, [0, 2.79, -.2], [2.9, .1, .16], .035, panel);
    for (const side of [-1, 1]) {
      box('Mural vertical support', m.wood, [side * 1.64, 1.39, -.18], [.12, 2.52, .15], .035, panel);
      box('Mural support foot', frameShadow, [side * 1.64, .18, -.16], [.42, .1, .64], .045, panel);
      box('Mural hanging bracket', m.brass, [side * 1.42, 2.73, -.12], [.28, .07, .09], .02, panel);
      box('Mural lower standoff', m.brass, [side * 1.53, .91, -.1], [.08, .12, .16], .02, panel);
    }
    box('Mural support crossbar', m.wood, [0, .24, -.18], [3.22, .12, .14], .035, panel);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.34, 1.72), muralMaterial(phase));
    panels.push(pane.material);
    pane.name = `Nebula mural ${phase.toFixed(1)}`;
    pane.position.set(0, 1.77, .052); panel.add(pane);
    const plaque = box('Mural caption plaque', m.wood, [0, .67, .07], [1.32, .16, .04], .03, panel);
    plaque.userData.caption = '深空观景 · 远端星云光谱';
  }

  // A small kinetic sculpture and a console display add motion while idle.
  box('Sculpture pedestal', m.wood, [0,.52,-4.5], [.56,1.04,.54], .09, decor);
  const sculpture = new THREE.Group(); sculpture.name = 'Orbit sculpture'; sculpture.position.set(0, 1.58, -4.5); decor.add(sculpture);
  for (const [r, color, tilt] of [[.62, m.brass, .38], [.42, m.glass, -.56], [.23, m.fabricRose, .9]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .028, 8, 36), color); ring.rotation.set(tilt, tilt * .7, 0); sculpture.add(ring);
  }
  const sculptureCore = new THREE.Mesh(new THREE.IcosahedronGeometry(.11, 1), m.light); sculptureCore.name = 'Sculpture core'; sculptureCore.position.y = .04; sculpture.add(sculptureCore);

  const warm = new THREE.PointLight('#ffd4a0', 1.05, 7, 2); warm.name = 'Warm lounge practical'; warm.position.set(-3.8, 2.3, -1.5); decor.add(warm);
  const cool = new THREE.PointLight('#8bdcff', .9, 8, 2); cool.name = 'Blue mural practical'; cool.position.set(4.4, 2.6, 4.1); decor.add(cool);
  const viewNames = ['atrium', 'lounge', 'mural', 'garden'];
  let viewIndex = 0;
  const decorState = {
    group: decor,
    viewNames,
    get view() { return viewNames[viewIndex]; },
    setView(name) { const i = viewNames.indexOf(name); if (i >= 0) viewIndex = i; return viewNames[viewIndex]; },
    cycleView() { viewIndex = (viewIndex + 1) % viewNames.length; return viewNames[viewIndex]; },
    update(time) {
      sculpture.rotation.y = time * .22;
      sculpture.rotation.x = Math.sin(time * .42) * .06;
      sculptureCore.scale.setScalar(1 + .12 * Math.sin(time * 1.7));
      for (const panel of panels) panel.uniforms.seconds.value = time;
      warm.intensity = 1.0 + .14 * Math.sin(time * .7);
      cool.intensity = .85 + .12 * Math.sin(time * .55 + 1.4);
    },
  };
  root.userData.baseInteriorDecor = decorState;
  return decorState;
}
