// V43-only shader compaction for the isolated moon lab. Every edit is guarded
// by source anchors so an upstream shader change fails loudly.
function requireCount(source, needle, expected, label) {
  const count = source.split(needle).length - 1;
  if (count !== expected) throw new Error(`V43 baseline anchor ${label}: expected ${expected}, found ${count}`);
}

// Avoid seven fully inlined copies of the same ejecta function on D3D11.
// Extract the original *arguments*, preserving each call's outputs and the
// original layer composition order. Reject unexpected source revisions.
function shareFlowKernel(source) {
  const calls = [...source.matchAll(/vec4 (\w+Plume) = evalWeatheredEjectaFlow\(\s*p, (.+?), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,([\s\S]*?)\);/g)];
  if (calls.length !== 7 || calls[0][1] !== 'copPlume') throw new Error('V43 plume layout changed');
  const params = calls.map(([, ,center,constants],i)=>
    'settings['+i+'] = FlowParameters('+center+','+constants+');').join('\n');
  const header = `
    uniform int uPlumeCount;
    struct FlowParameters {
      vec3 center;
      float reach,core,bundle,midFreq,fineFreq,seed;
      vec2 axis;
      float lo,hi,bend,age;
    };
  `;
  const loop = `
    FlowParameters settings[7];
    ${params}
    vec4 plumes[7];
    for (int i=0; i<uPlumeCount; i++) {
      FlowParameters s=settings[i];
      plumes[i]=evalWeatheredEjectaFlow(p,s.center,fineGrad,sharedFlowN,globalFlowCurl,fineHueSpot,
        s.reach,s.core,s.bundle,s.midFreq,s.fineFreq,s.seed,s.axis,s.lo,s.hi,s.bend,s.age);
    }
  `;
  for(const [i,[call,name]] of calls.entries()) {
    source=source.replace(call,(i===0?loop:'')+'vec4 '+name+'=plumes['+i+'];');
  }
  return header+source;
}

// Only replace the calls. Preserve the original tint, scalar modifiers and
// compositing between the four rays.
function compactArcCalls(source) {
  const pattern = /float (besselSilk|tychoRay[ABC]) = evalArcSilkRay\(\s*p,\s*(vec3\([^)]+\)),\s*(vec3\([^)]+\)),\s*fineGrad,\s*([\d.,\s]+)\)/g;
  const calls = [...source.matchAll(pattern)];
  if (calls.map(m=>m[1]).join() !== 'besselSilk,tychoRayA,tychoRayB,tychoRayC') {
    throw new Error('V43 arc-ray layout changed');
  }
  const table = calls.map(([, ,a,b,values],i)=>
    '    rays['+i+'] = ArcSilkSettings('+a+','+b+',vec4('+values.trim()+'));').join('\n');
  const loop = `
    ArcSilkSettings rays[4];
${table}
    float arcSilk[4];
    for (int i = 0; i < uArcCount; i++) {
      ArcSilkSettings ray = rays[i];
      arcSilk[i] = evalArcSilkRay(p, ray.A, ray.B, fineGrad, ray.params.x, ray.params.y, ray.params.z, ray.params.w);
    }
    `;
  let i = 0;
  return source.replace(pattern, (_,name)=>(i===0 ? loop : '')+'float '+name+' = arcSilk['+(i++)+']');
}

export function compactBaseline(source) {
  if (typeof source !== 'string') throw new TypeError('compactBaseline expects V43 fragment shader source text');
  requireCount(source, 'vec4 microCraterLayer(vec3 p, float freq, out vec3 gradOut)', 1, 'microCraterLayer definition');
  requireCount(source, 'float evalArcSilkRay(', 1, 'evalArcSilkRay definition');
  requireCount(source, 'vec4 mcCoarse = microCraterLayer(', 1, 'micro crater call block');
  requireCount(source, 'float besselSilk = evalArcSilkRay(', 1, 'arc call block');
  requireCount(source, 'for (int k = 1; k <= 16; k++)', 1, 'shadow loop');
  requireCount(source, 'float hiFade = 1.0 - smoothstep(0.0026, 0.0064, pxSpan);', 1, 'hiFade');
  let fragmentShader = compactArcCalls(shareFlowKernel(source));
  for (const axis of 'xyz') {
    const limit = axis+' <= 1; '+axis+'++';
    requireCount(fragmentShader, limit, 1, 'neighbourhood '+axis);
    fragmentShader = fragmentShader.replace(limit, axis+' <= uNeighbourRadius; '+axis+'++');
  }

  const mcStart = fragmentShader.indexOf('    vec4 mcCoarse = microCraterLayer(');
  const mcEndMark = '    vec4 mcBRaw = hiFade > 0.05 ? microCraterLayer(p + vec3(2.7, -1.9, 4.3), 248.0, mcGradB) : vec4(0.0);';
  const mcEnd = fragmentShader.indexOf(mcEndMark, mcStart);
  if (mcStart < 0 || mcEnd < 0) throw new Error('V43 baseline anchor micro-crater block missing');
  const mcOld = fragmentShader.slice(mcStart, mcEnd + mcEndMark.length);
  const expectedCalls = [
    'microCraterLayer(p + vec3(1.8, -2.5, 3.3), 26.0, mcGradC)',
    'microCraterLayer(p + vec3(-3.1, 4.2, -1.5), 59.0, mcGrad0)',
    'microCraterLayer(p, 128.0, mcGradA)',
    'microCraterLayer(p + vec3(2.7, -1.9, 4.3), 248.0, mcGradB)',
  ];
  for (const call of expectedCalls) requireCount(mcOld, call, 1, `micro call ${call}`);
  const mcNew = `    vec4 mcCoarse = vec4(0.0);\n    vec4 mcMid = vec4(0.0);\n    vec4 mcA = vec4(0.0);\n    vec4 mcBRaw = vec4(0.0);\n` +
    `    vec4 mcSettings[4];\n` +
    `    mcSettings[0] = vec4(1.8, -2.5, 3.3, 26.0);\n    mcSettings[1] = vec4(-3.1, 4.2, -1.5, 59.0);\n` +
    `    mcSettings[2] = vec4(0.0, 0.0, 0.0, 128.0);\n    mcSettings[3] = vec4(2.7, -1.9, 4.3, 248.0);\n` +
    `    for (int i = 0; i < uMicroCraterCount; i++) {\n` +
    `      if (i < 3 || hiFade > 0.05) {\n` +
    `        vec3 mcLoopGrad = vec3(0.0);\n` +
    `        vec4 mcLoopValue = microCraterLayer(p + mcSettings[i].xyz, mcSettings[i].w, mcLoopGrad);\n` +
    `        if (i == 0) { mcCoarse = mcLoopValue; mcGradC = mcLoopGrad; }\n` +
    `        else if (i == 1) { mcMid = mcLoopValue; mcGrad0 = mcLoopGrad; }\n` +
    `        else if (i == 2) { mcA = mcLoopValue; mcGradA = mcLoopGrad; }\n` +
    `        else if (i == 3) { mcBRaw = mcLoopValue; mcGradB = mcLoopGrad; }\n` +
    `      }\n    }`;
  fragmentShader = fragmentShader.slice(0, mcStart) + mcNew + fragmentShader.slice(mcEnd + mcEndMark.length);

  const shadow = 'for (int k = 1; k <= 16; k++)';
  fragmentShader = fragmentShader.replace(shadow, 'for (int k = 1; k <= uShadowSteps; k++)');
  const declarations = `struct ArcSilkSettings { vec3 A; vec3 B; vec4 params; };\n` +
    `uniform int uNeighbourRadius;\nuniform int uArcCount;\nuniform int uMicroCraterCount;\nuniform int uShadowSteps;\n`;
  requireCount(fragmentShader, 'precision highp float;', 1, 'fragment precision');
  fragmentShader = fragmentShader.replace('precision highp float;', 'precision highp float;\n' + declarations);
  return { fragmentShader, uniforms: {
    uNeighbourRadius: { value: 1 }, uPlumeCount: { value: 7 },
    uArcCount: { value: 4 }, uMicroCraterCount: { value: 4 }, uShadowSteps: { value: 16 },
  } };
}
