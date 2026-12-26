import * as THREE from 'three';

function mergeBufferGeometries(geometries) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geometries) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);
  let vOffset = 0;
  let iOffset = 0;
  for (const g of geometries) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    positions.set(pos.array, vOffset * 3);
    if (norm) {
      normals.set(norm.array, vOffset * 3);
    }
    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i += 1) {
        indices[iOffset + i] = idx[i] + vOffset;
      }
      iOffset += idx.length;
    } else {
      for (let i = 0; i < pos.count; i += 1) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function buildIcosahedronTopology() {
  const phi = (1 + Math.sqrt(5)) / 2;
  const rawVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ];
  const verts = rawVerts.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { verts, faces };
}

// Only CPU templates survive a scene change. Every stage owns and disposes
// its own geometry, shader uniforms and materials, including warp previews.
let templates;
function buildFiligreeGeometry() {
  // 1. 全向各向同性 32 尖黄金准晶琉璃外壳（12 主星尖 + 20 副星尖 + 90 深谷点）
  // 无论从正上方、正侧面还是任意 3/4 视角观看，轮廓均稳定呈现 10~12 芒锐利放射状立体星形
  const { verts, faces } = buildIcosahedronTopology();
  const rMajor = 0.80;
  const rMinor = 0.67;
  const rEdgeValley = 0.41;
  const rInnerValley = 0.43;

  const majorTips = verts.map((v) => v.clone().multiplyScalar(rMajor));
  const edgeMap = new Map();
  const getEdgeValley = (i, j) => {
    const key = i < j ? `${i}_${j}` : `${j}_${i}`;
    let p = edgeMap.get(key);
    if (!p) {
      p = verts[i].clone().add(verts[j]).normalize().multiplyScalar(rEdgeValley);
      edgeMap.set(key, p);
    }
    return p;
  };

  const shellPositions = [];
  const pushOutwardTri = (a, b, c) => {
    const ab = b.clone().sub(a);
    const ac = c.clone().sub(a);
    const n = ab.cross(ac);
    const center = a.clone().add(b).add(c);
    if (n.dot(center) >= 0) {
      shellPositions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    } else {
      shellPositions.push(...a.toArray(), ...c.toArray(), ...b.toArray());
    }
  };

  const faceTips = [];
  const faceValleys = [];
  for (const [ia, ib, ic] of faces) {
    const va = verts[ia];
    const vb = verts[ib];
    const vc = verts[ic];
    const fDir = va.clone().add(vb).add(vc).normalize();
    const pF = fDir.clone().multiplyScalar(rMinor);
    faceTips.push(pF);

    const eAB = getEdgeValley(ia, ib);
    const eBC = getEdgeValley(ib, ic);
    const eCA = getEdgeValley(ic, ia);

    const mAF = va.clone().multiplyScalar(0.52).add(fDir.clone().multiplyScalar(0.48)).normalize().multiplyScalar(rInnerValley);
    const mBF = vb.clone().multiplyScalar(0.52).add(fDir.clone().multiplyScalar(0.48)).normalize().multiplyScalar(rInnerValley);
    const mCF = vc.clone().multiplyScalar(0.52).add(fDir.clone().multiplyScalar(0.48)).normalize().multiplyScalar(rInnerValley);
    faceValleys.push({ eAB, eBC, eCA, mAF, mBF, mCF, fDir, pF, ia, ib, ic });

    const pA = majorTips[ia];
    const pB = majorTips[ib];
    const pC = majorTips[ic];

    // 每个正二十面体三角面无缝剖分为 12 个锐利晶面（共 240 面，0 穿插闭合水密）
    pushOutwardTri(pA, eAB, mAF);
    pushOutwardTri(pA, mAF, eCA);
    pushOutwardTri(pB, eBC, mBF);
    pushOutwardTri(pB, mBF, eAB);
    pushOutwardTri(pC, eCA, mCF);
    pushOutwardTri(pC, mCF, eBC);

    pushOutwardTri(pF, mAF, eAB);
    pushOutwardTri(pF, eAB, mBF);
    pushOutwardTri(pF, mBF, eBC);
    pushOutwardTri(pF, eBC, mCF);
    pushOutwardTri(pF, mCF, eCA);
    pushOutwardTri(pF, eCA, mAF);
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPositions, 3));
  shellGeo.computeVertexNormals();

  // 2. 全向三维立体象牙白雕花玫瑰窗骨架（任何角度望入均为层层交织的对称弧瓣）
  const primaryTubes = [];
  const fineTubes = [];
  const addCurve = (bucket, points, radius, tubularSegments = 16, radialSegments = 5, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(points, closed);
    // The short arches have only 2–6 spans. Sample by their tube resolution.
    curve.arcLengthDivisions = tubularSegments * 4;
    bucket.push(new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed));
  };

  // 2a. 30 条测地星尖主棱弧（连接相邻主星尖经深谷，勾勒全向冰晶轮廓）
  const drawnEdges = new Set();
  for (const [ia, ib, ic] of faces) {
    for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]]) {
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      if (drawnEdges.has(key)) continue;
      drawnEdges.add(key);
      const eVal = getEdgeValley(u, v);
      addCurve(primaryTubes, [majorTips[u], eVal, majorTips[v]], 0.0052, 14, 5, false);
    }
  }

  // 2b. 60 道全向 3D 玫瑰拱瓣（在 20 个面的每个三角区内构筑向外隆起并向内交织的双曲拱弧）
  for (const fv of faceValleys) {
    const { eAB, eBC, eCA, mAF, mBF, mCF, pF, ia, ib, ic } = fv;
    // 副星尖向周围 3 个面内谷的纤细支撑棱
    addCurve(fineTubes, [pF, mAF, majorTips[ia]], 0.0034, 10, 4, false);
    addCurve(fineTubes, [pF, mBF, majorTips[ib]], 0.0034, 10, 4, false);
    addCurve(fineTubes, [pF, mCF, majorTips[ic]], 0.0034, 10, 4, false);

    // 面内无缝闭合玫瑰拱瓣环（穿过 3 个边谷与 3 个隆起花瓣拱峰，形成全向镂空玫瑰窗）
    const arch1 = eAB.clone().add(eBC).normalize().multiplyScalar(0.50);
    const arch2 = eBC.clone().add(eCA).normalize().multiplyScalar(0.50);
    const arch3 = eCA.clone().add(eAB).normalize().multiplyScalar(0.50);
    addCurve(primaryTubes, [eAB, arch1, eBC, arch2, eCA, arch3], 0.0046, 30, 5, true);

    // 内层嵌套微细花蕊三角拱环（形成前后多层视差雕花纵深）
    const in1 = mAF.clone().multiplyScalar(0.76);
    const in2 = mBF.clone().multiplyScalar(0.76);
    const in3 = mCF.clone().multiplyScalar(0.76);
    const mid12 = in1.clone().add(in2).normalize().multiplyScalar(0.28);
    const mid23 = in2.clone().add(in3).normalize().multiplyScalar(0.28);
    const mid31 = in3.clone().add(in1).normalize().multiplyScalar(0.28);
    addCurve(fineTubes, [in1, mid12, in2, mid23, in3, mid31], 0.0032, 24, 4, true);
  }

  // 2c. 内核 6 道正交黄金大圆细丝环（各向同性包裹核心，任意视角均见细腻星环交织）
  const greatAxes = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(1, 1, 1).normalize(),
    new THREE.Vector3(-1, 1, 1).normalize(),
    new THREE.Vector3(1, -1, 1).normalize(),
  ];
  for (let gi = 0; gi < greatAxes.length; gi += 1) {
    const axis = greatAxes[gi];
    const tmp = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const uVec = new THREE.Vector3().crossVectors(axis, tmp).normalize();
    const vVec = new THREE.Vector3().crossVectors(axis, uVec).normalize();
    const ringPts = [];
    const baseR = 0.25 + (gi % 2) * 0.05;
    for (let s = 0; s < 16; s += 1) {
      const a = (s * Math.PI * 2) / 16;
      const wave = 1.0 + 0.09 * Math.cos(a * 4.0);
      ringPts.push(
        uVec.clone().multiplyScalar(Math.cos(a) * baseR * wave)
          .add(vVec.clone().multiplyScalar(Math.sin(a) * baseR * wave)),
      );
    }
    addCurve(fineTubes, ringPts, 0.0030, 32, 4, true);
  }

  // 32 个星尖微珠收口（零断口）
  for (const pt of majorTips) {
    const cap = new THREE.SphereGeometry(0.0075, 8, 6);
    cap.translate(...pt.toArray());
    primaryTubes.push(cap);
  }
  for (const pt of faceTips) {
    const cap = new THREE.SphereGeometry(0.0055, 6, 5);
    cap.translate(...pt.toArray());
    fineTubes.push(cap);
  }

  return { shellGeo, primary: mergeBufferGeometries(primaryTubes), fine: mergeBufferGeometries(fineTubes) };
}

export function createFiligreeStarCore({ flight = false } = {}) {
  const group = new THREE.Group();
  group.name = 'FiligreeStarCore';

  const shapes = templates ??= buildFiligreeGeometry();
  const shellGeo = shapes.shellGeo.clone();
  // 超未来棱镜色散冰晶外壳（冰蓝 -> 电光青 -> 幻紫 -> 暖金四段菲涅尔光谱 + 推力充能高光）
  const shellUniforms = {
    uThrust: { value: 0.0 },
    uFlight: { value: Number(flight) },
  };
  const shellMat = new THREE.ShaderMaterial({
    uniforms: shellUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uThrust;
      uniform float uFlight;
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vNormalView : -vNormalView);
        vec3 v = normalize(vViewDir);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float facing = 1.0 - ndv;
        float fresnel = pow(facing, 2.05);
        vec3 refl = reflect(-v, n);
        float key = pow(max(dot(refl, normalize(vec3(0.45, 0.72, 0.52))), 0.0), 24.0);
        float fill = pow(max(dot(refl, normalize(vec3(-0.62, 0.35, -0.50))), 0.0), 10.0);
        float tipBoost = smoothstep(0.40, 0.79, length(vLocalPos));

        // 四段超未来棱镜光谱：清透冰蓝 -> 电光青 -> 淡幻紫 -> 璀璨暖香槟金
        vec3 cBlue = vec3(0.36, 0.68, 0.98);
        vec3 cCyan = vec3(0.45, 0.90, 1.00);
        vec3 cViolet = vec3(0.78, 0.56, 1.00);
        vec3 cGold = vec3(1.00, 0.90, 0.70);
        float specBand = clamp(facing * 0.85 + 0.25 * (n.x + n.y * 0.5), 0.0, 1.0);
        vec3 prism = mix(cBlue, cCyan, smoothstep(0.05, 0.42, specBand));
        prism = mix(prism, cViolet, smoothstep(0.42, 0.72, specBand));
        prism = mix(prism, cGold, smoothstep(0.72, 0.95, specBand));

        float charge = 1.0 + 0.42 * uThrust;
        vec3 color = cBlue * (0.20 + 0.32 * tipBoost)
                   + prism * (fresnel * 0.92 + fill * 0.34) * charge
                   + cGold * (key * 1.05 + fresnel * tipBoost * 0.48) * charge;

        float alpha = clamp(0.08 + fresnel * 0.42 + tipBoost * 0.18 + key * 0.30, 0.06, 0.72);
        // At chase scale the opposite facets would vanish over sunlit ice.
        // Keep a blue return in the valleys while preserving clear macro glass.
        vec3 shadow = mix(vec3(.008,.043,.115), vec3(.055,.26,.48), tipBoost);
        color = mix(color, shadow, uFlight * (1.0 - fresnel) * .78);
        alpha = mix(alpha, .57 + alpha * .46, uFlight);
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.name = 'FiligreeStar_CrystalShell';
  shellMesh.renderOrder = 2;
  group.add(shellMesh);

  // A subpixel lattice needs stable energy in flight. Only the macro viewer
  // resolves clearcoat and reflections from individual gold wires.
  const ivoryPrimaryMat = flight ? new THREE.MeshBasicMaterial() : new THREE.MeshPhysicalMaterial({
    color: 0xf8f3eb,
    metalness: 0.28,
    roughness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    emissive: 0xffe2a8,
    emissiveIntensity: 0.42,
    envMapIntensity: 1.35,
  });
  const ivoryFineMat = flight ? new THREE.MeshBasicMaterial() : new THREE.MeshPhysicalMaterial({
    color: 0xebf4ff,
    metalness: 0.24,
    roughness: 0.26,
    clearcoat: 0.40,
    emissive: 0x8ad0ff,
    emissiveIntensity: 0.32,
    envMapIntensity: 1.25,
  });

  const primaryMesh = new THREE.Mesh(shapes.primary.clone(), ivoryPrimaryMat);
  primaryMesh.name = 'FiligreeStar_PrimaryArches';
  primaryMesh.renderOrder = 1;
  group.add(primaryMesh);

  const fineMesh = new THREE.Mesh(shapes.fine.clone(), ivoryFineMat);
  fineMesh.name = 'FiligreeStar_FineLattice';
  fineMesh.renderOrder = 1;
  group.add(fineMesh);

  // 3. 精致克制的暖白柔光核心（高细分小晶核 + 淡金内光晕）
  const heartMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfffaf0 }),
  );
  heartMesh.name = 'FiligreeStar_Heart';
  group.add(heartMesh);

  const innerHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffe6b4,
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  innerHalo.name = 'FiligreeStar_InnerHalo';
  group.add(innerHalo);

  // The tiny crystal has too little screen coverage at chase distance. A
  // depth-tested diffraction halo keeps it legible through the moving cage.
  const diffraction = new THREE.Mesh(new THREE.PlaneGeometry(2.32,2.32),
    new THREE.ShaderMaterial({
      uniforms:shellUniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader:`
        varying vec2 coord;
        void main() {
          coord = uv*2.-1.;
          vec4 p = modelViewMatrix[3];
          p.xy += position.xy*length(modelViewMatrix[0].xyz);
          gl_Position = projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform float uThrust;
        varying vec2 coord;
        void main(){
          vec2 q = abs(coord);
          float r = length(q);
          float lens = exp(-r*5.6);
          float point = 1.-smoothstep(.025,.102+min(.14,fwidth(r)),r);
          float streak = exp(-q.y*68.-q.x*3.5)+.55*exp(-q.x*88.-q.y*6.);
          float light = (.58*lens+.64*point+.45*streak)*(1.-smoothstep(.64,1.,r));
          vec3 col = mix(vec3(1.,.62,.21),vec3(.46,.84,1.),uThrust*.8);
          gl_FragColor=vec4(mix(col,vec3(1.,.97,.91),point),light*(.66+uThrust*.34));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
  diffraction.name = 'FiligreeStar_Diffraction';
  diffraction.renderOrder = 3;
  group.add(diffraction);

  group.userData.updateThrust = (thrustNorm = 0, tNow = 0) => {
    const t = THREE.MathUtils.clamp(thrustNorm, 0, 1);
    shellUniforms.uThrust.value = t;
    if (flight) {
      ivoryPrimaryMat.color.setRGB(.94, .75, .46).multiplyScalar(.88 + .5 * t);
      ivoryFineMat.color.setRGB(.52, .78, 1).multiplyScalar(.74 + .55 * t);
    } else {
      ivoryPrimaryMat.emissiveIntensity = 0.42 + t * 0.55;
      ivoryFineMat.emissiveIntensity = 0.32 + t * 0.48;
    }
    const pulse = 1.0 + (0.08 + 0.16 * t) * Math.sin(tNow * (3.2 + t * 3.8));
    heartMesh.scale.setScalar(pulse);
    innerHalo.scale.setScalar(1.0 + t * 0.45 + 0.08 * Math.sin(tNow * 4.2));
    innerHalo.material.opacity = 0.28 + t * 0.30;
  };

  group.userData.updateThrust();
  return group;
}
