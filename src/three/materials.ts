import * as THREE from "three";

export const noiseGLSL = /* glsl */ `
  float hash3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return 0.55 * vnoise(p) + 0.28 * vnoise(p * 2.1) + 0.17 * vnoise(p * 4.3); }
`;

export interface HoleUniforms {
  uHoleOrigin: { value: THREE.Vector3 };
  uHoleDir: { value: THREE.Vector3 };     // points INTO the bone (−axis)
  uHoleRadius: { value: number };
  uHoleDepth: { value: number };
  uProfileRadius: { value: number };      // crestal profile (countersink)
  uProfileDepth: { value: number };
  uHoleTip: { value: number };            // 1 = conical tip, 0 = flat
  uTime: { value: number };
}

export const holeUniforms = (): HoleUniforms => ({
  uHoleOrigin: { value: new THREE.Vector3() },
  uHoleDir: { value: new THREE.Vector3(0, -1, 0) },
  uHoleRadius: { value: 0 },
  uHoleDepth: { value: 0 },
  uProfileRadius: { value: 0 },
  uProfileDepth: { value: 0 },
  uHoleTip: { value: 1 },
  uTime: { value: 0 },
});

const holeDiscardGLSL = /* glsl */ `
  vec3 hv = vWorldPos - uHoleOrigin;
  float ht = dot(hv, uHoleDir);
  float hr = length(hv - uHoleDir * ht);
  if (uHoleRadius > 0.0) {
    float tipLen = uHoleTip * uHoleRadius * 0.6;
    float rAt = ht > uHoleDepth - tipLen ? uHoleRadius * max(0.0, (uHoleDepth - ht) / max(tipLen, 1e-3)) : uHoleRadius;
    if (ht > -3.0 && ht < uHoleDepth && hr < rAt) discard;
  }
  if (uProfileRadius > 0.0 && ht > -3.0 && ht < uProfileDepth && hr < uProfileRadius) discard;
`;

/** Bone: physical material with procedural cortical texture, shader-cut osteotomy, cancellous interior on back faces. */
export function makeBoneMaterial(uniforms: HoleUniforms, fadeAboveY = 1e6) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#c8b995"),
    roughness: 0.66,
    metalness: 0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
    clearcoat: 0.08,
    clearcoatRoughness: 0.6,
    sheen: 0.15,
    sheenColor: new THREE.Color("#f0e6d2"),
    envMapIntensity: 0.35,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms.uFadeAboveY = { value: fadeAboveY };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldPos;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uHoleOrigin; uniform vec3 uHoleDir; uniform float uHoleRadius; uniform float uHoleDepth; uniform float uProfileRadius; uniform float uProfileDepth; uniform float uHoleTip; uniform float uFadeAboveY;\n${noiseGLSL}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${holeDiscardGLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float n1 = fbm(vWorldPos * 0.9);
        float n2 = vnoise(vWorldPos * 6.0);
        diffuseColor.rgb *= 0.86 + 0.20 * n1 + 0.06 * n2;
        diffuseColor.a *= 1.0 - smoothstep(uFadeAboveY, uFadeAboveY + 7.0, vWorldPos.y);
        if (diffuseColor.a < 0.02) discard;
        if (!gl_FrontFacing) {
          // cancellous interior: darker, porous
          float pores = smoothstep(0.55, 0.75, vnoise(vWorldPos * 3.2)) * 0.6 + smoothstep(0.6, 0.8, vnoise(vWorldPos * 7.0)) * 0.4;
          diffuseColor.rgb = mix(vec3(0.62, 0.50, 0.40), vec3(0.42, 0.30, 0.24), pores) * (0.8 + 0.3 * n1);
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.18 * (vnoise(vWorldPos * 5.0) - 0.5), 0.2, 1.0);`);
  };
  mat.customProgramCacheKey = () => "bone-v1";
  return mat;
}

export interface FlapUniforms {
  uFlapOpen: { value: number };        // 0..1 gingiva window discard + flap rotation
  uCapRadius: { value: number };       // healing-cap hole radius (0 = none)
  uSiteOrigin: { value: THREE.Vector3 };
  uBuccal: { value: THREE.Vector3 };
  uUp: { value: THREE.Vector3 };
  uMesial: { value: THREE.Vector3 };
  uHalfLen: { value: number };         // mesiodistal half-length of the flap window
  uFlapDepth: { value: number };       // how far the window extends apically from crest
}
export const flapUniforms = (): FlapUniforms => ({
  uFlapOpen: { value: 0 },
  uCapRadius: { value: 0 },
  uSiteOrigin: { value: new THREE.Vector3() },
  uBuccal: { value: new THREE.Vector3(1, 0, 0) },
  uUp: { value: new THREE.Vector3(0, 1, 0) },
  uMesial: { value: new THREE.Vector3(0, 0, 1) },
  uHalfLen: { value: 5.6 },
  uFlapDepth: { value: 7.5 },
});

const gingivaCommon = /* glsl */ `
  varying vec3 vWorldPos; varying vec3 vLocalSite;
  uniform float uFlapOpen; uniform float uCapRadius; uniform vec3 uSiteOrigin; uniform vec3 uBuccal; uniform vec3 uUp; uniform vec3 uMesial; uniform float uHalfLen; uniform float uFlapDepth;
`;

/** Gingiva: soft pink physical material; window discard while the flap is open; hole for the healing cap. */
export function makeGingivaMaterial(uniforms: FlapUniforms) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#c9707a"),
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.4,
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color("#ff9a9a"),
    envMapIntensity: 0.4,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${gingivaCommon}`)
      .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec3 sv = vWorldPos - uSiteOrigin; vLocalSite = vec3(dot(sv, uBuccal), dot(sv, uUp), dot(sv, uMesial));`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${gingivaCommon}\n${noiseGLSL}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        // flap window: mesiodistal band over the ridge, buccal + lingual, from crest down to the vestibule
        bool inWindow = abs(vLocalSite.z) < uHalfLen && vLocalSite.y > -uFlapDepth && vLocalSite.y < 8.0 && abs(vLocalSite.x) < 9.0;
        if (uFlapOpen > 0.001 && inWindow) discard;
        if (uCapRadius > 0.0 && vLocalSite.y > -1.0 && length(vLocalSite.xz) < uCapRadius) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float g1 = fbm(vWorldPos * 1.4); float g2 = vnoise(vWorldPos * 9.0);
        // attached gingiva slightly paler & stippled near the crest, alveolar mucosa redder apically
        float keratin = smoothstep(-5.0, 1.0, vLocalSite.y);
        vec3 pale = vec3(0.60, 0.22, 0.24); vec3 deep = vec3(0.46, 0.10, 0.13);
        diffuseColor.rgb = mix(deep, pale, keratin * 0.85 + 0.08) * (0.86 + 0.20 * g1 + 0.06 * g2);
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.55, 0.20, 0.22);`);
  };
  mat.customProgramCacheKey = () => "gingiva-v1";
  return mat;
}

/** Flap piece: the gingiva shell inside the window, hinged and rotated by uFlapOpen. */
export function makeFlapMaterial(uniforms: FlapUniforms, hingeSign: 1 | -1) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#c9707a"), roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: new THREE.Color("#ffb3b3"),
    side: THREE.DoubleSide, transparent: true,
  });
  const side = hingeSign > 0 ? "1.0" : "-1.0";
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${gingivaCommon}\nvec3 flapPos; varying vec3 vOrigSite; varying float vOuter;`)
      // rotate position AND normal about the hinge before the normal is consumed by the lighting chunks
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        {
          vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 sv = wp - uSiteOrigin;
          vec3 ls = vec3(dot(sv, uBuccal), dot(sv, uUp), dot(sv, uMesial));
          vOrigSite = ls;
          float side = ${side};
          float hingeY = ${hingeSign > 0 ? "-uFlapDepth + 0.8" : "-uFlapDepth * 0.72"};
          float hingeX = side * ${hingeSign > 0 ? "6.2" : "5.6"};
          float u = max(0.0, ls.y - hingeY);
          float maxAng = ${hingeSign > 0 ? "1.35" : "1.05"};
          // outward reflection: buccal flap turns toward +x (buccal), lingual flap toward -x
          float ang = -side * uFlapOpen * (maxAng * smoothstep(0.0, 1.0, min(1.0, u / 3.0)) + 0.05 * u * uFlapOpen);
          vec2 rel = vec2(ls.x - hingeX, ls.y - hingeY);
          float c = cos(ang), s = sin(ang);
          vec2 rot = vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);
          ls.x = hingeX + rot.x + side * 1.4 * uFlapOpen * smoothstep(0.0, 1.0, min(1.0, u / 2.0)); ls.y = hingeY + rot.y + 0.3 * uFlapOpen;
          vec3 nw = uSiteOrigin + uBuccal * ls.x + uUp * ls.y + uMesial * ls.z;
          flapPos = (inverse(modelMatrix) * vec4(nw, 1.0)).xyz;
          vec3 nWorld = normalize(mat3(modelMatrix) * objectNormal);
          // keep only the outer (mucosal) surface of the shell so the reflected flap reads as one membrane
          vOuter = dot(nWorld, uBuccal) * side + 0.8 * dot(nWorld, uUp);
          vec3 nl = vec3(dot(nWorld, uBuccal), dot(nWorld, uUp), dot(nWorld, uMesial));
          vec2 nr = vec2(nl.x * c - nl.y * s, nl.x * s + nl.y * c);
          vec3 nw2 = uBuccal * nr.x + uUp * nr.y + uMesial * nl.z;
          objectNormal = normalize(transpose(mat3(modelMatrix)) * nw2);
        }`)
      .replace("#include <begin_vertex>", "vec3 transformed = flapPos;")
      .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec3 sv2 = vWorldPos - uSiteOrigin; vLocalSite = vec3(dot(sv2, uBuccal), dot(sv2, uUp), dot(sv2, uMesial));`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${gingivaCommon}\n${noiseGLSL}\nvarying vec3 vOrigSite; varying float vOuter;`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if (uFlapOpen < 0.001) discard;
        if (vOuter < 0.2) discard;
        bool inWin = abs(vOrigSite.z) < uHalfLen && vOrigSite.y > -uFlapDepth && vOrigSite.y < 8.0 && abs(vOrigSite.x) < 9.0;
        if (!inWin) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float g1 = fbm(vWorldPos * 1.4);
        diffuseColor.rgb = vec3(0.58, 0.20, 0.22) * (0.9 + 0.15 * g1);
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.70, 0.36, 0.34) * (0.9 + 0.15 * g1); // periosteal side`);
  };
  mat.customProgramCacheKey = () => "flap-v5-" + hingeSign;
  return mat;
}

export const toothMaterial = () => new THREE.MeshPhysicalMaterial({
  color: new THREE.Color("#e6dcc6"), roughness: 0.36, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.5,
  sheen: 0.25, sheenColor: new THREE.Color("#fff6e0"), transparent: true, opacity: 1,
});

export const canalMaterial = () => new THREE.MeshPhysicalMaterial({
  color: new THREE.Color("#f2c94c"), emissive: new THREE.Color("#a67c12"), emissiveIntensity: 0.25,
  roughness: 0.5, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide,
});

export const nerveMaterial = (c = "#f2c94c") => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), emissive: new THREE.Color(c), emissiveIntensity: 0.18, roughness: 0.55, transparent: true });

export const metalMaterial = (opts: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color("#cfd6dc"), metalness: 0.92, roughness: 0.28, ...opts });
export const titaniumRough = () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#9aa1a8"), metalness: 0.75, roughness: 0.78 });
export const titaniumPolished = () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#d6dce1"), metalness: 0.95, roughness: 0.18 });
export const darkPlastic = () => new THREE.MeshStandardMaterial({ color: new THREE.Color("#2a2f36"), metalness: 0.1, roughness: 0.5 });
