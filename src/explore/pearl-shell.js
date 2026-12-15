// Ring_Pearl_OuterShell: GLB U follows the circumference. V divides the
// bevels and the broad faces equally, so use local Y for true axial spacing.
const varyings = /* glsl */ `
  varying vec2 vShellCoord;
  varying vec3 vShellTangent;
`;

const detail = /* glsl */ `
  float shellRecess = 0.0;
  float shellDistance = length(vViewPosition);
  float shellY = vShellCoord.y;
  float shellLod = (1.0 - smoothstep(65.0, 340.0, shellDistance))
                 * (1.0 - smoothstep(129.0, 135.0, abs(shellY)));
  // Derivatives must run before the distance branch. All longitudinal
  // repeats are integers over a full turn, including across the GLB UV cut.
  vec2 shellPixel = fwidth(vShellCoord);
  if (shellLod > 0.0) {
    float turn = vShellCoord.x;
    float phase = 6.2831853 * 24.0 * turn;
    float along = turn * 288.0;
    float axial = shellY - 1.65 * sin(phase);
    // Measure in bays first. A UV-space floor would be multiplied by 288
    // and incorrectly suppress even the closest cabin lights.
    float px = shellPixel.x * 288.0;
    float py = shellPixel.y + 249.0 * shellPixel.x;
    float silk = sin(axial * 29.0 + 0.8 * sin(phase * 4.0) + 1.6 * sin(axial * 6.0))
               * (1.0 - smoothstep(0.036, 0.098, py));
    silk += 0.60 * sin(axial * 81.0) * (1.0 - smoothstep(0.012, 0.035, py));
    roughnessFactor += shellLod * silk * 0.012;
    diffuseColor.rgb *= 1.0 + shellLod * silk * 0.012;

    // The two observation decks open into a tapered lens. Other seams
    // follow the same sweep but carry no windows or lights.
    float deck = abs(axial) - 66.0;
    float seam = abs(fract(axial / 33.0 + 0.5) - 0.5) * 33.0;
    float joint = (1.0 - smoothstep(0.015, 0.050 + py, seam))
                * (1.0 - smoothstep(0.045, 0.28, py));
    float lens = max(0.0, -cos(6.2831853 * along));
    float halfWidth = 0.76 * lens;
    float edge = abs(deck) - halfWidth;
    float aa = 0.009 + 0.60 * py + 2.4 * px;
    float visible = shellLod * (1.0 - smoothstep(0.010, 0.040, px));
    float frame = (1.0 - smoothstep(0.02, 0.068 + aa, abs(edge)))
                * smoothstep(0.0, 0.20, lens) * visible * (1.0 - smoothstep(0.04, 0.22, aa));
    shellRecess = (1.0 - smoothstep(-aa, aa, edge))
                * smoothstep(0.0, 0.22, lens) * visible;
    diffuseColor.rgb *= 1.0 - 0.34 * joint * shellLod;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.59, 0.23), frame);
    metalnessFactor = mix(metalnessFactor, 0.75, frame);
    // The top lip casts a soft shadow on the glass. Keep the fillet on
    // the opposite side visible even where the two lips meet.
    float reveal = smoothstep(-0.05, 0.32, halfWidth - deck);
    float fillet = (1.0 - smoothstep(0.02, 0.065 + aa, abs(deck + halfWidth * 0.75)))
                 * (1.0 - smoothstep(0.035, 0.10, aa)) * lens;
    vec3 glass = vec3(0.012, 0.046, 0.095) * (0.32 + 0.68 * reveal);
    diffuseColor.rgb = mix(diffuseColor.rgb, glass, shellRecess);
    roughnessFactor = mix(roughnessFactor, 0.16, shellRecess);

    // Shift only the inner lights. The outer lip stays fixed on the hull.
    vec3 eye = normalize(vViewPosition);
    float slope = dot(eye, normalize(vShellTangent)) / max(0.24, abs(dot(eye, normal)));
    float inner = along - 0.008 * slope;
    float pane = abs(fract(20.0 * inner + 0.5) - 0.5);
    float arch = 0.17 * cos(6.2831853 * inner);
    // Filter each axis in lamp radii. Compensate for the expanded area so
    // a receding row of lights can't merge into a bright continuous stripe.
    vec2 footprint = 0.5 * vec2(20.0 * px / 0.33, py / 0.072);
    vec2 invWidth = inversesqrt(vec2(1.0) + footprint * footprint);
    float slot = length(vec2(pane / 0.33, (deck - arch) / 0.072) * invWidth);
    float glow = (1.0 - smoothstep(0.48, 1.12, slot)) * invWidth.x * invWidth.y
               * (1.0 - smoothstep(0.008, 0.022, px))
               * (1.0 - smoothstep(0.09, 0.23, py))
               * smoothstep(0.20, 0.48, halfWidth);
    totalEmissiveRadiance = mix(totalEmissiveRadiance,
      reveal * vec3(0.004, 0.012, 0.024) + fillet * vec3(0.09, 0.12, 0.18)
        + glow * vec3(0.95, 0.69, 0.36), shellRecess);
  }
`;

export function applyPearlShellDetail(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vShellCoord = vec2(uv.x, position.y);
      vShellTangent = normalMatrix * vec3(position.z, 0.0, -position.x);
    `);
    shader.fragmentShader = varyings + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + detail)
      .replace('#include <dithering_fragment>', `
        vec3 pearlN = normalize(vNormal);
        vec3 pearlV = normalize(vViewPosition);
        float pearlFresnel = pow(1.0 - clamp(abs(dot(pearlN, pearlV)), 0.0, 1.0), 2.35);
        vec3 warmRimCol = vec3(1.0, 0.86, 0.56);
        // Preserve the pearl and inlay already in the pixel. Only roll off
        // the added grazing light as each display channel runs out of room.
        vec3 rim = warmRimCol * pearlFresnel * 0.62 * (1.0 - shellRecess);
        vec3 room = max(vec3(1.0) - gl_FragColor.rgb, vec3(0.0));
        vec3 knee = room * 0.60;
        vec3 tail = max(rim - knee, vec3(0.0));
        vec3 shoulder = room - knee;
        gl_FragColor.rgb += min(rim, knee) + shoulder * tail / (shoulder + tail + 0.00001);
        #include <dithering_fragment>
      `);
  };
  material.customProgramCacheKey = () => 'Ring_PearlShell_Decks_v3';
  material.needsUpdate = true;
}
