import * as THREE from "three";
import { BUCCAL, MESIAL, UP } from "./siteFrame";

/* Shared uniforms -------------------------------------------------------- */
export const U = {
  uB: { value: BUCCAL }, uU: { value: UP }, uM: { value: MESIAL },
  /** osteotomy: main radius, leading-step radius, depth, 0 */ uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** bed left by the previous drill (same layout) */ uOld: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** profile drill: depth reached by its flat end, radius at the crest end, radius at the tip end, cylinder height */ uProf: { value: new THREE.Vector4(0, 2.25, 1.55, 1.5) },
  /** head height of the profile drill */ uProfHead: { value: 5.1 },
  /** flap opening 0..1: buccal, lingual */ uOpen: { value: new THREE.Vector2(0, 0) },
  /** tissue spread around the neck and cap 0..1 */ uCap: { value: 0 },
  /** incision: progress along the crest (mesial coordinate reached), visibility */ uCut: { value: new THREE.Vector2(-99, 0) },
  /** bleeding on exposed bone 0..1 */ uBleed: { value: 0 },
  /** section view: 1 = active */ uSection: { value: 0 },
  uTime: { value: 0 }, uNoise: { value: null as THREE.Data3DTexture | null },
};

/** 32 mm tile of value noise as a 3D texture: one fetch instead of eight hashes per sample */
const noiseVolume = (() => { const n = 32, d = new Uint8Array(n * n * n); let q = 1234567; for (let i = 0; i < d.length; i++) { q = (q * 16807) % 2147483647; d[i] = (q >> 8) & 255; } const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
const noise = /* glsl */ `
  uniform highp sampler3D uNoise;
  float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return texture(uNoise, (i+f+.5)/32.).r; }
  float fbm(vec3 p){ return .55*vn(p)+.29*vn(p*2.03+7.1)+.16*vn(p*4.1+3.3); }
`;
U.uNoise.value = noiseVolume;
const siteGLSL = /* glsl */ `
  uniform vec3 uB; uniform vec3 uU; uniform vec3 uM;
  vec3 toSite(vec3 p){ return vec3(dot(p,uB), dot(p,uU), dot(p,uM)); }
  vec3 fromSite(vec3 l){ return uB*l.x + uU*l.y + uM*l.z; }
`;
/** Radius of the prepared bed at depth t below the crest: stepped twist drill with conical point, plus the profile-drill cone. */
const holeGLSL = /* glsl */ `
  uniform vec4 uHole; uniform vec4 uOld; uniform vec4 uProf; uniform float uProfHead;
  float twist(vec4 h, float t){ if (h.x < .01 || t > h.z) return 0.; float up = h.z - t; return min(up > 2.9 ? h.x : h.y, up*1.732 + .02); }
  float bedRadius(float t){
    float r = max(twist(uHole, t), twist(uOld, t));
    if (uProf.x > .01 && t < uProf.x) { float y = uProf.x - t; float c = uProfHead - uProf.w; r = max(r, y > c ? uProf.y : mix(uProf.z, uProf.y, clamp(y/c, 0., 1.))); }
    return r;
  }
  /** > 0 inside bone, <= 0 inside the prepared bed; site coordinates */
  float bedDistance(vec3 l){ float t = -l.y; return length(l.xz) - bedRadius(max(t, 0.)); }
`;
/** Extra light for soft tissue and dentine: light that bleeds past the terminator, tinted by blood. */
const scatter = (tint: string, k: number) => /* glsl */ `
  #if NUM_DIR_LIGHTS > 0
    { float nl = dot(normal, directionalLights[0].direction); float w = max(0., smoothstep(-.55,.7,nl) - clamp(nl,0.,1.));
      reflectedLight.directDiffuse += w * ${tint} * directionalLights[0].color * diffuseColor.rgb * ${k.toFixed(2)}; }
  #endif
`;
const occlude = (direct: number, amb = 0.5) => /* glsl */ `
  reflectedLight.indirectDiffuse *= vAO*${amb.toFixed(2)}; reflectedLight.indirectSpecular *= mix(vAO, 1., .15)*${(amb * 0.9).toFixed(2)};
  reflectedLight.directDiffuse *= mix(1., vAO, ${direct.toFixed(2)}); reflectedLight.directSpecular *= mix(1., vAO, .6);
`;
/** procedural micro relief, from the screen-space gradient of a height field in mm */
const bumpGLSL = /* glsl */ `
  vec3 bump(vec3 n, vec3 viewPos, float hgt, float k){ vec3 dx = dFdx(viewPos), dy = dFdy(viewPos); float hx = dFdx(hgt), hy = dFdy(hgt);
    vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 g = sign(det)*(hx*r1 + hy*r2); return normalize(abs(det)*n - k*g); }
`;

function patch(m: THREE.Material, key: string, edit: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, m.userData.uniforms ?? {}); edit(s); }; m.customProgramCacheKey = () => key; return m;
}
const vsHead = (extra = "") => `#include <common>\nattribute vec4 _data; varying vec4 vData; varying vec3 vP; varying float vAO; ${extra}`;
const fsHead = (extra = "") => `#include <common>\nvarying vec4 vData; varying vec3 vP; varying float vAO; ${extra}`;

/* Bone ------------------------------------------------------------------- */
/** X-ray amount per material: 0 = solid, 1 = translucent shell that keeps its silhouette */
export interface Ghost { uGhost: { value: number }; uAlpha: { value: number } }
const ghostUniforms = (): Ghost => ({ uGhost: { value: 0 }, uAlpha: { value: 1 } });
const ghostGLSL = /* glsl */ `
  { float rim = 1. - abs(dot(normalize(vViewPosition), normal)); float shell = mix(.10, .85, pow(rim, 2.2)); diffuseColor.a = uAlpha * mix(1., shell, uGhost); }
`;
export function boneMaterial(withBed: boolean) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#d3bd92", roughness: 0.56, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.45, envMapIntensity: 0.55 });
  m.userData.uniforms = ghostUniforms();
  return patch(m, "bone2" + withBed, (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", vsHead()).replace("#include <begin_vertex>", "#include <begin_vertex>\nvData=_data; vAO=_data.x; vP=position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", fsHead(`uniform float uGhost; uniform float uAlpha; uniform float uBleed;\n${noise}\n${bumpGLSL}`) + `\n${siteGLSL}\n${holeGLSL}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nvec3 sl = toSite(vP); float bed = bedDistance(sl);${withBed ? "\nif (sl.y > -12. && sl.y < 3. && bed < 0.) discard;" : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float n1 = fbm(vP*.55), n2 = fbm(vP*2.6), pores = smoothstep(.80,.92, vn(vP*vec3(3.6,2.2,3.6)))*smoothstep(.42,.62,fbm(vP*.9+5.));
        diffuseColor.rgb *= mix(vec3(.90,.84,.76), vec3(1.06,1.03,.98), n1);
        diffuseColor.rgb *= .95 + .10*n2;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.27,.17), clamp((.47 - vData.y)*1.9, 0., .42));   // stain in the concavities
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93,.86,.72), clamp((vData.y - .56)*1.3, 0., .35));     // worn ridges
        diffuseColor.rgb *= 1. - .26*pores;
        // exposed crest: moist, pinpoint bleeding from cortical perforations
        float field = uBleed * smoothstep(11.,4., length(vec2(sl.x*.8, sl.z))) * smoothstep(-8.,-1., sl.y);
        float spots = smoothstep(.80,.93, vn(vP*2.6 + 4.)) * smoothstep(.45,.7, vn(vP*.8));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46,.05,.035), field*(.10 + .55*spots));
        ${withBed ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.10,.06), .55*smoothstep(.45,0.,bed)*step(.05,uHole.x+uOld.x+uProf.x)*smoothstep(-3.,0.,sl.y));" : ""}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor, .26, field*.75) + .16*(n2-.5), .15, 1.);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\nnormal = bump(normal, -vViewPosition, fbm(vP*1.9)*.09 - pores*.03, 1.);`)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + scatter("vec3(.55,.30,.16)", 0.35) + occlude(0.45))
      .replace("#include <opaque_fragment>", ghostGLSL + "\n#include <opaque_fragment>");
  });
}

/* Gingiva ---------------------------------------------------------------- */
/**
 * One continuous mucosal shell. The incision seam is cut into the mesh; `side` (+1 buccal, -1 lingual) says which
 * flap a vertex belongs to. Everything the tissue does is an analytic deformation, so edges stay clean.
 */
const deformGLSL = /* glsl */ `
  uniform vec2 uOpen; uniform float uCap;
  float neckRadius(float u){ return u < 0. ? 2.27 : u < 1.8 ? mix(2.27, 2.42, u/1.8) : u < 2.65 ? mix(2.42, 2.80, smoothstep(1.8,2.65,u)) : 2.80; }
  float sulcusLine(float m){ return 2.8*smoothstep(5., 8.2, -m) + 2.3*smoothstep(5.2, 8.6, m)*(1. - smoothstep(8.8, 10.6, m)); }
  vec3 deform(vec3 w, float side){
    if (side == 0.) return w;
    vec3 l = toSite(w);
    // --- margins spread around the smooth neck and the healing cap
    if (uCap > 0.) {
      float a = max(l.x*side, 0.), D = 5.6, R = neckRadius(l.y)*uCap, q = R*R - l.z*l.z;
      float slit = sqrt(.5*(q + sqrt(q*q + .7)))*(1. - smoothstep(R*.96, R*1.5 + .01, abs(l.z)))*uCap; float up = smoothstep(-1.4, .1, l.y);
      if (a < D) a = slit*up + a*(1. - slit*up/D);
      l.x = side*a; l.y += .22*uCap*up*exp(-pow((length(vec2(a,l.z)) - R - .35)/.7, 2.));          // slight cuff against the cap
    }
    float open = side > 0. ? uOpen.x : uOpen.y;
    if (open > 0.) {
      // reflection fades out towards the papillae mesial of 45 and distal of 47: an envelope flap without releasing cuts
      // the buccal margin follows the sulcus of 47 and 45: tissue left between the cut and the root surface is taken back to that line
      if (side > 0.) l.x = mix(l.x, max(l.x, sulcusLine(l.z)), smoothstep(0., .25, open));
      float mc = l.z - .6; float along = 1. - smoothstep(1.6, mc > 0. ? 11.3 : 13.4, abs(mc));
      vec2 hinge = side > 0. ? vec2(8.2,-6.6) : vec2(-6.4,-5.6);
      vec2 r = l.xy - hinge; float s = length(r);
      float sector = side > 0. ? smoothstep(-.6, 2.2, r.y - r.x*.35) : smoothstep(-.6, 2.2, r.y + r.x*.35);
      float ang = (side > 0. ? -1.66 : 1.02) * open * along * sector * smoothstep(0., 3.4, s);
      ang += (side > 0. ? -.055 : .04) * open * along * max(s-5.,0.);                               // the free margin curls a little
      // rounded corners where the crestal cut meets the sulcus of 45 and 47
      float corner = exp(-pow((l.z + 5.6)/2.4, 2.)) + exp(-pow((l.z - 6.6)/2.4, 2.)); r *= 1. - .34*corner*open*smoothstep(4.5, 11., s);
      float c = cos(ang), n = sin(ang); r = mat2(c, n, -n, c) * r;
      l.xy = hinge + r + vec2(side*1.6, .15)*open*along*sector;
    }
    return fromSite(l);
  }
`;
export function gingivaMaterial(section = false) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, envMapIntensity: 0.6, side: THREE.DoubleSide });
  if (section) { m.clearcoat = 0; m.roughness = 0.8; }
  m.userData.uniforms = ghostUniforms();
  return patch(m, "ging2" + section, (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", vsHead(`varying float vSide; varying float vPer; varying vec3 vQ;\n${siteGLSL}\n${deformGLSL}`))
      .replace("#include <beginnormal_vertex>", /* glsl */ `
        float code = floor(_data.w*5. + .5); vPer = mod(code, 2.); float side = floor(code*.5) - 1.; vSide = side;
        vec3 q0 = deform(position, side); vec3 objectNormal = normal;
        if (side != 0. && (uOpen.x + uOpen.y + uCap) > 0.) {
          vec3 t1 = normalize(cross(normal, abs(normal.y) < .9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.))), t2 = cross(normal, t1); float e = .12;
          objectNormal = normalize(cross(deform(position + t1*e, side) - q0, deform(position + t2*e, side) - q0)); }
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3( tangent.xyz );
        #endif`)
      .replace("#include <begin_vertex>", "vec3 transformed = q0; vData = _data; vAO = _data.x; vP = position; vQ = q0;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", fsHead(`varying float vSide; varying float vPer; varying vec3 vQ; uniform float uGhost; uniform float uAlpha; uniform vec2 uOpen; uniform vec2 uCut; uniform float uCap;\n${noise}\n${bumpGLSL}`) + `\n${siteGLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 sl = toSite(vP); float per = step(.5, vPer);
        if (vSide > .5 && uOpen.x > .05 && abs(sl.z) < 10.6 && abs(sl.z) > 5. && sl.x < (sl.z < 0. ? 2.8*smoothstep(5., 8.2, -sl.z) : 2.3*smoothstep(5.2, 8.6, sl.z)*(1. - smoothstep(8.8, 10.6, sl.z))) + .12) per = 1.;   // cut edge along the sulcus: raw tissue
        vec3 q = vQ;                                                                             // texture follows the moved tissue, so a stretched flap does not streak
        float big = fbm(q*.42), mid = fbm(q*1.5+9.), fine = fbm(q*4.6);
        vec3 attached = mix(vec3(.475,.205,.175), vec3(.575,.300,.258), mid);                    // coral pink, keratinised
        vec3 mucosa   = mix(vec3(.330,.082,.068), vec3(.415,.140,.112), mid);                    // darker, thinner alveolar mucosa
        float ker = smoothstep(.0, 1., vData.y + (big-.5)*.55 + (mid-.5)*.25);
        vec3 c = mix(mucosa, attached, ker);
        c = mix(c, vec3(.62,.36,.31), .40*ker*smoothstep(.45,.75,big));
        c = mix(c, vec3(.43,.125,.105), .50*vData.z*(.6+.4*mid));                                // free margin next to enamel
        c *= .95 + .10*fine;
        // cut tissue and periosteal side
        vec3 raw = mix(vec3(.33,.045,.036), vec3(.47,.125,.092), fine); raw = mix(raw, vec3(.56,.33,.26), smoothstep(.66,.86, vn(q*vec3(4.,1.6,4.)))*.28);
        c = mix(c, raw, per);
        // incision line: opens behind the blade, stays visible as a fine red line
        float along = smoothstep(uCut.x + .25, uCut.x - .25, sl.z) * step(-7.2, sl.z) * uCut.y;
        float d = abs(sl.x) ; float line = along * smoothstep(-1., .5, sl.y) * (1. - per);
        c = mix(c, vec3(.30,.018,.014), line*smoothstep(.17, .05, d)); c = mix(c, vec3(.56,.09,.065), line*.55*smoothstep(1.3,.1,d));
        diffuseColor.rgb = c;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(.34,.50,ker) + .10*(fine-.5) - .12*per, .12, 1.);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float stip = smoothstep(.35,.75, vn(q*3.4))*ker*(1.-per); normal = bump(normal, -vViewPosition, stip*.030 + fine*.026 + per*fbm(q*3.)*.12, 1.);`)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + scatter("vec3(1.,.26,.18)", 0.6) + occlude(0.4, 0.5))
      .replace("#include <opaque_fragment>", ghostGLSL + "\n#include <opaque_fragment>");
    if (section) s.fragmentShader = s.fragmentShader.replace("diffuseColor.rgb = c;", `diffuseColor.rgb = mix(vec3(.42,.10,.080), vec3(.60,.285,.235), smoothstep(.3,.7,fbm(q*vec3(2.,1.,2.)))); diffuseColor.rgb *= .9 + .2*fine;`);
  });
}

/* Teeth ------------------------------------------------------------------ */
export function toothMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.27, metalness: 0, clearcoat: 0.75, clearcoatRoughness: 0.12, envMapIntensity: 0.75 });
  m.userData.uniforms = ghostUniforms();
  return patch(m, "tooth2", (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", vsHead()).replace("#include <begin_vertex>", "#include <begin_vertex>\nvData=_data; vAO=_data.x; vP=position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", fsHead(`uniform float uGhost; uniform float uAlpha;\n${noise}\n${bumpGLSL}`))
      .replace("#include <color_fragment>", `#include <color_fragment>
        float cr = vData.y*2.-1., n = fbm(vP*.8), f = fbm(vP*3.);                                  // -1 root .. 0 cervical .. 1 cusp
        vec3 root = vec3(.62,.49,.32), neck = vec3(.66,.535,.355), body = vec3(.735,.645,.49), cusp = vec3(.72,.67,.565);
        vec3 c = mix(neck, body, smoothstep(.02,.42,cr)); c = mix(c, cusp, smoothstep(.55,1.,cr)*.8); c = mix(root, c, smoothstep(-.22,.10,cr));
        c *= .95 + .10*n; float fiss = clamp((.47 - vData.z)*3.2, 0., 1.)*smoothstep(.45,.7,cr); c = mix(c, vec3(.55,.42,.27), fiss*.55);
        diffuseColor.rgb = c;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(.62, .22 + .12*f, smoothstep(-.1,.05,cr));")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bump(normal, -vViewPosition, f*.018, 1.);")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + scatter("vec3(.85,.52,.30)", 0.4) + occlude(0.35))
      .replace("#include <opaque_fragment>", ghostGLSL + "\n#include <opaque_fragment>");
  });
}

/* Section through the implant axis --------------------------------------- */
/** Flat cap with cortical plate, trabecular bone and canal, cut out exactly where the bed has been prepared. */
export function sectionMaterial(tex: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  m.userData.uniforms = { uTex: { value: tex } };
  return patch(m, "section2", (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP; varying vec2 vT;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = (modelMatrix*vec4(position,1.)).xyz; vT = uv;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vP; varying vec2 vT; uniform sampler2D uTex;\n${noise}\n${bumpGLSL}\n${siteGLSL}\n${holeGLSL}
        float web(vec3 p){ vec3 i=floor(p), f=fract(p); float a=9.,b=9.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 o=vec3(x,y,z); vec3 r=o+vec3(h31(i+o),h31(i+o+17.),h31(i+o+43.))-f; float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return sqrt(b)-sqrt(a); }`)
      .replace("#include <clipping_planes_fragment>", `vec4 sx = (texture2D(uTex, vT) - .5)*8.; vec3 sl = toSite(vP); float bone = sx.r; if (bone > 0.) discard; float bed = bedDistance(sl); if (sl.y > -12. && bed < 0.) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float t = -bone; float cort = mix(2.7, 1.15, smoothstep(-15.,-.5, sl.y)); cort *= mix(1., 1.2, smoothstep(0.,6.,sl.x)); float n = fbm(vP*1.4);
        float isC = 1. - smoothstep(cort-.35, cort+.55, t + (n-.5)*1.1);
        float w = web(vP*vec3(.92,.92,.92) + (n-.5)*.7); float strut = 1. - smoothstep(.10,.24, w);
        vec3 marrow = mix(vec3(.34,.105,.06), vec3(.47,.20,.105), fbm(vP*2.2)); vec3 bonec = vec3(.74,.61,.41);
        vec3 c = mix(marrow, bonec, strut); vec3 cortex = mix(vec3(.68,.555,.36), vec3(.79,.675,.475), n); c = mix(c, cortex, isC);
        c = mix(c, vec3(.80,.69,.49), smoothstep(.55,.0, sx.g)*step(0., sx.g));                    // cortical rim of the canal
        c = mix(c, vec3(.60,.16,.10), .5*smoothstep(.4,0.,bed)*step(.05,bedRadius(max(-sl.y,0.))));
        float cn = -sx.g; c = mix(c, vec3(.17,.07,.045), smoothstep(-.02,.10,cn));               // canal lumen with the nerve inside
        float fas = smoothstep(.10,.30, web(vP*2.6)); c = mix(c, mix(vec3(.55,.36,.07), vec3(.90,.66,.20), fas), smoothstep(.34,.44,cn));
        diffuseColor.rgb = c;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bump(normal, -vViewPosition, strut*.35*(1.-isC), 1.);");
  });
}
/** Wall of the prepared bed, seen from inside: cortical ring at the top, bleeding cancellous bone below. */
export function bedWallMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, metalness: 0, side: THREE.BackSide, envMapIntensity: 0.4 });
  return patch(m, "bed2", (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = (modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vP;\n${noise}\n${siteGLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 sl = toSite(vP); float d = -sl.y, n = fbm(vP*2.4); float cort = 1. - smoothstep(1.1,1.9, d + (n-.5)); float por = smoothstep(.30,.72, vn(vP*4.6)*.6 + vn(vP*9.)*.4);
        vec3 can = mix(vec3(.60,.33,.20), vec3(.27,.055,.035), por); diffuseColor.rgb = mix(can, vec3(.78,.62,.43), cort); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.38,.045,.03), .35*smoothstep(.4,.7,n));
        diffuseColor.rgb *= mix(1., .16, smoothstep(0., 9., d));`);
  });
}

/* Nerves and canal ------------------------------------------------------- */
export function nerveMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: "#eebf3e", roughness: 0.42, metalness: 0, clearcoat: 0.4, emissive: "#8a5a08", emissiveIntensity: 0.25, transparent: true });
  return m;
}
export const canalMaterial = () => { const m = new THREE.MeshPhysicalMaterial({ color: "#f3cf63", emissive: "#a5700c", emissiveIntensity: 0.35, roughness: 0.35, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.FrontSide }); return m; };

/** JS twin of bedRadius(), used to build the wall mesh */
export function bedProfile(): [number, number][] {
  const h = U.uHole.value, o = U.uOld.value, p = U.uProf.value, H = U.uProfHead.value; const end = Math.max(h.x > 0.01 ? h.z : 0, o.x > 0.01 ? o.z : 0, p.x); if (end < 0.05) return [];
  const twist = (q: THREE.Vector4, t: number) => { if (q.x < 0.01 || t > q.z) return 0; const up = q.z - t; return Math.min(up > 2.9 ? q.x : q.y, up * 1.732 + 0.02); };
  const r = (t: number) => { let x = Math.max(twist(h, t), twist(o, t)); if (p.x > 0.01 && t < p.x) { const y = p.x - t, c = H - p.w; x = Math.max(x, y > c ? p.y : p.z + (p.y - p.z) * Math.min(1, y / c)); } return x; };
  const out: [number, number][] = [[0, -end]]; for (let i = 1; i <= 64; i++) { const t = end * (1 - i / 64); out.push([Math.max(0.01, r(Math.min(t, end - 1e-3)) * 0.995), -t]); } out.push([out[out.length - 1][0], 0.05]); return out;
}
