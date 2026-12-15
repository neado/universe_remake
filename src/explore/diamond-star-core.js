import * as THREE from 'three';

export function createDiamondStarCore() {
  // 保持俯视（XZ 平面）8 尖星芒钻石切工轮廓 100% 不变，同时将纵向（Y 轴）扩展为上下对称饱满的 3D 双锥八尖多面体，
  // 彻底解决从正面/侧面平视时显得扁平的问题。
  const sections = [
    { radius: 0.24, valley: 0.86, height: 0.50 },
    { radius: 0.64, valley: 0.59, height: 0.24 },
    { radius: 0.77, valley: 0.59, height: 0.0 },
    { radius: 0.64, valley: 0.59, height: -0.24 },
    { radius: 0.24, valley: 0.86, height: -0.50 },
  ];
  const sectionPoints = sections.map(({ radius, valley, height }) => {
    const tips = Array.from({ length: 16 }, (_, i) => {
      const angle = i * Math.PI / 8;
      const r = radius * (i % 2 === 0 ? 1 : valley);
      return new THREE.Vector3(r * Math.cos(angle), height, r * Math.sin(angle));
    });
    // 保留直切面中点，保证八道纵贯顶底的钻石主棱脊锐利对称
    return tips.flatMap((point, i) => [point, point.clone().lerp(tips[(i + 1) % tips.length], 0.5)]);
  });
  const positions = [];
  const addFace = (a, b, c) => positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  const count = sectionPoints[0].length;
  const apexTop = new THREE.Vector3(0, 0.70, 0);
  const culet = new THREE.Vector3(0, -0.70, 0);
  for (let i = 0; i < count; i += 1) {
    const next = (i + 1) % count;
    addFace(apexTop, sectionPoints[0][next], sectionPoints[0][i]);
    for (let level = 0; level < sectionPoints.length - 1; level += 1) {
      const upper = sectionPoints[level];
      const lower = sectionPoints[level + 1];
      if ((i + level) % 2 === 0) {
        addFace(upper[i], lower[next], lower[i]);
        addFace(upper[i], upper[next], lower[next]);
      } else {
        addFace(upper[i], upper[next], lower[i]);
        addFace(upper[next], lower[next], lower[i]);
      }
    }
    const pavilion = sectionPoints.at(-1);
    addFace(culet, pavilion[i], pavilion[next]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xe3eaf2,
    metalness: 0,
    roughness: 0.08,
    ior: 2.4,
    transmission: 0.80,
    thickness: 0.65,
    attenuationColor: new THREE.Color(0xc1d1e1),
    attenuationDistance: 2.0,
    envMapIntensity: 0.78,
  });
  // 实时色散火彩与多面体高光反射
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', [
      'vec3 specRay = reflect(-normalize(vViewPosition), normal);',
      'vec3 key = normalize((viewMatrix * vec4(0.45, 0.72, 0.52, 0.0)).xyz);',
      'vec3 fill = normalize((viewMatrix * vec4(-0.66, 0.42, -0.44, 0.0)).xyz);',
      'vec3 redRay = normalize((viewMatrix * vec4(0.50, 0.73, 0.46, 0.0)).xyz);',
      'vec3 greenRay = normalize((viewMatrix * vec4(0.43, 0.73, 0.52, 0.0)).xyz);',
      'vec3 blueRay = normalize((viewMatrix * vec4(0.36, 0.73, 0.58, 0.0)).xyz);',
      'vec3 fire = pow(max(vec3(dot(specRay, redRay), dot(specRay, greenRay), dot(specRay, blueRay)), vec3(0.0)), vec3(64.0));',
      'float warm = pow(max(dot(specRay, key), 0.0), 12.0);',
      'float cool = pow(max(dot(specRay, fill), 0.0), 8.0);',
      'outgoingLight = outgoingLight * 0.64 + vec3(0.028, 0.038, 0.058) + vec3(0.42, 0.33, 0.24) * warm;',
      'outgoingLight += vec3(0.16, 0.25, 0.35) * cool + fire * 0.66;',
      '#include <opaque_fragment>',
    ].join('\n'));
  };
  return new THREE.Mesh(geometry, material);
}
