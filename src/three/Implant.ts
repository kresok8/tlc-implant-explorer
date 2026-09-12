import * as THREE from "three";
import { IMPLANT } from "./siteFrame";
import { titaniumPolished, titaniumRough } from "./materials";

/**
 * Educational representation of a Straumann TLC Ø4.5 RT tissue-level implant (10 mm).
 * Dimensions from Straumann 705650/en: outer Ø4.5, shoulder Ø4.8, smooth shoulder 1.8 mm, 45° bevel 0.55 mm,
 * apical tapered part 2.7 mm / 14°, apical thread Ø3.5, core Ø2.36, thread pitch 1.8 mm, thread depth 0.45 mm,
 * TorcFit connection Ø2.7, depth 2.8 mm (six positions). Not a CAD copy.
 * Local frame: +Y = implant axis pointing coronally; y = 0 at the SLActive/bone-level margin (bottom of the smooth collar).
 */
export function buildImplant(): THREE.Group {
  const g = new THREE.Group();
  const I = IMPLANT;
  const L = I.length;
  const rOut = I.outerDiameter / 2, rCore = rOut - I.threadDepth;
  const rApexT = I.apicalThread / 2, rApexC = I.apicalCore / 2;

  // --- endosseous rough body with helical thread: parametric surface r(y, θ)
  const segY = 260, segT = 72;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], uv: number[] = [];
  const radiusAt = (y: number, theta: number) => {
    // y in [-L, 0]; taper over last taperLength
    const d = -y; // depth from margin
    const taper = THREE.MathUtils.clamp((d - (L - I.taperLength)) / I.taperLength, 0, 1);
    const core = THREE.MathUtils.lerp(rCore, rApexC, taper);
    const crest = THREE.MathUtils.lerp(rOut, rApexT, taper);
    // thread profile: symmetric trapezoid (20° flank), one start
    const phase = ((d / I.pitch) - theta / (Math.PI * 2)) % 1;
    const p = phase < 0 ? phase + 1 : phase;
    const w = 0.5; // thread crest fraction of pitch
    const tri = p < w ? 1 - Math.abs(p / w - 0.5) * 2 : 0;
    const prof = Math.pow(tri, 0.75);
    // fade thread in near the margin (first 0.6 mm is thread run-out) and near apex tip
    const fade = THREE.MathUtils.smoothstep(d, 0.2, 1.0) * (1 - THREE.MathUtils.smoothstep(d, L - 0.6, L));
    return core + (crest - core) * prof * fade;
  };
  for (let i = 0; i <= segY; i++) {
    const y = -L * (i / segY);
    for (let j = 0; j <= segT; j++) {
      const th = (j / segT) * Math.PI * 2;
      let r = radiusAt(y, th);
      // rounded apex
      const d = -y;
      if (d > L - 0.9) r *= Math.sqrt(Math.max(0, 1 - Math.pow((d - (L - 0.9)) / 0.9, 2)));
      pos.push(r * Math.cos(th), y, r * Math.sin(th));
      uv.push(j / segT, i / segY);
    }
  }
  for (let i = 0; i < segY; i++) for (let j = 0; j < segT; j++) {
    const a = i * (segT + 1) + j, b = a + segT + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  body.setIndex(idx);
  body.computeVertexNormals();
  void nor;
  // apical chip flutes: shallow cuts (visual only)
  const rough = titaniumRough();
  rough.bumpMap = noiseTexture(); rough.bumpScale = 0.06; rough.roughness = 0.82; rough.color.set("#8f959b");
  const bodyMesh = new THREE.Mesh(body, rough); bodyMesh.name = "implant"; g.add(bodyMesh);

  // --- polished transmucosal collar: 45° bevel then cylinder (shoulder Ø4.8), smooth shoulder height 1.8
  const profile: THREE.Vector2[] = [];
  profile.push(new THREE.Vector2(rCore, -0.05));
  profile.push(new THREE.Vector2(rOut * 0.98, 0));
  const rSh = I.shoulderDiameter / 2;
  const collarH = I.smoothCollar;
  profile.push(new THREE.Vector2(rSh, collarH - I.bevel));         // slight flare to the shoulder
  profile.push(new THREE.Vector2(rSh, collarH - I.bevel));
  profile.push(new THREE.Vector2(rSh - I.bevel, collarH));           // 45° bevel to the platform
  profile.push(new THREE.Vector2(I.platform / 2, collarH));          // flat top portion
  profile.push(new THREE.Vector2(I.connectionDiameter / 2, collarH));
  // internal TorcFit connection (rendered as inner bore)
  const cd = I.connectionDepth;
  profile.push(new THREE.Vector2(I.connectionDiameter / 2, collarH - cd));
  profile.push(new THREE.Vector2(I.connectionDiameter / 2 - 0.55, collarH - cd - 0.4));
  profile.push(new THREE.Vector2(0.8, collarH - cd - 2.6));
  profile.push(new THREE.Vector2(0.0, collarH - cd - 2.6));
  const collar = new THREE.LatheGeometry(profile, 96);
  const pol = titaniumPolished();
  const collarMesh = new THREE.Mesh(collar, pol); collarMesh.name = "implant"; g.add(collarMesh);
  // six-position anti-rotation ribs inside the bore
  for (let k = 0; k < 6; k++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, cd * 0.7, 0.32), pol);
    const a = (k / 6) * Math.PI * 2;
    rib.position.set(Math.cos(a) * (I.connectionDiameter / 2 - 0.12), collarH - cd * 0.5 - 0.2, Math.sin(a) * (I.connectionDiameter / 2 - 0.12));
    rib.rotation.y = -a; rib.name = "implant"; g.add(rib);
  }
  g.userData.collarTop = collarH;
  return g;
}

let noiseTex: THREE.CanvasTexture | null = null;
export function noiseTexture() {
  if (noiseTex) return noiseTex;
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = 110 + Math.random() * 90; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  noiseTex = new THREE.CanvasTexture(c); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.repeat.set(6, 6);
  return noiseTex;
}

/** RT healing cap, 3 mm: Ø4.8 base sitting on the shoulder, gently domed top, SCS cross-slot. Local +Y up, y = 0 at shoulder. */
export function buildHealingCap(): THREE.Group {
  const g = new THREE.Group();
  const pol = titaniumPolished();
  const r = IMPLANT.shoulderDiameter / 2, h = 3.0;
  const prof = [
    new THREE.Vector2(0, -IMPLANT.connectionDepth + 0.3),
    new THREE.Vector2(IMPLANT.connectionDiameter / 2 - 0.08, -IMPLANT.connectionDepth + 0.3),
    new THREE.Vector2(IMPLANT.connectionDiameter / 2 - 0.08, -0.02),
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r, h - 0.9),
    new THREE.Vector2(r - 0.35, h - 0.25),
    new THREE.Vector2(r - 1.0, h),
    new THREE.Vector2(0.9, h + 0.05),
    new THREE.Vector2(0.9, h - 0.6),
    new THREE.Vector2(0, h - 0.6),
  ];
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), pol); m.name = "healing_cap"; g.add(m);
  // SCS cross slot
  for (const rot of [0, Math.PI / 2]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 0.42), new THREE.MeshStandardMaterial({ color: "#3b4148", metalness: 0.8, roughness: 0.5 }));
    slot.position.y = h - 0.3; slot.rotation.y = rot; slot.name = "healing_cap"; g.add(slot);
  }
  return g;
}
