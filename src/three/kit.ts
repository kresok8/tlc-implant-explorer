import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Modelling kit shared by every instrument. Units are millimetres.
 * Convention: working tip at the origin, handle or shank along +Y.
 */

/* ------------------------------------------------------------------ textures */
function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!); return c;
}
const memo = new Map<string, unknown>();
const once = <T>(key: string, make: () => T): T => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key) as T; };

function rand(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/** fine circumferential machining lines (lathe parts: v runs along the axis) */
const machinedRoughness = () => once("tx-mach", () => {
  const r = rand(7);
  const t = new THREE.CanvasTexture(canvas(8, 512, (c) => { for (let y = 0; y < 512; y++) { const v = 150 + r() * 90; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, y, 8, 1); } }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
});
/** isotropic micro-grain, used as roughness/bump for satin and blasted finishes */
const grain = () => once("tx-grain", () => {
  const r = rand(11);
  const t = new THREE.CanvasTexture(canvas(256, 256, (c) => { const im = c.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = 140 + r() * 110; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
});

/* ----------------------------------------------------------------- materials */
const std = (key: string, p: THREE.MeshStandardMaterialParameters) => once("m-" + key, () => new THREE.MeshStandardMaterial(p));
export const mat = {
  /** polished surgical stainless steel */
  steel: () => std("steel", { color: "#c9ced2", metalness: 1, roughness: 0.24, roughnessMap: machinedRoughness() }),
  /** satin / glass-bead finished stainless steel: most hand instruments */
  satin: () => std("satin", { color: "#b9bfc4", metalness: 1, roughness: 0.46, roughnessMap: grain() }),
  /** mirror-polished steel: blade bevels, needle, scissor edges */
  mirror: () => std("mirror", { color: "#dfe4e8", metalness: 1, roughness: 0.1 }),
  darkSteel: () => std("darksteel", { color: "#6d7378", metalness: 1, roughness: 0.4, roughnessMap: grain() }),
  /** anodised / TAN grey gauge titanium */
  tan: () => std("tan", { color: "#6f6d68", metalness: 0.95, roughness: 0.42, roughnessMap: grain() }),
  /** machined titanium: implant collar, healing cap */
  titanium: () => std("ti", { color: "#cbccce", metalness: 1, roughness: 0.4, roughnessMap: machinedRoughness() }),
  /** SLActive: matt, dark, micro-rough endosseous surface */
  sla: () => std("sla", { color: "#7f8184", metalness: 0.62, roughness: 0.8, bumpMap: grain(), bumpScale: 0.25 }),
  black: () => std("black", { color: "#15171a", metalness: 0.05, roughness: 0.55 }),
  laser: () => std("laser", { color: "#23262a", metalness: 0.55, roughness: 0.6 }),
  silicone: (c = "#2c3035") => std("sil" + c, { color: c, metalness: 0, roughness: 0.72 }),
  paint: (c: string) => std("paint" + c, { color: c, metalness: 0.15, roughness: 0.38 }),
  enamelWhite: () => std("white", { color: "#e9ebec", metalness: 0, roughness: 0.42 }),
  rubber: (c = "#8d9296") => std("rub" + c, { color: c, metalness: 0, roughness: 0.85 }),
  clear: (c = "#e6eff5", opacity = 0.28) => once("m-clear" + c + opacity, () => new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: THREE.DoubleSide })),
  screen: () => std("screen", { color: "#05090c", metalness: 0.1, roughness: 0.18 }),
};

/* ------------------------------------------------------------------ geometry */
export type RY = [r: number, y: number];

/** Lathe with real machined edges: normals split where the profile turns by more than `crease` degrees. */
export function latheGeometry(profile: RY[], seg = 64, crease = 26): THREE.BufferGeometry {
  const pts = profile.filter((p, i) => i === 0 || Math.hypot(p[0] - profile[i - 1][0], p[1] - profile[i - 1][1]) > 1e-5);
  const nrm: [number, number][] = [];                       // per segment, outward for profiles listed bottom -> top
  for (let i = 0; i < pts.length - 1; i++) { const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy) || 1; nrm.push([dy / l, -dr / l]); }
  const rows: { r: number; y: number; nr: number; ny: number; v: number }[] = []; const breaks: number[] = [];
  let len = 0; const cosC = Math.cos(THREE.MathUtils.degToRad(crease));
  for (let i = 0; i < pts.length; i++) {
    if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const a = nrm[i - 1], b = nrm[i];
    const push = (n: [number, number]) => rows.push({ r: Math.max(0, pts[i][0]), y: pts[i][1], nr: n[0], ny: n[1], v: len });
    if (!a) push(b); else if (!b) push(a);
    else if (a[0] * b[0] + a[1] * b[1] < cosC) { push(a); breaks.push(rows.length); push(b); }
    else { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; push([x / l, y / l]); }
  }
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
  for (const q of rows) for (let j = 0; j <= seg; j++) { const t = (j / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); P.push(q.r * c, q.y, q.r * s); N.push(q.nr * c, q.ny, q.nr * s); U.push(j / seg, q.v / 12); }
  const brk = new Set(breaks);
  for (let i = 0; i < rows.length - 1; i++) { if (brk.has(i + 1)) continue; for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
export const lathe = (profile: RY[], m: THREE.Material, seg = 64, crease = 26) => new THREE.Mesh(latheGeometry(profile, seg, crease), m);

/** Straight cylinder/cone with chamfered ends, from y0 to y1. */
export const rod = (r0: number, r1: number, y0: number, y1: number, m: THREE.Material, chamfer = 0.12, seg = 40) =>
  lathe([[0, y0], [Math.max(0, r0 - chamfer), y0], [r0, y0 + chamfer], [r1, y1 - chamfer], [Math.max(0, r1 - chamfer), y1], [0, y1]], m, seg);

/** Tube along a smooth curve with a radius that may vary along its length (t = 0..1). Ends are closed. */
export function tube(points: THREE.Vector3[], radius: number | ((t: number) => number), m: THREE.Material, segs = 64, radial = 14, tension = 0.5) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", tension);
  const f = curve.computeFrenetFrames(segs, false); const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const R = typeof radius === "number" ? () => radius : radius;
  const c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) { const t = i / segs, r = R(t); curve.getPointAt(t, c); for (let j = 0; j <= radial; j++) { const a = (j / radial) * Math.PI * 2; n.copy(f.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)); P.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); N.push(n.x, n.y, n.z); U.push(j / radial, t); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const [i, s] of [[0, 1], [segs, -1]] as const) { const base = P.length / 3; curve.getPointAt(i / segs, c); const tg = f.tangents[i]; P.push(c.x, c.y, c.z); N.push(-tg.x * s, -tg.y * s, -tg.z * s); U.push(0, 0); for (let j = 0; j <= radial; j++) { const k = (i * (radial + 1) + j) * 3; P.push(P[k], P[k + 1], P[k + 2]); N.push(-tg.x * s, -tg.y * s, -tg.z * s); U.push(0, 0); } for (let j = 0; j < radial; j++) I.push(...(s > 0 ? [base, base + 2 + j, base + 1 + j] : [base, base + 1 + j, base + 2 + j])); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return new THREE.Mesh(g, m);
}

export interface Section { /** centre */ p: [number, number, number]; /** full width along `x`, full thickness along `z` */ w: number; t: number; /** superellipse exponent: 2 = ellipse, 4+ = rounded rectangle */ n?: number; /** unit width direction, default +X */ x?: [number, number, number] }
/** Loft of superellipse sections: forged handles, shanks, blades, elevator tips. Sections are smoothly interpolated. */
export function loft(sections: Section[], m: THREE.Material, segs = 60, radial = 28, smooth = true) {
  const k = sections.length; const pos = new THREE.CatmullRomCurve3(sections.map((s) => new THREE.Vector3(...s.p)), false, "centripetal");
  const lerpA = (get: (s: Section) => number, u: number) => { const x = u * (k - 1), i = Math.min(k - 2, Math.floor(x)); let f = x - i; if (smooth) f = f * f * (3 - 2 * f); return get(sections[i]) * (1 - f) + get(sections[i + 1]) * f; };
  const P: number[] = [], U: number[] = [], I: number[] = []; const c = new THREE.Vector3(), tg = new THREE.Vector3(), x = new THREE.Vector3(), z = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs; pos.getPoint(u, c); pos.getTangent(u, tg);
    x.set(lerpA((s) => (s.x ?? [1, 0, 0])[0], u), lerpA((s) => (s.x ?? [1, 0, 0])[1], u), lerpA((s) => (s.x ?? [1, 0, 0])[2], u)); x.addScaledVector(tg, -x.dot(tg)).normalize(); z.crossVectors(x, tg).normalize();
    const w = lerpA((s) => s.w, u) / 2, t = lerpA((s) => s.t, u) / 2, n = lerpA((s) => s.n ?? 2, u);
    for (let j = 0; j <= radial; j++) { const a = (j / radial) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); const X = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n) * w, Z = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n) * t; P.push(c.x + x.x * X + z.x * Z, c.y + x.y * X + z.y * Z, c.z + x.z * X + z.z * Z); U.push(j / radial, u * 4); }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const i of [0, segs]) { const o = i * (radial + 1), base = P.length / 3; let cx = 0, cy = 0, cz = 0; for (let j = 0; j < radial; j++) { cx += P[(o + j) * 3]; cy += P[(o + j) * 3 + 1]; cz += P[(o + j) * 3 + 2]; } P.push(cx / radial, cy / radial, cz / radial); U.push(0, 0); for (let j = 0; j <= radial; j++) { P.push(P[(o + j) * 3], P[(o + j) * 3 + 1], P[(o + j) * 3 + 2]); U.push(0, 0); } for (let j = 0; j < radial; j++) I.push(...(i === 0 ? [base, base + 2 + j, base + 1 + j] : [base, base + 1 + j, base + 2 + j])); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  // close the normal seam
  const N = g.getAttribute("normal") as THREE.BufferAttribute; for (let i = 0; i <= segs; i++) { const a = i * (radial + 1), b = a + radial; const nx = N.getX(a) + N.getX(b), ny = N.getY(a) + N.getY(b), nz = N.getZ(a) + N.getZ(b), l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(a, nx / l, ny / l, nz / l); N.setXYZ(b, nx / l, ny / l, nz / l); }
  return new THREE.Mesh(g, m);
}

/** Flat part cut from a 2D outline (XY plane), centred on Z, with a small bevel so edges catch the light. */
export function plate(shape: THREE.Shape, thickness: number, m: THREE.Material, bevel = 0.12, curveSegments = 24) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, thickness - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments });
  g.translate(0, 0, -Math.max(0.01, thickness - bevel * 2) / 2); return new THREE.Mesh(g, m);
}
export const rbox = (w: number, h: number, d: number, r: number, m: THREE.Material) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)), m);
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
export const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };

/** Laser-marked text wrapped on a cylinder of radius r, reading along the axis. */
export function engraving(text: string, r: number, y: number, height: number, length: number, color = "#24272b", along = true) {
  const key = `eng-${text}-${along}`;
  const tx = once(key, () => { const t = new THREE.CanvasTexture(canvas(512, 96, (c) => { c.clearRect(0, 0, 512, 96); c.fillStyle = color; c.font = "600 64px 'Helvetica Neue', Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 256, 50, 500); })); t.anisotropy = 4; return t; });
  const arc = along ? height / r : length / r;
  const g = new THREE.CylinderGeometry(r, r, along ? length : height, 16, 1, true, -arc / 2, arc);
  if (along) { const uv = g.getAttribute("uv") as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, 1 - v, u); } }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.y = y; return m;
}

/** Straight six-lobed (Torx-type) outline used by the SCS recess and driver, and scaled for TorcFit. */
export function lobedShape(rOuter: number, rInner: number, lobes = 6, steps = 12) {
  const s = new THREE.Shape(); const n = lobes * steps;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = rInner + (rOuter - rInner) * (0.5 + 0.5 * Math.cos(a * lobes)); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  return s;
}

/* --------------------------------------------------------------- environment */
/** Dark operating-theatre studio: overhead light, two strip boxes and a cool fill. Gives metal long clean highlights. */
export function studioEnvironment(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene(); const em = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  // graded walls: light grey above, darker towards the floor, so cylinders read as steel instead of black
  const g = new THREE.SphereGeometry(12, 32, 24), P = g.getAttribute("position"), C = new Float32Array(P.count * 3), top = new THREE.Color("#b9c2ca"), mid = new THREE.Color("#838c95"), low = new THREE.Color("#6b645e"), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 12; if (y > 0) c.lerpColors(mid, top, y); else c.lerpColors(mid, low, Math.min(1, -y * 1.6)); c.toArray(C, i * 3); } g.setAttribute("color", new THREE.BufferAttribute(C, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (w: number, h: number, p: [number, number, number], c2: string, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), em(c2, k)); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  box(7, 7, [0, 7.4, 1], "#fff6ea", 5.5); box(2.4, 9, [-8.6, 2, 3.4], "#ffffff", 3.8); box(1.4, 8, [8.8, 1.4, -2], "#dbe8ff", 3); box(1.2, 6, [3.2, 1, 9], "#ffffff", 2.4); box(0.8, 7, [-3, 1, -9], "#e8eef4", 2.2);
  // black flags sharpen the edges of the reflections
  box(0.9, 9, [-6.2, 1, 6.6], "#23282d", 1); box(0.9, 9, [7.4, 1, 4.6], "#23282d", 1);
  const pm = new THREE.PMREMGenerator(gl); const t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t;
}
