// Preserve the original illustrated base colours. Derive cloth folds and
// fibre highlights from animated normals, not a static screen-space overlay.
export function lightTraveller(model, night) {
  const applied = new Set();
  model.traverse(node => {
    if (!node.isSkinnedMesh) return;
    for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!m?.isMeshBasicMaterial || applied.has(m)) continue;
      applied.add(m);
      const face = /blush|peach|skin|_face|_eye|iris|glint|sclera|lashes|brow|lip/i.test(m.name);
      const hair = /hair|fringe|apricot|vermilion|sienna|marigold|reflected sun/i.test(m.name);
      const metal = /brass|gilt|patent|pearl/i.test(m.name);
      m.customProgramCacheKey = () => 'traveller-illustrated-v1';
      m.onBeforeCompile = shader => {
        shader.uniforms.twilight = night;
        shader.uniforms.fibre = {value:hair ? 1 : 0};
        shader.uniforms.polish = {value:metal ? 1 : 0};
        shader.uniforms.porcelain = {value:face ? 1 : 0};
        shader.vertexShader = 'varying vec3 dressNormal, dressView;\n' + shader.vertexShader
          .replace('#include <project_vertex>', `#include <project_vertex>
            dressNormal = transformedNormal;
            dressView = -mvPosition.xyz;`);
        shader.fragmentShader = 'varying vec3 dressNormal, dressView; uniform float twilight, fibre, polish, porcelain;\n' +
          shader.fragmentShader.replace('#include <opaque_fragment>', `
            vec3 n=normalize(dressNormal)*(gl_FrontFacing?1.:-1.);
            vec3 eye=normalize(dressView);
            vec3 key=normalize(mat3(viewMatrix)*vec3(-.65,.85,.47));
            float nl=dot(n,key);
            float ndv=clamp(dot(n,eye),0.,1.);
            float broad=smoothstep(-.54,.50,nl);
            float crease=.34*smoothstep(.08,.2,nl)+.66*broad;
            float rim=pow(1.-ndv,3.)*smoothstep(-.6,.45,nl);
            float silk=exp(-pow(abs(n.y-.32)*6.5,2.))*fibre;
            vec3 bounce=mix(vec3(.46,.50,.64),vec3(1.05,1.01,.98),crease);
            bounce=mix(bounce,vec3(.88+.14*broad),porcelain);
            vec3 lit=outgoingLight*bounce+rim*vec3(.19,.21,.245)*(1.0-.75*porcelain);
            lit+=vec3(.24,.16,.115)*silk*(.27+.73*broad)*ndv;
            lit+=vec3(.48,.35,.18)*polish*pow(max(dot(n,normalize(key+eye)),0.),18.);
            outgoingLight=mix(lit,lit*vec3(.35,.49,.71)+vec3(.09,.17,.29)*rim,twilight);
            #include <opaque_fragment>`);
      };
    }
  });
}
