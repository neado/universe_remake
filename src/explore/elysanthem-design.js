// Linear glTF factors from the twin-arc port. Hex values would apply sRGB
// decoding to the Blender factors a second time.
import * as THREE from 'three';

const finishes = {
  PearlSilk:  [[.86, .90, .96], [.29, .249, .19], .14, .24],
  AzureGlass: [[.012, .046, .095], [.025, .115, .23], .23, .12],
  GoldFrame:  [[.93, .59, .23], [.24, .12, .034], .82, .24],
  CoreGlow:   [[.95, .69, .36], [1, .68, .34], .16, .22],
};

export const portColor = key => new THREE.Color(...finishes[key][0]);

// Match the bounded studio grazing light on the twin-arc port even on the unlit side of a star.
function pearlEdge(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    float silk = smoothstep(0.46, 0.84, diffuseColor.b);
    vec3 eV = normalize(vViewPosition);
    vec3 eR = reflect(-eV, normal);
    float rim = 1.0 - abs(dot(eV, normal));
    float edge = dot(abs(normal), vec3(0.34, 0.42, 0.24));
    float studioBand = 1.0 - smoothstep(0.0, 0.16, abs(dot(eR, normalize(vec3(-0.24, 0.66, 0.71))) - 0.62));
    float glint = pow(max(0.0, dot(eR, normalize(vec3(-0.68, 0.36, 0.54)))), 28.0);
    vec3 added = silk * (
      vec3(0.16, 0.13, 0.09)
      + vec3(0.42, 0.38, 0.30) * studioBand * 0.48
      + vec3(0.94, 0.78, 0.52) * (rim * rim * (0.48 + edge * 0.65) + glint * 0.44)
    );
    totalEmissiveRadiance += added * max(vec3(0.0), 1.0 - totalEmissiveRadiance * 0.62);
  `);
}

function goldEdge(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    vec3 gV = normalize(vViewPosition);
    vec3 gR = reflect(-gV, normal);
    float gRim = pow(1.0 - clamp(abs(dot(gV, normal)), 0.0, 1.0), 2.0);
    float gGlint = pow(max(0.0, dot(gR, normalize(vec3(-0.62, 0.42, 0.66)))), 22.0);
    totalEmissiveRadiance += vec3(0.96, 0.74, 0.40) * (gGlint * 0.52 + gRim * 0.26);
  `);
}

function glassEdge(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    vec3 aV = normalize(vViewPosition);
    vec3 aR = reflect(-aV, normal);
    float aFres = pow(1.0 - clamp(abs(dot(aV, normal)), 0.0, 1.0), 2.6);
    float aSpec = pow(max(0.0, dot(aR, normalize(vec3(-0.55, 0.52, 0.65)))), 36.0);
    totalEmissiveRadiance += vec3(0.12, 0.44, 0.82) * aFres * 0.42 + vec3(0.58, 0.84, 1.0) * aSpec * 0.38;
  `);
}

function finish(material, key) {
  const [color, emission, metalness, roughness] = finishes[key];
  material.color.fromArray(color);
  material.emissive.fromArray(emission);
  material.emissiveIntensity = 1;
  material.metalness = metalness;
  material.roughness = roughness;
  material.envMapIntensity = 1.45;
  if (key === 'PearlSilk') {
    material.onBeforeCompile = pearlEdge;
    material.customProgramCacheKey = () => 'Elysanthem_Port_PearlSilk_v2';
  } else if (key === 'GoldFrame') {
    material.onBeforeCompile = goldEdge;
    material.customProgramCacheKey = () => 'Elysanthem_Port_GoldFrame_v2';
  } else if (key === 'AzureGlass') {
    material.onBeforeCompile = glassEdge;
    material.customProgramCacheKey = () => 'Elysanthem_Port_AzureGlass_v2';
  }
  return material;
}

export function portMaterial(key) {
  return finish(new THREE.MeshStandardMaterial({ name: key }), key);
}

// Only service craft and research stations opt in. Keep the carrier, gate,
// inhabited ring and spaceport on their own material and animation paths.
export function finishServiceModel(root) {
  const materials = new Set();
  const ornaments = [];
  let meshCount = 0;
  root.traverse(node => {
    if (!node.isMesh) return;
    if (/^(Shuttle_Orb|Shuttle_MicroCore|Tug_AftCore|Frigate_Core)_GoldFrame$/.test(node.name)) {
      ornaments.push(node);
      return;
    }
    meshCount++;
    for (const mat of [].concat(node.material)) {
      const key = Object.keys(finishes).find(k => mat.name.includes(k));
      if (!key) continue;
      finish(mat, key);
      materials.add(key);
    }
  });
  // The fine gold wire cages are separate GLB nodes. Keep their light sources.
  for (const ornament of ornaments) ornament.removeFromParent();
  return { meshCount, materials: [...materials] };
}

// Swept lens with a continuous inner collector. Three finishes, one indexed
// draw per arc, no overlaid coplanar strips or individual panel meshes.
export function collectorArc(radius, span, width, depth, steps = 160) {
  const position = [], color = [], indices = [];
  const section = [
    [1, 0, 'PearlSilk'], [.74, .76, 'PearlSilk'], [.3, 1, 'PearlSilk'],
    [-.69, .86, 'PearlSilk'], [-.73, .82, 'GoldFrame'], [-.77, .77, 'GoldFrame'],
    [-.81, .72, 'AzureGlass'], [-1, 0, 'AzureGlass'], [-.81, -.72, 'AzureGlass'],
    [-.77, -.77, 'GoldFrame'], [-.73, -.82, 'GoldFrame'], [-.69, -.86, 'PearlSilk'],
    [.3, -1, 'PearlSilk'], [.74, -.76, 'PearlSilk'],
  ];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = t * span;
    const taper = Math.sin(Math.PI * t) ** .56;
    for (const [x, z, key] of section) {
      const r = radius + width * x * taper;
      position.push(r * Math.cos(a), r * Math.sin(a), depth * z * taper);
      color.push(...finishes[key][0]);
    }
    if (!i) continue;
    const n = section.length, start = (i - 1) * n;
    for (let j = 0; j < n; j++) {
      const a = start + j, b = start + (j + 1) % n;
      if (i > 1) indices.push(a, a+n, b);
      if (i < steps) indices.push(a+n, b+n, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function collectorMaterial() {
  const material = new THREE.MeshStandardMaterial({
    name: 'PearlSilk_AzureGlass_GoldFrame', vertexColors: true,
    emissive: new THREE.Color(.10, .084, .067), roughness: .24,
    metalness: .14, envMapIntensity: 1.45,
  });
  material.onBeforeCompile = pearlEdge;
  return material;
}

// Lightweight, self-contained launch model for the GLB loading and error paths.
// Local forward is -Z. The hull and canopy have a shared, tapered waterline.
export function createShuttleFallback() {
  const group = new THREE.Group();
  group.name = 'Shuttle_TwinArc_Fallback';
  const pearl = portMaterial('PearlSilk');
  const profile = Array.from({ length: 25 }, (_, i) => {
    const u = i / 24;
    return new THREE.Vector2(.53 * Math.sin(Math.PI * u) ** .72 * (.78 + .5 * u), 2.08 * (u - .5));
  });
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), pearl);
  body.rotation.x = Math.PI / 2;
  body.scale.z = .56;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), portMaterial('AzureGlass'));
  glass.scale.set(.345, .18, .53);
  glass.position.set(0, .196, -.06);
  const blade = collectorArc(1.075, Math.PI * .84, .14, .038, 48);
  const edge = collectorMaterial();
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(blade, edge);
    wing.rotation.set(Math.PI / 2, 0, side < 0 ? Math.PI : 0);
    wing.position.y = side * .045;
    group.add(wing);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.28, .019, 8, 40), portMaterial('GoldFrame'));
  rim.scale.y = .56;
  rim.position.z = .88;
  const outlet = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), portMaterial('CoreGlow'));
  outlet.scale.set(.22, .096, .05);
  outlet.position.z = .997;
  group.add(body, glass, rim, outlet);
  return group;
}
