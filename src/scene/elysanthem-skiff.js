import * as THREE from 'three';
import { ELYSANTHEM_PALETTE } from './elysanthem-palette.js';
import { ATLAS_SPACE_PALETTE } from './space-palette.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CORE_Y = 1.15;
const CORE_Z = 2.48;

// z, half-span, midline, dorsal rise, keel depth, wing dihedral
const HULL = [
  [-3.58, .027, .22, .021, .018, 0],
  [-3.28, .29, .21, .116, .083, 0],
  [-2.78, .56, .19, .252, .146, .016],
  [-2.12, .80, .17, .363, .188, .034],
  [-1.38, 1.45, .16, .423, .213, .092],
  [-.63, 2.44, .135, .405, .222, .166],
  [.10, 3.37, .11, .336, .219, .258],
  [.80, 3.86, .105, .290, .205, .331],
  [1.02, 3.92, .103, .269, .199, .331],
  [1.29, 3.68, .097, .247, .190, .293],
  [1.65, 2.84, .084, .233, .199, .206],
  [2.16, 2.19, .080, .220, .214, .108],
  [2.66, 1.81, .087, .190, .183, .043],
  [3.04, 1.27, .102, .151, .122, .012],
  [3.21, .023, .112, .040, .032, 0],
];

// The glass closes below the dorsal surface so only the raised glazing and its lip are exposed.
const CANOPY = [
  [-2.86, .018, .348, .008, .065],
  [-2.55, .202, .398, .12, .135],
  [-2.13, .365, .490, .205, .193],
  [-1.61, .495, .512, .345, .212],
  [-1.04, .547, .498, .433, .221],
  [-.46, .526, .435, .427, .214],
  [.13, .406, .347, .300, .185],
  [.65, .253, .266, .210, .130],
  [1.02, .015, .218, .030, .057],
];

function profile(stations, u) {
  const step = u * (stations.length - 1);
  const i = Math.min(Math.floor(step), stations.length - 2);
  const t = step - i;
  const b = stations[i];
  const c = stations[i + 1];
  const a = stations[Math.max(i - 1, 0)];
  const d = stations[Math.min(i + 2, stations.length - 1)];
  return b.map((b0, j) => {
    const c0 = c[j];
    if (j === 0) return THREE.MathUtils.lerp(b0, c0, t);
    return b0 + .5 * t * (c0 - a[j] + t * (
      2 * a[j] - 5 * b0 + 4 * c0 - d[j] + t * (3 * (b0 - c0) + d[j] - a[j])
    ));
  });
}

function airfoilPoint(stations, u, angle, xOrigin = 0) {
  const [z, width, mid, dorsal, keel, dihedral = 0] = profile(stations, u);
  const lateral = Math.cos(angle);
  const vertical = Math.sin(angle);
  const roundness = stations === HULL ? .22 + .78 * Math.pow(Math.abs(vertical), 3.6) : 1;
  return V(xOrigin + width * lateral,
    mid + Math.pow(Math.abs(lateral), 2.4) * dihedral + vertical * roundness * (vertical > 0 ? dorsal : keel), z);
}

// The windward strip follows the actual wingbody stations. Its inner edge
// intersects the hull and the outer edge rolls back into the slipstream.
export function createSkiffCompressionLayer(power) {
  const stepCount=96, sections=12;
  const vertices=[], uv=[], indices=[];
  const bow=t=>{
    const p=airfoilPoint(HULL,Math.abs(t)*8.2/(HULL.length-1),0);
    p.x*=Math.sign(t);
    return p;
  };
  for(let i=0;i<=stepCount;i++) {
    const t=2*i/stepCount-1;
    const p=bow(t);
    const d=bow(Math.min(1,t+.015)).sub(bow(Math.max(-1,t-.015))).normalize();
    for(let j=0;j<=sections;j++) {
      const v=j/sections;
      const r=-.085+.83*v;
      vertices.push(p.x+r*d.z,p.y-.095+.125*Math.sin(v*Math.PI)-.21*v*v,
        p.z-r*d.x+.17*v*v);
      uv.push(t,v);
      if(i && j) {
        const a=i*(sections+1)+j, b=a-sections-1;
        indices.push(b-1,a-1,b,b,a-1,a);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms:{ power }, side:THREE.DoubleSide, transparent:true, depthWrite:false, toneMapped:false,
    vertexShader:`varying vec2 edge;
      void main(){
        edge=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 edge;
      uniform float power;
      void main(){
        float t=abs(edge.x);
        float u=edge.y;
        float hot=exp(-pow(abs(u-.29)*8.,2.));
        float flux=(.68+.32*exp(-t*6.))*(1.-smoothstep(.84,1.,t));
        float a=smoothstep(.02,.26,u)*(1.-smoothstep(.25,.96,u));
        vec3 col=mix(vec3(.98,.145,.028),vec3(1.,.74,.33),hot);
        gl_FragColor=vec4(col,min(.97,2.42*power*flux*a));
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass=true;
  const layer=new THREE.Mesh(geometry,material);
  layer.name='Windward shock layer';
  return layer;
}

// All rounds advance counterclockwise looking down the path. A single mesh carries
// both wing tips, upper and lower skin, plus end caps.
function closedSweep(segments, sides, at, region = () => 0) {
  const positions = [];
  const faces = [[], []];
  const roundVertices = (segments + 1) * sides;
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j < sides; j++) positions.push(...at(i / segments, j / sides * TAU).toArray());
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + (j + 1) % sides;
      const c = b + sides;
      const d = a + sides;
      faces[region(j)].push(a, b, c, a, c, d);
    }
  }
  for (const [index, end] of [[0, 0], [roundVertices - sides, 1]]) {
    const center = V(0, 0, 0);
    for (let j = 0; j < sides; j++) center.add(at(end, j / sides * TAU));
    const cap = positions.length / 3;
    positions.push(...center.divideScalar(sides).toArray());
    for (let j = 0; j < sides; j++) {
      const a = index + j;
      const b = index + (j + 1) % sides;
      faces[0].push(cap, end ? a : b, end ? b : a);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces.flat());
  if (faces[1].length) {
    geometry.addGroup(0, faces[0].length, 0);
    geometry.addGroup(faces[0].length, faces[1].length, 1);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function addMesh(group, geometry, material, name) {
  const model = new THREE.Mesh(geometry, material);
  model.name = name;
  model.castShadow = true;
  model.receiveShadow = true;
  group.add(model);
  return model;
}

function piping(group, points, radius, material, name) {
  const path = new THREE.CatmullRomCurve3(points);
  return addMesh(group, new THREE.TubeGeometry(path, points.length * 2, radius, 6, false), material, name);
}

function hullTrim(stations, side, start, end, angleAt) {
  return Array.from({ length: 36 }, (_, i) => {
    const t = i / 35;
    const angle = angleAt(t);
    const p = airfoilPoint(stations, THREE.MathUtils.lerp(start, end, t), side === 1 ? angle : Math.PI - angle);
    p.y += .012;
    return p;
  });
}

function petalFrame(index, layer, t) {
  const phase = Math.PI / 2 + index * TAU / 3;
  const centerAt = (u) => {
    const wave = Math.sin(Math.PI * u);
    const radius = .59 + .79 * Math.pow(Math.max(0, wave), .84) + .079 * u + layer * .17;
    const theta = phase - .83 + 1.74 * u + layer * .105;
    const x = radius * 1.37 * Math.cos(theta);
    const y = radius * .70 * Math.sin(theta);
    return V(x, CORE_Y + y, CORE_Z - .88 * y + .32 * (u - .5) - layer * .21);
  };
  const center = centerAt(t);
  const tangent = centerAt(t + .001).sub(centerAt(t - .001)).normalize();
  const radial = V(center.x / 1.37, (center.y - CORE_Y) / .70, -.54 * (center.y - CORE_Y));
  const twist = .53 * Math.sin(TAU * t - .42) + layer * .15;
  const across = radial.addScaledVector(tangent, -radial.dot(tangent)).normalize().applyAxisAngle(tangent, twist);
  const normal = tangent.clone().cross(across).normalize();
  const taper = Math.pow(Math.sin(Math.PI * t), .61);
  return {
    center, across, normal,
    width: .021 + (layer ? .119 : .237) * taper,
    thickness: .010 + (layer ? .027 : .049) * taper,
  };
}

function addCrown(root, pearl, coldPearl, gold, goldShadow) {
  for (let i = 0; i < 3; i++) {
    for (let layer = 0; layer < 2; layer++) {
      const frames = Array.from({ length: 49 }, (_, j) => petalFrame(i, layer, j / 48));
      const geometry = closedSweep(48, 12, (t, angle) => {
        const { center, across, normal, width, thickness } = frames[Math.round(t * 48)];
        return center.clone().addScaledVector(across, width * Math.cos(angle))
          .addScaledVector(normal, thickness * Math.sin(angle));
      });
      addMesh(root, geometry, layer ? coldPearl : pearl, `ElysanthemPetal${i + 1}Layer${layer + 1}`);
      for (const edge of [-1, 1]) {
        const points = frames.filter((_, j) => j % 2 === 0).map(({ center, across, width }) =>
          center.clone().addScaledVector(across, edge * width * .99));
        piping(root, points, layer ? .011 : .018, layer ? goldShadow : gold, 'CrownChampagneEdge');
      }
    }
  }
}

// A quieter, aerospace-grade surface treatment. The former crown petals and
// tail rings read like jewelry from the chase camera. These flush lines keep
// the ELYSANTHEM language while preserving the silhouette and the cockpit.
function addStreamlinedPattern(root, gold, goldShadow) {
  for (const side of [-1, 1]) {
    piping(root, [
      V(side * .16, .255, -2.92), V(side * .22, .278, -2.18),
      V(side * .34, .302, -.98), V(side * .61, .303, .32),
      V(side * 1.02, .262, 1.52), V(side * 1.42, .208, 2.42),
    ], .010, gold, 'FlushStreamlinePattern');
    piping(root, [
      V(side * .36, .224, -1.76), V(side * .62, .235, -.62),
      V(side * 1.18, .214, .63), V(side * 1.70, .162, 1.72),
    ], .006, goldShadow, 'FlushStreamlineShadow');
  }
}

function starGeometry() {
  const positions = [];
  const colors = [];
  const bright = new THREE.Color('#d3ffff');
  const teal = new THREE.Color('#29c8fc');
  const deep = new THREE.Color('#113f9b');
  const colorFor = (p) => p.length() < .37 ? deep : (Math.abs(p.x * p.y * p.z) > .015 ? bright : teal);
  const triangle = (a, b, c, brightness) => {
    for (const p of [a, b, c]) {
      positions.push(...p.toArray());
      colors.push(...colorFor(p).clone().multiplyScalar(brightness).toArray());
    }
  };
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const axes = [V(.51 * x, 0, 0), V(0, .51 * y, 0), V(0, 0, .51 * z)];
    if (x * y * z < 0) [axes[1], axes[2]] = [axes[2], axes[1]];
    const direction = V(x, y, z).normalize();
    const peak = direction.clone().multiplyScalar(.63);
    const facets = axes.map((p) => p.clone().lerp(direction.clone().multiplyScalar(.17), .53));
    for (let side = 0; side < 3; side++) {
      const next = (side + 1) % 3;
      triangle(axes[side], axes[next], facets[next], .85 - side * .10);
      triangle(axes[side], facets[next], facets[side], .85 - side * .10);
      triangle(facets[side], facets[next], peak, 1.25 - side * .27);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const NACELLE = [
  [.72, .026, -.015, .025, .019],
  [1.05, .173, -.02, .126, .121],
  [1.47, .283, -.058, .217, .210],
  [1.98, .324, -.047, .263, .245],
  [2.51, .305, -.028, .271, .237],
  [2.97, .293, -.013, .270, .238],
  [3.28, .285, -.012, .248, .226],
  [3.40, .224, -.010, .190, .175],
];

// Smooth, station-based aircraft hulls used by the two independent flight craft.
const NIGHT_HULL = [
  [-3.9,.018,.15,.02,.02,0],[-3.35,.12,.14,.08,.06,0],[-2.5,.24,.12,.14,.11,.01],
  [-1.5,.36,.1,.20,.16,.02],[-.35,.58,.08,.25,.18,.03],[.55,1.55,.06,.27,.20,.12],
  [1.1,2.45,.05,.22,.18,.24],[1.65,2.0,.04,.18,.15,.18],[2.35,.9,.06,.15,.12,.08],[2.7,.02,.08,.03,.03,0],
];
const SOLAR_HULL = [
  [-3.0,.02,.18,.02,.02,0],[-2.55,.18,.16,.10,.08,0],[-1.7,.37,.13,.20,.14,.02],
  [-.6,.61,.11,.28,.19,.06],[.35,1.1,.10,.31,.21,.10],[1.05,1.52,.09,.28,.20,.12],
  [1.65,1.32,.08,.23,.17,.08],[2.28,.65,.10,.16,.13,.03],[2.62,.02,.12,.03,.03,0],
];

function makeFlightVariant(id, mats) {
  const group = new THREE.Group(); group.name = id === 'nightwing' ? 'NightwingInterceptor' : 'SolarisSunGlider';
  const isNight = id === 'nightwing';
  const hull = isNight ? NIGHT_HULL : SOLAR_HULL;
  const bodyMat = isNight ? mats.night : mats.pearl;
  addMesh(group, closedSweep(64,64,(t,a)=>airfoilPoint(hull,t,a)), bodyMat, `${id}ContinuousHull`);
  // recessed cockpit, embedded close to the spine
  const canopy = isNight ? [[-2.72,.01,.27,.02,.04],[-2.34,.16,.30,.09,.08],[-1.76,.24,.32,.14,.12],[-1.1,.22,.30,.12,.1],[-.72,.01,.25,.02,.03]]
    : [[-2.18,.01,.29,.02,.04],[-1.82,.18,.32,.10,.08],[-1.25,.27,.34,.16,.12],[-.62,.22,.31,.12,.1],[-.3,.01,.26,.02,.03]];
  addMesh(group, closedSweep(28,32,(t,a)=>airfoilPoint(canopy,t,a)), mats.glass, `${id}InsetCanopy`);
  const wingTip = [0,0,0];
  for(const side of [-1,1]) {
    piping(group,hullTrim(hull,side,.17,.9,t=>1.1-.34*Math.sin(t*Math.PI)),.023,mats.gold,'DorsalSpine');
    piping(group,hullTrim(hull,side,.39,.88,t=>1.32+.18*t),.017,isNight?mats.cyan:mats.dark,'DriveChannel');
  }
  if (isNight) {
    for (const s of [-1,1]) {
      // swept triangular wing planform represented by a lofted airfoil, plus canted twin tails
      const wing = [[-.95,.06,.08,.05,.04,0],[-.5,.38,.06,.08,.05,.03],[.15,1.05,.04,.10,.06,.08],[.9,1.72,.03,.08,.05,.15],[1.18,.04,.04,.02,.02,0]];
      addMesh(group, closedSweep(28,24,(t,a)=>airfoilPoint(wing,t,a,s*.56)), mats.night, 'NightwingSweptDelta');
      const fin = [[1.03,.012,.18,.02,.02,0],[1.62,.045,.32,.23,.17,0],[2.24,.055,.52,.38,.39,0],[2.48,.022,.19,.02,.02,0]];
      addMesh(group, closedSweep(18,20,(t,a)=>{
        const point=airfoilPoint(fin,t,a,s*.58);
        point.x+=s*.38*point.y;
        return point;
      }), mats.night, 'NightwingCantedTail');
      piping(group,hullTrim(hull,s,.26,.76,t=>.22+.13*t),.032,mats.cyan,'NightwingChine');
      const pod=[[.08,.036,.14,.025,.03],[.9,.23,.185,.19,.14],[2.3,.29,.15,.23,.25],[2.7,.205,.11,.195,.19]];
      addMesh(group,closedSweep(22,24,(t,a)=>airfoilPoint(pod,t,a,s*.56)),mats.dark,'InterceptorDrive');
      const aft=[[-.15,.16,.12,.06,.05,.02],[.45,.32,.19,.14,.11,.06],[1.2,.46,.26,.21,.16,.12],[2.05,.39,.23,.2,.15,.16],[2.56,.13,.11,.08,.06,.06]];
      addMesh(group,closedSweep(28,20,(t,a)=>airfoilPoint(aft,t,a,s*.56)),mats.dark,'NightwingAftLoadFairing');
      driveArc(group,aft,s,.56,mats.channels,'NightwingAftArc');
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(.142,.17,.15,24),mats.cyan);
      nozzle.rotation.x=Math.PI/2; nozzle.position.set(s*.56,.11,2.693); nozzle.name='NightwingCyanNozzle'; group.add(nozzle);
    }
    wingTip.splice(0,3,2.43,.29,1.1);
  } else {
    for (const s of [-1,1]) {
      // broad swept solar sail with segmented dark photovoltaic tiles and gold edge piping
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(.13,.19,.63,24), mats.dark);
      engine.rotation.x=Math.PI/2;
      engine.position.set(s*.47,.08,2.16);
      group.add(engine);
      const iris = new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.04,24), mats.cyan);
      iris.rotation.x=Math.PI/2;
      iris.position.set(s*.47,.08,2.48);
      group.add(iris);
      const aft=[[-.18,.14,.11,.05,.04,.02],[.4,.32,.19,.14,.11,.06],[1.16,.47,.27,.21,.16,.12],[2.04,.4,.23,.2,.15,.16],[2.56,.13,.1,.08,.06,.06]];
      addMesh(group,closedSweep(28,20,(t,a)=>airfoilPoint(aft,t,a,s*.49)),mats.dark,'SolarisAftLoadFairing');
      driveArc(group,aft,s,.49,mats.channels,'SolarisAftArc');
      const sail = [[-.8,.10,.04,.04,.03,.02],[-.35,.60,.03,.055,.04,.08],[.32,1.20,.02,.06,.04,.14],[1.02,2.04,.01,.05,.035,.2],[1.42,.03,.02,.02,.02,0]];
      addMesh(group, closedSweep(34,20,(t,a)=>airfoilPoint(sail,t,a,s*.76)), mats.dark, 'SolarisPhotovoltaicSail');
      for(let k=0;k<5;k++) {
        const seam=Array.from({length:20},(_,i)=>{
          const a=.08+k*.11;
          const p=airfoilPoint(sail,.19+.69*i/19,s>0?a:Math.PI-a,s*.76);
          p.y+=.008;
          return p;
        });
        piping(group,seam,k===0?.026:.012,mats.gold,'SolarisSailRim');
      }
    }
    wingTip.splice(0,3,2.78,.21,1.02);
  }
  group.userData.wingTip=wingTip;
  return group;
}

// Geometry references for related surface models. Keep the flight assembly intact.
export { closedSweep as skiffSweep, starGeometry as skiffStar };
export function skiffPetalFrame(index, layer, t) {
  const f = petalFrame(index, layer, t);
  f.center.y -= CORE_Y;
  f.center.z -= CORE_Z;
  return f;
}

// Separate instances keep disposal and runtime lighting independent across models.
// 严格对齐新版双弧星港（Twin-Arc Starport）四色材质规范（冷珠白陶瓷 / 深海蓝玻璃 / 高光香槟细金 / 暖琥珀微灯）
export function createSkiffFinishes() {
  const pearl = new THREE.MeshPhysicalMaterial({
    color: ELYSANTHEM_PALETTE.pearlColor,
    emissive: ELYSANTHEM_PALETTE.pearlEmissive,
    emissiveIntensity: 0.24,
    roughness: 0.24,
    metalness: 0.14,
    clearcoat: 0.68,
    clearcoatRoughness: 0.14,
  });
  const coldPearl = new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.coldPearlColor,
    emissive: '#1e3450',
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.22,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.goldColor,
    emissive: ELYSANTHEM_PALETTE.goldEmissive,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.82,
  });
  const goldShadow = new THREE.MeshStandardMaterial({
    color: '#c47f34',
    emissive: '#311806',
    emissiveIntensity: 0.24,
    roughness: 0.26,
    metalness: 0.78,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.subframeColor,
    roughness: 0.28,
    metalness: 0.44,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: ELYSANTHEM_PALETTE.azureGlassColor,
    emissive: ELYSANTHEM_PALETTE.azureGlassEmissive,
    emissiveIntensity: 0.42,
    roughness: 0.11,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const cyan = new THREE.MeshBasicMaterial({ color: ELYSANTHEM_PALETTE.guideCyanColor, toneMapped: false });
  const warm = new THREE.MeshBasicMaterial({ color: ELYSANTHEM_PALETTE.warmWindowColor, toneMapped: false });
  const hot = new THREE.MeshBasicMaterial({ color: '#d8fcff', toneMapped: false });
  return { pearl, coldPearl, gold, goldShadow, dark, glass, cyan, warm, hot };
}

// Three unchanged contact centres; only the exposed load path is remodelled.
// The blade takes its broad side/narrow lip from the carrier, but terminates
// at a replaceable wide shoe, not at a floating ring.
function addLandingSupports(gear, pearl, coldPearl, gold, dark) {
  const outerFace = closedSweep(12, 12, (t, a) => {
    const spread = Math.sin(Math.PI * t);
    return V(.057 + .084 * spread + (.073 + .040 * spread) * Math.cos(a),
      -.510 + .477 * t, .080 * (1 - t) - (.047 + .026 * spread) * Math.sin(a));
  });
  const shoe = closedSweep(24, 16, (t, a) => {
    const taper = Math.sin(Math.PI * t) ** .62;
    const edgeLift = .018 * (2 * t - 1) ** 4;
    return V((.027 + .170 * taper) * Math.cos(a),
      edgeLift + .043 * taper * Math.sin(a), -.314 + .628 * t);
  }, (j) => j >= 8 ? 1 : 0);

  for (const [x, z, yaw] of [[-.98, 1.35, Math.PI], [.98, 1.35, 0], [0, -2.38, Math.PI / 2]]) {
    // Matte visible piston, behind a wide pearl flexure instead of a second glowing tube.
    const leg = addMesh(gear, new THREE.CylinderGeometry(.066, .045, .415, 10), dark, 'LandingStrut');
    leg.position.set(x, -.319, z);
    const collar = addMesh(gear, new THREE.CylinderGeometry(.071, .060, .075, 12), gold, 'LandingStrutCollar');
    collar.position.set(x, -.453, z);
    const blade = addMesh(gear, outerFace, pearl, 'LandingSupportRibbon');
    blade.position.set(x, 0, z);
    blade.rotation.y = yaw;
    const foot = addMesh(gear, shoe, [coldPearl, dark], 'LandingContactPad');
    foot.position.set(x, -.537, z);
  }
}

// Keep the luminous seam on the fairing, even as its section tapers.
function driveArc(group,stations,side,offset,channels,name) {
  const path=hullTrim(stations,side,.09,.965,t=>.72+.58*t);
  for(const point of path)point.x+=side*offset;
  piping(group,path,.042,channels[side>0?1:0],name);
}

// A load-bearing spine folds up from each drive pod into a swept rudder.
// The outer inlays use the same curved surface as the pearl wing.
function addPearlDorsal(group,side,frame,gold,channels) {
  const spine=[[-1.46,.035,.37,.04,.055],[-.55,.19,.38,.17,.13],
    [.54,.31,.38,.26,.21],[1.57,.39,.31,.31,.22],[2.46,.355,.24,.27,.19],
    [3.15,.252,.112,.164,.12],[3.38,.18,.08,.12,.1]];
  const point=(t,a)=>{
    const p=airfoilPoint(spine,t,a);
    p.x+=side*(.74+.77*THREE.MathUtils.smoothstep(t,0,.82));
    return p;
  };
  addMesh(group,closedSweep(32,18,point),frame,'PearlDriveSpine');
  const channel=channels[side>0?1:0];
  piping(group,Array.from({length:29},(_,i)=>point(.08+.9*i/28,side>0?1.02:Math.PI-1.02)),
    .053,channel,'PearlDriveSeam');
  const blade=[[.46,.024,.42,.026,.034],[1.12,.085,.5,.17,.17],
    [2.1,.091,.72,.41,.39],[2.74,.041,.92,.36,.36],[2.94,.013,1.23,.033,.04]];
  const swept=(t,a)=>{
    const p=airfoilPoint(blade,t,a);
    p.x+=side*(1.10+.64*(p.y-.4)+.29*t);
    return p;
  };
  addMesh(group,closedSweep(24,12,swept, j=>j>=2&&j<5?1:0),[frame,gold],'PearlRudder');
  piping(group,Array.from({length:19},(_,i)=>swept(.26+.72*i/18,Math.PI/2)),
    .036,channel,'PearlRudderLight');
  const inlay=(t,a)=>{
    const u=.35+.44*t;
    const angle=.99-.76*Math.sin(t*2.18)+Math.cos(a)*(.012+.148*Math.sin(t*Math.PI));
    const p=airfoilPoint(HULL,u,side>0?angle:Math.PI-angle);
    p.y+=.012+.035*Math.sin(a);
    return p;
  };
  addMesh(group,closedSweep(40,12,inlay),frame,'SweptWingInlay');
  piping(group,Array.from({length:28},(_,i)=>inlay(.11+.84*i/27,Math.PI/2)),
    .028,gold,'WingInlayEdge');
}

export function createElysanthemSkiff(detail = 'full', billboardGlow) {
  const root = new THREE.Group();
  root.name = 'ElysanthemDescentSkiff';
  const { pearl, coldPearl, gold, goldShadow, dark, glass, cyan, hot } = createSkiffFinishes();
  const channels=[cyan.clone(),cyan.clone()];

  const hull = closedSweep(70, 72, (t, angle) => airfoilPoint(HULL, t, angle),
    (j) => (j >= 40 && j < 68 ? 1 : 0));
  addMesh(root, hull, [pearl, coldPearl], 'ContinuousPearlWingbody');
  addMesh(root, closedSweep(42, 40, (t, angle) => airfoilPoint(CANOPY, t, angle)), glass, 'InsetPanoramicCanopy');

  for (const side of [-1, 1]) {
    addPearlDorsal(root,side,dark,gold,channels);
    piping(root, hullTrim(HULL, side, .045, .94, (t) => .82 - .59 * Math.sin(Math.PI * t)), .020, gold,
      'ChampagneWingFillet');
    // A narrow shadow keel separates the pearl underside from bright sky and
    // water reflections, keeping the continuous wing silhouette readable in
    // chase view without changing the signature gold upper fillet.
    piping(root, hullTrim(HULL, side, .20, .86, (t) => -.12 - .16 * Math.sin(Math.PI * t)), .028, dark,
      'ShadowKeelEdge');
    piping(root, hullTrim(HULL, side, .32, .78, (t) => .095 + .12 * Math.sin(Math.PI * t)), .010, goldShadow,
      'WingtipEtch');
    piping(root, hullTrim(CANOPY, side, .045, .96, () => .32), .017, gold,
      'CockpitFlushBezel');

    const x = 1.51 * side;
    addMesh(root, closedSweep(30, 32, (t, angle) => airfoilPoint(NACELLE, t, angle, x)),
      pearl, 'IntegratedDriveNacelle');
    const profile = [[.15, .10], [.202, .10], [.245, .045], [.257, -.064], [.225, -.116], [.163, -.106], [.15, .10]];
    const nozzle = addMesh(root, new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 28),
      dark, 'RecessedIonNozzle');
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(x, -.009, 3.423);
    const emitter = addMesh(root, new THREE.CylinderGeometry(.092, .118, .018, 20), cyan, 'IonNozzleEmitter');
    emitter.rotation.x = Math.PI / 2;
    emitter.position.set(x, -.009, 3.485);
    piping(root, [
      V(side * 1.76, .19, 2.65), V(side * 1.52, .30, 2.49), V(side * 1.25, .43, 2.29),
      V(side * 1.06, .54, 2.18), V(side * .97, .61, 2.22),
    ], .088, pearl, 'CrownWingRootBrace');
  }

  addStreamlinedPattern(root, gold, goldShadow);
  const baseModel = new THREE.Group(); baseModel.name='ElysanthemPearlDescentCraft';
  for (const child of [...root.children]) baseModel.add(child);
  root.add(baseModel);
  const nightMat = new THREE.MeshPhysicalMaterial({color:'#1d355e', emissive:'#0d2144', emissiveIntensity:.36, roughness:.29, metalness:.36, clearcoat:.8});
  const nightwing = makeFlightVariant('nightwing',{night:nightMat,pearl,gold,dark,glass,cyan,channels});
  const solaris = makeFlightVariant('solaris',{night:nightMat,pearl,gold,dark,glass,cyan,channels});
  root.add(nightwing,solaris);
  const heart = new THREE.Group();
  heart.name = 'SuspendedCyanStarHeart';
  heart.position.set(0, .34, .34);
  root.add(heart);
  const crystal = new THREE.Mesh(starGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  crystal.scale.setScalar(.34);
  crystal.name = 'MultiAxisCrystalCore';
  heart.add(crystal);

  const gear = new THREE.Group();
  gear.name = 'LandingGear';
  root.add(gear);
  addLandingSupports(gear, pearl, coldPearl, gold, dark);

  const engines = [];
  let coreHalo;
  let activeSpacePalette = ATLAS_SPACE_PALETTE;
  const flightLoadBase = new THREE.Color();
  const flightLoadHot = new THREE.Color();
  if (typeof billboardGlow === 'function') {
    for (const side of [-1, 1]) {
      const exhaust = billboardGlow('#63d5ff', .94, .82, .72);
      exhaust.position.set(side * 1.51, -.009, 3.55);
      exhaust.name = 'SkiffIonExhaust';
      root.add(exhaust);
      engines.push(exhaust);
    }
    coreHalo = billboardGlow('#2ba8ff', 1.38, 1.38, .72);
    coreHalo.position.set(0, .34, .34);
    coreHalo.name = 'CyanStarBloom';
    root.add(coreHalo);
  }

  root.userData.engines = engines;
  root.userData.channels = channels;
  root.userData.variant = 'elysanthem';
  root.userData.shipId = 'elysanthem';
  root.userData.flightProfile = 'elysanthem';
  root.userData.setSpacePalette = (palette = ATLAS_SPACE_PALETTE) => {
    const setGlow = (node, color) => {
      if (node?.material?.color?.set) node.material.color.set(color);
      else node?.material?.uniforms?.uColor?.value?.set?.(color);
    };
    pearl.color.set(palette.hull || ATLAS_SPACE_PALETTE.hull);
    coldPearl.color.set(palette.hullShadow || ATLAS_SPACE_PALETTE.hullShadow);
    gold.color.set(palette.edge || ATLAS_SPACE_PALETTE.edge);
    goldShadow.color.set(palette.edgeShadow || ATLAS_SPACE_PALETTE.edgeShadow);
    dark.color.set(palette.hullShadow || ATLAS_SPACE_PALETTE.hullShadow);
    glass.color.set(palette.glass || ATLAS_SPACE_PALETTE.glass);
    cyan.color.set(palette.energy || ATLAS_SPACE_PALETTE.energy);
    hot.color.set(palette.energyHot || ATLAS_SPACE_PALETTE.energyHot);
    activeSpacePalette = palette;
    for (const engine of engines) setGlow(engine, palette.energy || ATLAS_SPACE_PALETTE.energy);
    setGlow(coreHalo, palette.energyDeep || palette.energy || ATLAS_SPACE_PALETTE.energyDeep);
    root.userData.spacePalette = palette;
    return palette;
  };
  root.userData.setVariant = (variant = 'elysanthem') => {
    const id = ['elysanthem','nightwing','solaris'].includes(variant) ? variant : 'elysanthem';
    if (root.userData.wingTip && root.userData.variant===id) return id;
    const sets = {
      elysanthem: [ELYSANTHEM_PALETTE.pearlColor,ELYSANTHEM_PALETTE.coldPearlColor,
        ELYSANTHEM_PALETTE.goldColor,0xc47f34,ELYSANTHEM_PALETTE.subframeColor,ELYSANTHEM_PALETTE.azureGlassColor],
      nightwing: ['#dceeff','#233c65','#6ce8ff','#2e8db8','#0a162b','#0d6da7'],
      solaris: ['#fff4dd','#d6a064','#ffd269','#a85232','#193152','#145a77'],
    };
    const [pearlColor,coldColor,goldColor,shadowColor,darkColor,glassColor]=sets[id];
    pearl.color.set(pearlColor); coldPearl.color.set(coldColor); gold.color.set(goldColor);
    goldShadow.color.set(shadowColor); dark.color.set(darkColor); glass.color.set(glassColor);
    baseModel.visible = id === 'elysanthem';
    nightwing.visible = id === 'nightwing';
    solaris.visible = id === 'solaris';
    root.userData.flightProfile = id;
    root.userData.variant=id;
    root.userData.shipId=id;
    root.userData.wingTip=(id==='elysanthem' ? [3.92,.43,1.02] : id==='nightwing' ? nightwing.userData.wingTip : solaris.userData.wingTip).slice();
    const jet=id==='nightwing' ? [.56,.11,2.81] : id==='solaris' ? [.47,.08,2.51] : [1.51,-.009,3.55];
    for (const engine of engines) engine.position.set(Math.sign(engine.position.x)*jet[0],jet[1],jet[2]);
    gear.scale.x=baseModel.visible ? 1 : .53;
    gear.scale.z=baseModel.visible ? 1 : .74;
    heart.visible=baseModel.visible;
    if (coreHalo) coreHalo.visible=baseModel.visible;
    root.userData.setFlightLoad?.(0,0);
    // Preserve the shared space palette after the silhouette-specific setup.
    // Geometry remains the differentiator between the three flight hulls.
    if (root.userData.spacePalette) root.userData.setSpacePalette(root.userData.spacePalette);
    return id;
  };
  root.userData.setVariant('elysanthem');
  root.userData.setSpacePalette(ATLAS_SPACE_PALETTE);
  root.userData.setDetail = (nextDetail) => { gear.visible = nextDetail === 'full'; };
  root.userData.setFlightLoad = (boost = 0, signedTurn = 0) => {
    const power = THREE.MathUtils.clamp(Number.isFinite(boost) ? boost : 0, 0, 1);
    const turn = THREE.MathUtils.clamp(Number.isFinite(signedTurn) ? signedTurn : 0, -1, 1);
    const amber=solaris.visible;
    flightLoadBase.set(amber ? (activeSpacePalette.warmLight || activeSpacePalette.edge) : activeSpacePalette.energy);
    flightLoadHot.set(activeSpacePalette.energyHot || activeSpacePalette.energy);
    for(let i=0;i<2;i++){
      const intensity=.53*power+.45*Math.max(0,i?turn:-turn);
      channels[i].color.copy(flightLoadBase)
        .lerp(flightLoadHot,intensity).multiplyScalar(.72+1.28*intensity);
    }
  };
  root.userData.setFlightLoad(0, 0);
  root.userData.setDetail(detail);
  root.userData.animate = (timeSeconds, throttle01 = 0, reduced = false) => {
    const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;
    const pulse = Math.sin(t * 2.2);
    const thrust = THREE.MathUtils.clamp(throttle01, 0, 1);
    heart.rotation.set(.16 + Math.sin(t * .42) * .12, .34 + t * (reduced ? .24 : .61), t * .12);
    heart.scale.setScalar(1 + pulse * (reduced ? .01 : .025));
    if (coreHalo) coreHalo.material.uniforms.uOpacity.value = .63 + pulse * (reduced ? .04 : .13);
    for (const exhaust of engines) exhaust.material.uniforms.uOpacity.value = .36 + thrust * .62;
  };
  return root;
}
