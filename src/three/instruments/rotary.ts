import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, engraving, group, lathe, lobedShape, mat, type RY } from "../kit";

/**
 * Educational reconstructions of the manufacturer-specific parts, drawn from the published dimension
 * tables and figures (Straumann 705650/en 11-2024 and 707743/en 06-2026). Not CAD copies.
 * Rotary instruments: physical tip at the origin, shank along +Y.
 */

/* ------------------------------------------------------------ polar surfaces */
interface PolarOpts { seg?: number; crease?: number; inward?: boolean; color?: (theta: number, y: number, r: number) => THREE.Color }
/** Surface r(theta, y) swept over the given heights. Right-handed helices satisfy theta decreasing with y. */
function polar(ys: number[], r: (theta: number, y: number) => number, m: THREE.Material, o: PolarOpts = {}) {
  const seg = o.seg ?? 72; const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [];
  for (let i = 0; i < ys.length; i++) for (let j = 0; j <= seg; j++) { const t = ((j % seg) / seg) * Math.PI * 2, R = Math.max(0, r(t, ys[i])); P.push(R * Math.cos(t), ys[i], R * Math.sin(t)); U.push(j / seg, ys[i] / 12); if (o.color) { const c = o.color(t, ys[i], R); C.push(c.r, c.g, c.b); } }
  for (let i = 0; i < ys.length - 1; i++) { if (ys[i + 1] - ys[i] < 1e-6) continue; for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; if (o.inward) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, b, b + 1, a + 1); } }
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); if (C.length) g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  g = toCreasedNormals(g, THREE.MathUtils.degToRad(o.crease ?? 38)); return new THREE.Mesh(g, m);
}
/** Like `polar`, but every row climbs along a right-handed helix of the given lead; heights are clamped to [lo, hi]. */
function helical(ys: number[], lead: number, lo: number, hi: number, r: (t: number, y: number) => number, m: THREE.Material, seg: number, crease: number) {
  const P: number[] = [], U: number[] = [], I: number[] = [];
  for (const y0 of ys) for (let j = 0; j <= seg; j++) { const t = (j / seg) * Math.PI * 2, y = THREE.MathUtils.clamp(y0 - (lead * j) / seg, lo, hi), R = r(j === seg ? 0 : t, y); P.push(R * Math.cos(t), y, R * Math.sin(t)); U.push(j / seg, y / 12); }
  for (let i = 0; i < ys.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; const h = (k: number) => P[k * 3 + 1]; if (Math.max(h(a), h(b), h(a + 1), h(b + 1)) - Math.min(h(a), h(b), h(a + 1), h(b + 1)) < 1e-6) continue; I.push(a, b, a + 1, b, b + 1, a + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g = toCreasedNormals(g, THREE.MathUtils.degToRad(crease)); return new THREE.Mesh(g, m);
}
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const smooth = (x: number, a: number, b: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2; const frac = (x: number) => x - Math.floor(x);

const BLUE = "#1c7fc0", WHITE = "#eef0ef", GREY = "#83878b", GREEN = "#1f7a3c";
export const VELODRILL = {
  2.2: { diameter: 2.2, step: 2.2, flutes: 2, ring: BLUE, article: "066.1301" },
  3.2: { diameter: 3.2, step: 3.0, flutes: 2, ring: WHITE, article: "066.1303" },
  3.7: { diameter: 3.7, step: 3.6, flutes: 3, ring: GREY, article: "066.1305" },
} as const;
export type VeloDiameter = keyof typeof VELODRILL;
/** the drill point reaches up to 0.5 mm beyond the depth mark */
export const TIP_OVERRUN = 0.5;

/** latch-type contra-angle shank Ø2.35 from y0 to y1 */
function shank(y0: number, y1: number, text?: string) {
  const R = 1.175; const g = group(lathe([[R, y0], [R, y1 - 5.2]], mat.steel(), 36));
  const D: THREE.Shape = new THREE.Shape(); D.absarc(0, 0, R, -Math.PI / 2 - 0.95, Math.PI / 2 + 0.95, false); D.closePath();     // D-section drive flat
  const flat = new THREE.Mesh(new THREE.ExtrudeGeometry(D, { depth: 2.6, bevelEnabled: false, curveSegments: 20 }), mat.steel()); flat.rotation.x = -Math.PI / 2; flat.position.y = y1 - 5.2; g.add(flat);
  g.add(lathe([[0.72, y1 - 2.6], [0.72, y1 - 1.5], [1.1, y1 - 1.4], [1.15, y1 - 0.2], [0.95, y1], [0, y1]], mat.steel(), 32));
  const flat2 = new THREE.Mesh(new THREE.ExtrudeGeometry(D, { depth: 0.01, bevelEnabled: false }), mat.steel()); flat2.rotation.x = -Math.PI / 2; flat2.position.y = y1 - 2.6; g.add(flat2);
  if (text) g.add(engraving(text, R + 0.012, (y0 + y1 - 5.2) / 2, 1.25, Math.min(9.5, y1 - 5.6 - y0)));
  return g;
}

/** VeloDrill, short, 34 mm. Depth marks 4, 6, 8 mm (thin) and 10-12 mm (bold), measured above the 0.5 mm point overrun. */
export function buildVeloDrill(d: VeloDiameter = 3.2) {
  const s = VELODRILL[d], R = s.diameter / 2, Rs = s.step / 2, F = s.flutes; const g = new THREE.Group();
  const mark: [number, number][] = [[4, 4.28], [6, 6.28], [8, 8.28], [10, 12]].map(([a, b]) => [a + TIP_OVERRUN, b + TIP_OVERRUN] as [number, number]);
  const helix = 0.42 / Math.max(R, 1.2);                                         // rad of twist per mm
  const env = (y: number) => Math.min(y * 1.732 + 0.02, THREE.MathUtils.lerp(Rs, R, smooth(y, 2.75, 3.05)));
  const depthAt = (y: number) => (1 - smooth(y, 12.4, 14.4)) * (d === 2.2 ? 0.46 : F === 2 ? 0.5 : 0.42);
  const rr = (t: number, y: number) => {
    const u = frac(((t + y * helix) * F) / TAU); const e = env(y);
    const land = F === 2 ? 0.44 : 0.46; if (u < land) return e * (1 - 0.035 * (u / land));   // land with relief behind the margin
    const v = (u - land) / (1 - land); return e * (1 - depthAt(y) * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.62));
  };
  let ys = [...range(0, 1.2, 8), ...range(1.2, 2.75, 5), 3.05, ...range(3.05, 14.4, 46)]; for (const [a, b] of mark) ys.push(a, a, b, b); ys = ys.sort((a, b) => a - b);
  // duplicate rows at mark edges keep the bands crisp
  const seen = new Map<number, number>(); const steel = new THREE.Color("#c9ced2"), dark = new THREE.Color("#24262a"); let row = -1; const rowDark: boolean[] = [];
  ys.forEach((y, i) => { const n = seen.get(y) ?? 0; seen.set(y, n + 1); const before = mark.some(([a, b]) => y > a && y < b); const edgeLo = mark.some(([a]) => a === y), edgeHi = mark.some(([, b]) => b === y); rowDark[i] = before || (edgeLo && n === 1) || (edgeHi && n === 0); });
  const m = drillMaterial(); const seg = 84;
  const mesh = polar(ys, rr, m, { seg, crease: 34, color: (t) => { if (t === 0) row++; return steel; } }); void row;
  // recolour per row (polar emits rows in order before de-indexing, so rebuild from height)
  const p = mesh.geometry.getAttribute("position"), col = mesh.geometry.getAttribute("color") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; const c = mark.some(([a, b]) => y > a && y < b) ? dark : steel; for (let k = 0; k < 3; k++) col.setXYZ(i + k, c.r, c.g, c.b); }
  g.add(mesh); void rowDark;
  const Rb = Math.max(R, 1.1);
  g.add(lathe([[Rb, 14.4], [Rb, 15.2], [Rb - 0.08, 15.25], [Rb - 0.08, 15.4], [Rb, 15.45], [Rb, 16.2], [Rb + 0.42, 16.4]], mat.steel(), 48));
  const c = Rb + 0.42, ring = mat.paint(s.ring);                                    // coloured collar with three grooves
  for (let k = 0; k < 4; k++) g.add(lathe([[c - 0.16, 16.4 + k * 0.8], [c, 16.5 + k * 0.8], [c, 17.02 + k * 0.8], [c - 0.16, 17.12 + k * 0.8]], ring, 48));
  g.add(lathe([[c - 0.18, 16.4], [c - 0.18, 19.6], [c - 0.4, 19.75], [1.3, 19.95], [1.175, 20.1]], mat.steel(), 48));
  g.add(lathe([[1.19, 20.5], [1.19, 20.75]], mat.laser(), 36));                     // one ring = short version
  g.add(shank(20.1, 34, `${s.article}  ø${s.diameter.toFixed(1)}`));
  g.userData = { length: 34, diameter: s.diameter, shankFrom: 20.1 }; return g;
}
let _dm: THREE.MeshStandardMaterial | null = null;
const drillMaterial = () => (_dm ??= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.27 }));

/** Alignment pin Ø2.2 mm, 27 mm, TAN (046.799). Tip and groove are 1.0 mm each. */
export function buildAlignmentPin() {
  const R = 1.1, g = new THREE.Group(), t = mat.tan();
  g.add(lathe([[0, 0], [0.72, 0], [0.86, 0.14], [0.76, 1.0], [0.56, 1.05], [0.56, 1.95], [0.74, 2.0], [1.0, 3.0], [R, 3.3], [R, 4]], t, 44));
  const band = (a: number, b: number, m: THREE.Material, r = R) => g.add(lathe([[r, a], [r, b]], m, 44));
  const cuts: [number, number, THREE.Material, number][] = [[4, 4.25, mat.laser(), R - 0.07], [4.25, 6, t, R], [6, 6.25, mat.laser(), R - 0.07], [6.25, 8, t, R], [8, 8.25, mat.laser(), R - 0.07], [8.25, 10, t, R], [10, 12, mat.laser(), R], [12, 14, t, R], [14, 14.25, mat.laser(), R - 0.07], [14.25, 16, t, R], [16, 18, mat.laser(), R], [18, 19.3, t, R], [19.3, 20.4, mat.paint(BLUE), R], [20.4, 21.9, t, R], [21.9, 22.2, mat.laser(), R - 0.1], [22.2, 25.6, t, R]];
  for (const [a, b, m, r] of cuts) band(a, b, m, r);
  g.add(lathe([[R, 25.6], [R, 26.1], [0.98, 26.55], [0.7, 26.85], [0.35, 26.98], [0, 27]], t, 44, 60));
  const num = (s: string, y: number, light = false) => g.add(engraving(s, R + 0.012, y, 1.2, 1.5, light ? "#d9dcdf" : "#1c1e21", false));
  num("10", 11, true); num("16", 17, true); num("6", 7.1); num("8", 9.1); num("12", 13.1); num("14", 15.1); g.add(engraving("ø2.2", R + 0.012, 24, 1.3, 2.8, "#1c1e21", false));
  g.userData = { length: 27 }; return g;
}

/** Profile Drill 1, Ø4.5 mm, 26 mm (034.365): cutting head about 5.1 mm, cylindrical coronally, tapering to about Ø3.1. */
export const PROFILE = { head: 5.1, rTop: 2.25, rTip: 1.55, cyl: 1.5 };
let _pm: THREE.MeshStandardMaterial | null = null; const profileMat = () => (_pm ??= new THREE.MeshStandardMaterial({ color: "#a3a6a8", metalness: 0.95, roughness: 0.4 }));
export function buildProfileDrill() {
  const g = new THREE.Group(), { head, rTop, rTip, cyl } = PROFILE, F = 6;
  const env = (y: number) => (y > head - cyl ? rTop : THREE.MathUtils.lerp(rTip, rTop, y / (head - cyl)));
  const rr = (t: number, y: number) => { const u = frac(((t + y * 0.05) * F) / TAU); return env(y) * (u < 0.1 ? 1 : 1 - 0.2 * Math.pow(Math.sin((Math.PI * (u - 0.1)) / 0.9), 0.75)); };
  g.add(polar([0, 0.02, ...range(0.1, head, 14)], rr, profileMat(), { seg: 96, crease: 26 }));
  const cap = (y: number, up: boolean) => { const s = new THREE.Shape(); for (let i = 0; i <= 96; i++) { const t = (i / 96) * TAU, r = rr(t, y); if (i) s.lineTo(r * Math.cos(t), r * Math.sin(t)); else s.moveTo(r, 0); } const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 1), profileMat()); m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; if (up) m.scale.y = -1; m.position.y = y; return m; };
  const c0 = cap(0, false), c1 = cap(head, true); g.add(c0, c1);
  const n = 1.1; g.add(lathe([[1.5, head], [n, head + 0.25], [n, 9.1]], mat.steel(), 40));
  for (let k = 0; k < 3; k++) g.add(lathe([[n + 0.02, 5.75 + k * 1.05], [n + 0.03, 5.8 + k * 1.05], [n + 0.03, 6.45 + k * 1.05], [n + 0.02, 6.5 + k * 1.05]], mat.paint(GREEN), 40));
  g.add(lathe([[n, 9.1], [1.55, 9.3], [1.72, 9.45], [1.72, 9.95], [1.45, 10.1], [1.45, 10.35], [1.72, 10.5], [1.72, 11], [1.45, 11.15], [1.2, 11.6]], mat.steel(), 48));
  g.add(shank(11.4, 26, "034.365  ø4.5")); g.userData = { length: 26 }; return g;
}

/* ------------------------------------------------------------------- implant */
/** TLC Ø4.5 RT, 10 mm. y = 0 at the SLActive margin (bone level). */
export const TLC = {
  length: 10, outer: 4.5, shoulder: 4.8, platform: 3.7, connection: 2.7, connectionDepth: 2.8, screwDepth: 5.4, neck: 1.8, bevel: 0.55,
  threadSpacing: 0.9, lead: 1.8, threadDepth: 0.45, chipFlutes: 4, taper: 5.5, apicalThread: 3.1, apicalCore: 2.1,
  /** height of the flat top above the SLActive margin */ get top() { return this.neck + this.bevel; },
};
export function buildImplant(detail = 1) {
  const g = new THREE.Group(), T = TLC, L = T.length;
  const Rout = (d: number) => (d < L - T.taper ? T.outer / 2 : THREE.MathUtils.lerp(T.outer / 2, T.apicalThread / 2, (d - (L - T.taper)) / T.taper));
  const groove = (p: number) => { const w = 0.62; if (p > w) return 0; const u = p / w; return Math.pow(Math.sin(Math.PI * Math.pow(u, 1.25)), 0.7); };   // rounded valley, steeper coronal flank
  const rr = (t: number, y: number) => {
    const d = -y; const base = Rout(d); const dep = T.threadDepth * smooth(d, 0.75, 4.2) + 0.12 * smooth(d, L - 3, L);
    let r = base - dep * groove(frac((d - (T.lead * t) / TAU) / T.threadSpacing));
    // four helical chip flutes open at the apex and run out in the upper third
    const reach = smooth(d, 3.6, 6.2); if (reach > 0) for (let k = 0; k < T.chipFlutes; k++) { let a = t - (k / T.chipFlutes) * TAU + (y + L) * 0.33; a = Math.atan2(Math.sin(a), Math.cos(a)); const s = a * base; if (s > -0.62 && s < 0.5) { const cut = s < 0 ? 1 - Math.pow(s / 0.62, 2) : 1 - Math.pow(s / 0.5, 4); r = Math.min(r, base - reach * cut * (0.62 + 0.1 * smooth(d, L - 2, L))); } }
    const e = d - (L - 0.55); if (e > 0) r *= Math.sqrt(Math.max(0, 1 - Math.pow(e / 0.55, 2) * 0.55));
    return r;
  };
  // grid rows follow the thread helix, so crests and roots stay crisp instead of stair-stepping
  const per = Math.max(6, Math.round(11 * detail)), seg = Math.round(112 * detail), dy = T.threadSpacing / per, ny = Math.ceil((L + T.lead) / dy);
  const body = helical(Array.from({ length: ny + 1 }, (_, i) => -L + i * dy), T.lead, -L, 0, rr, mat.sla(), seg, 50); g.add(body);
  const s = new THREE.Shape(); for (let i = 0; i <= seg; i++) { const t = (i / seg) * TAU, r = rr(t, -L); if (i) s.lineTo(r * Math.cos(t), r * Math.sin(t)); else s.moveTo(r, 0); }
  const tip = new THREE.Mesh(new THREE.ShapeGeometry(s, 1), mat.sla()); tip.rotation.x = Math.PI / 2; tip.position.y = -L; g.add(tip);
  // machined tulip neck, 45 degree bevel, flat platform
  const neck: RY[] = []; for (let i = 0; i <= 14; i++) { const u = i / 14; neck.push([T.outer / 2 + (T.shoulder - T.outer) / 2 * Math.pow(u, 2.4), T.neck * u]); }
  const ro = T.connection / 2; g.add(lathe([...neck, [T.shoulder / 2, T.neck + 0.04], [T.platform / 2, T.top - 0.02], [T.platform / 2 - 0.03, T.top], [ro + 0.05, T.top], [ro, T.top - 0.05]], mat.titanium(), 96));
  g.add(torcfitBore()); g.userData = { length: L }; return g;
}
function torcfitBore() {
  const T = TLC, top = T.top; const g = new THREE.Group(), m = boreMaterial();
  const lob = (t: number) => 1.02 + 0.21 * Math.pow(0.5 + 0.5 * Math.cos(6 * t), 0.8);
  const rr = (t: number, y: number) => { const d = top - y; if (d < 1.05) return T.connection / 2 - d * 0.1; if (d < T.connectionDepth) return Math.min(lob(t), 1.24); return 0.82 + (d > 3 ? 0.07 * Math.sin((d * TAU) / 0.4 + t) : 0); };
  g.add(polar([top - T.screwDepth, ...range(top - T.screwDepth + 0.05, top - T.connectionDepth - 0.01, 22), top - T.connectionDepth, top - 1.06, top - 1.05, top - 0.05], rr, m, { seg: 72, inward: true, crease: 30 }));
  return g;
}
let _bm: THREE.MeshStandardMaterial | null = null; const boreMaterial = () => (_bm ??= new THREE.MeshStandardMaterial({ color: "#8d8f92", metalness: 1, roughness: 0.42, side: THREE.DoubleSide }));

/** RT healing cap, Ø5.5 mm, H 2 mm (036.1202S). Same origin as the implant; seals on the outer 45 degree shoulder. */
export const CAP = { diameter: 5.5, height: 2, get top() { return TLC.neck + 0.85 + this.height; } };
export function buildHealingCap(height = CAP.height) {
  const g = new THREE.Group(), R = CAP.diameter / 2, y0 = TLC.neck, yc = y0 + 0.85, top = yc + height, m = mat.titanium(), rt = R - 0.28;
  g.add(lathe([[TLC.shoulder / 2 - 0.02, y0 + 0.0], [TLC.shoulder / 2 + 0.03, y0 + 0.02], [R - 0.1, y0 + 0.5], [R - 0.02, y0 + 0.72], [R, yc], [R, top - 0.3], [R - 0.08, top - 0.1], [rt, top]], m, 96, 30));
  const s = new THREE.Shape(); s.absarc(0, 0, rt, 0, TAU, false); const hole = lobedShape(0.8, 0.62); s.holes.push(new THREE.Path(hole.getPoints().reverse()));
  const face = new THREE.Mesh(new THREE.ShapeGeometry(s, 64), m); face.rotation.x = -Math.PI / 2; face.position.y = top; g.add(face);
  g.add(polar([top - 1.35, top], (t) => 0.62 + 0.18 * (0.5 + 0.5 * Math.cos(6 * t)), boreMaterial(), { seg: 72, inward: true, crease: 40 }));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.82, 32), mat.laser()); floor.rotation.x = -Math.PI / 2; floor.position.y = top - 1.34; g.add(floor);
  g.add(capMarking(rt, top + 0.012, height));
  // underside and connection screw
  g.add(lathe([[0, -1.7], [0.62, -1.7], [0.74, -1.5], [0.74, 0.1], [1.05, 0.25], [1.18, 1.0], [1.28, TLC.top - 0.05], [1.85, TLC.top], [TLC.shoulder / 2 - 0.02, y0]], m, 48));
  for (let k = 0; k < 5; k++) { const th = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.075, 6, 28), m); th.rotation.x = Math.PI / 2; th.position.y = -1.45 + k * 0.32; g.add(th); }
  g.userData = { top }; return g;
}
const capTex = new Map<number, THREE.CanvasTexture>();
function capMarking(r: number, y: number, h: number) {
  if (!capTex.has(h)) { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d")!; x.translate(128, 128); x.fillStyle = "#2a2c2f"; x.font = "600 40px 'Helvetica Neue', Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; const put = (s: string, a: number) => { x.save(); x.rotate(a); x.fillText(s, 0, -84); x.restore(); }; put(`H${h.toFixed(1)}`, -1.05); put("RT", 1.05); x.beginPath(); x.arc(-15, 86, 9, 0, TAU); x.arc(15, 86, 9, 0, TAU); x.fill(); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; capTex.set(h, t); }
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map: capTex.get(h), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.y = y; return m;
}

/* ------------------------------------------------------------------- drivers */
/** Lower part common to the TorcFit drivers. y = 0 at the implant flat top; engaging tip below, 1/2/3 mm dots above. */
function torcfitTip() {
  const g = new THREE.Group(), m = mat.steel();
  g.add(polar([-2.65, -2.5, -1.15, -1.1], (t, y) => (y < -2.6 ? 0.85 : 0.98 + 0.19 * Math.pow(0.5 + 0.5 * Math.cos(6 * t), 0.8)), m, { seg: 72, crease: 30 })); g.add(lathe([[0, -2.65], [0.86, -2.65]], m, 40)); g.add(lathe([[1.0, -1.1], [1.2, -1.0], [1.27, -0.1], [1.34, 0]], m, 40));
  g.add(polar([0, 4.0], (t) => 1.46 / Math.max(0.93, Math.cos(((t + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6)), m, { seg: 96, crease: 20 }));
  g.add(lathe([[1.2, 3.94], [1.6, 3.96], [1.62, 4.05], [1.62, 4.5], [1.18, 4.7], [1.18, 5.15], [1.5, 5.35]], m, 48));
  const dot = new THREE.CircleGeometry(0.17, 14); for (let k = 0; k < 6; k++) for (let i = 1; i <= 3; i++) { const a = (k / 6) * TAU; const d = new THREE.Mesh(dot, mat.laser()); d.position.set(Math.cos(a) * 1.475, i, Math.sin(a) * 1.475); d.rotation.y = Math.PI / 2 - a; g.add(d); }
  return g;
}
/** TorcFit implant driver for handpiece, short, 21 mm (066.4101): the length for molar sites. */
export function buildDriverHandpiece() { const g = group(torcfitTip(), lathe([[1.5, 5.35], [1.5, 7.4], [1.175, 7.8]], mat.steel(), 40), shank(7.8, 18.4, "TorcFit")); g.userData = { length: 18.4 }; return g; }
/** knurled ratchet head with flange, used by driver and SCS screwdriver */
function ratchetHead(y: number, r = 3.6, h = 6.6) {
  const g = new THREE.Group(), m = mat.steel();
  g.add(lathe([[1.2, y], [r * 0.72, y + 0.25], [r + 0.35, y + 1.15], [r + 0.5, y + 1.6], [r + 0.42, y + 2.0], [r - 0.05, y + 2.3]], m, 64));
  g.add(polar(range(y + 2.25, y + h - 0.35, 4), (t) => r - 0.42 * Math.pow(0.5 + 0.5 * Math.cos(8 * t), 3), m, { seg: 128, crease: 32 }));
  g.add(lathe([[r - 0.02, y + h - 0.35], [r - 0.28, y + h - 0.05], [r - 0.5, y + h], [1.75, y + h], [1.65, y + h - 0.12], [1.65, y + h - 2.2], [0, y + h - 2.2]], m, 64)); return g;
}
/** TorcFit implant driver for ratchet, short, 21 mm (066.4201) */
export function buildDriverRatchet() { const g = group(torcfitTip(), lathe([[1.5, 5.35], [1.5, 11.6]], mat.steel(), 40), ratchetHead(11.6)); g.userData = { length: 18.2, headY: 15 }; return g; }
/** SCS screwdriver for ratchet, short, 21 mm (046.401), turned by hand. Six-lobed tip at the origin. */
export function buildScrewdriver() {
  const m = mat.steel(); const g = group(polar([0, 0.12, 1.3, 1.45], (t, y) => (y < 0.05 ? 0.9 : 1) * (0.59 + 0.17 * (0.5 + 0.5 * Math.cos(6 * t))), m, { seg: 72, crease: 34 }), lathe([[0, 0], [0.62, 0]], m, 30),
    lathe([[0.6, 1.45], [0.98, 1.6], [0.98, 2.1], [0.8, 2.3], [0.8, 3.2], [1.0, 3.5], [1.0, 13.6]], m, 40), ratchetHead(13.6, 3.3, 7.4)); g.userData = { length: 21 }; return g;
}

/** Surgical ratchet (046.119) with torque control device (066.1100, 0/35/50/80 Ncm). Head axis = Y through the origin, arm along +Z. */
export function buildRatchet() {
  const g = new THREE.Group(), s = mat.satin(), dlc = mat.black();
  g.add(lathe([[4.3, -3], [5.6, -3], [5.9, -2.7], [5.9, 2.7], [5.6, 3], [4.3, 3], [4.3, -3]], s, 72)); g.add(polar([-2.9, 2.9], (t) => 4.3 - 0.35 * Math.pow(0.5 + 0.5 * Math.cos(8 * t), 2), mat.darkSteel(), { seg: 96, inward: true, crease: 30 }));
  const along = (o: THREE.Object3D) => { o.rotation.x = Math.PI / 2; return o; };
  g.add(along(lathe([[2.4, 5.2], [2.9, 6.4], [2.9, 13], [3.5, 13.6], [3.5, 18], [2.9, 18.6], [2.6, 19.4]], s, 48)));
  const knob = lathe([[0, 2.6], [1.7, 2.6], [1.9, 3.4], [1.9, 4.6], [1.5, 5.0], [0, 5.0]], s, 32); g.add(at(knob, 0, 0, 10));
  g.add(along(lathe([[2.6, 19.4], [4.1, 20.2], [4.4, 21.4], [4.4, 40], [4.7, 41], [4.7, 78], [4.2, 80.4], [2.4, 81.5], [0, 81.5]], dlc, 56)));
  g.add(along(lathe([[1.2, 42], [1.2, 74]], s, 20))); const lever = lathe([[0.9, 4], [1.05, 5], [1.05, 9], [1.9, 9.6], [1.9, 11.4], [1.2, 12], [0, 12]], s, 28); g.add(at(lever, 0, 0, 46));
  const scale = torqueScale(); scale.position.set(0, 4.75, 60); scale.rotation.x = -Math.PI / 2; g.add(scale); g.userData = { lever }; return g;
}
function torqueScale() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128; const x = c.getContext("2d")!; x.fillStyle = "#d9dde0"; x.font = "600 44px 'Helvetica Neue', Arial, sans-serif"; x.textAlign = "center"; [["0", 50], ["35", 210], ["50", 330], ["80", 462]].forEach(([t, p]) => { x.fillText(t as string, p as number, 52); x.fillRect((p as number) - 3, 66, 6, 40); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 28), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), transparent: true, roughness: 0.6, metalness: 0, depthWrite: false })); const uv = m.geometry.getAttribute("uv") as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, 1 - v, u); } return m;
}
