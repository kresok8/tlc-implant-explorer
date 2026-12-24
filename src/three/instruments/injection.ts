import * as THREE from "three";
import { at, engraving, group, lathe, loft, mat, type Section } from "../kit";

/**
 * Local anaesthesia set: aspirating breech-loading cartridge syringe, 27G long needle, 1.8 ml cartridge.
 * Millimetres, needle point (or cartridge cap) at the origin, everything else along +Y.
 *
 * Sources: ISO 9997 (hub thread M6 x 0.75, 4 mm high; bore 9.3 mm; window >= 5 mm; grip to thumb handle <= 90 mm),
 * ISO 7885 (0.4 mm needle = medium grey hub, butt end 9 to 14 mm), ISO 11499 (cartridge <= 64.6 x 9.0 mm).
 * No published figure exists for barrel, ring and wing sizes: 11, 29.5 and 54 mm are derived from catalogue photographs.
 *
 * buildSyringe().userData: plunger (Object3D), setInjected(ml 0..1.8), setAspirating(k 0..1), positiveAspiration (default false).
 */

/* --------------------------------------------------------------- dimensions */
const NEEDLE_R = 0.205;            // 27G: 0.41 mm outer diameter
const LUMEN_R = 0.105;
const NEEDLE_LEN = 32;             // free length, point to hub
const HUB_END = 43.4;              // open end of the hub skirt
const HUB_SOCKET = 38.2;           // floor of the M6 socket
const BUTT_TIP = HUB_SOCKET + 12;  // cartridge-side end

const BORE_R = 4.65;               // ISO bore 9.3 mm
const BARREL_R = 5.5;
const WIN0 = 48.9, WIN1 = 116.6;   // window, front and rear end

const CART_Y = 47.6;               // cap face of the seated cartridge
const GLASS_R = 4.325, GLASS_IR = 3.425, GLASS_LEN = 63.8;
const SHOULDER = 8.6;              // where the inner bore reaches full width = stopper end position
const VOLUME = 1.8;                // ml
const MM_PER_ML = 1000 / (Math.PI * GLASS_IR * GLASS_IR);
const TRAVEL = VOLUME * MM_PER_ML; // 48.8 mm
const STOPPER_LEN = 5.2;

const HUB_COLOUR = "#878d93";      // ISO 7885 medium grey = 0.4 mm (27G)

/* ----------------------------------------------------------------- geometry */
interface Buf { P: number[]; N: number[]; U: number[]; I: number[] }
const buf = (): Buf => ({ P: [], N: [], U: [], I: [] });
const finish = (b: Buf) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(b.U, 2));
  g.setIndex(b.I);
  if (b.N.length) g.setAttribute("normal", new THREE.Float32BufferAttribute(b.N, 3)); else g.computeVertexNormals();
  return g;
};

/** Lathe whose radius is cut by `n` longitudinal flutes; the third profile value is the local flute depth. A flute that starts or stops gets a crisp ledge. */
function fluted(profile: [r: number, y: number, depth: number][], n: number, per: number, m: THREE.Material, crease = 30) {
  const b = buf(), seg = n * per, rows: [number, number, number][] = [], gaps = new Set<number>();
  profile.forEach((p, i) => {
    rows.push(p); const a = profile[i - 1], c = profile[i + 1]; if (!a || !c) return;
    if (p[2] !== a[2] || p[2] !== c[2]) { gaps.add(rows.length); rows.push(p); return; }
    const u = Math.atan2(p[1] - a[1], p[0] - a[0]), v = Math.atan2(c[1] - p[1], c[0] - p[0]);
    if (Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) > THREE.MathUtils.degToRad(crease)) { gaps.add(rows.length); rows.push(p); }
  });
  for (const [r, y, d] of rows) for (let j = 0; j < seg; j++) {
    const t = (j / seg) * Math.PI * 2, k = r - d * (0.5 - 0.5 * Math.cos(t * n));
    b.P.push(k * Math.cos(t), y, k * Math.sin(t)); b.U.push(j / seg, y / 12);
  }
  for (let i = 0; i < rows.length - 1; i++) {
    if (gaps.has(i + 1)) continue;
    for (let j = 0; j < seg; j++) { const a = i * seg + j, c = i * seg + ((j + 1) % seg); b.I.push(a, a + seg, c, a + seg, c + seg, c); }
  }
  return new THREE.Mesh(finish(b), m);
}

/** Real helical thread between two heights. */
function thread(rMajor: number, pitch: number, y0: number, y1: number, m: THREE.Material, seg = 24) {
  const b = buf(), rows = Math.round(((y1 - y0) / pitch) * 4), depth = pitch * 0.6;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) {
    const y = y0 + ((y1 - y0) * i) / rows, t = (j / seg) * Math.PI * 2, ph = (((y / pitch - j / seg) % 1) + 1) % 1;
    const end = Math.min(1, Math.min(y - y0, y1 - y) / (pitch * 0.6));
    const r = rMajor - depth + depth * (1 - Math.abs(ph * 2 - 1)) * end; b.P.push(r * Math.cos(t), y, r * Math.sin(t)); b.U.push(j / seg, y / 12);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, c = a + seg + 1; b.I.push(a, c, a + 1, c, c + 1, a + 1); }
  return new THREE.Mesh(finish(b), m);
}

/* ------------------------------------------------------------------- needle */
/**
 * Hollow needle with a three-facet lancet point (or, with `lancet` off, a plain oblique cut). `end` is the far (hub side) end of the tube.
 * The point sits on the -Z side of the tube wall, so the bevel faces +Z; the tube axis is x = z = 0.
 */
function cannula(end: number, bevelDeg = 12.3, lancet = true, seg = 36) {
  const k1 = 1 / Math.tan(THREE.MathUtils.degToRad(bevelDeg)), k2 = lancet ? 3.2 : 0, beta = THREE.MathUtils.degToRad(60);
  const cut = (x: number, z: number) => {
    const d = z + NEEDLE_R, primary = k1 * d, side = k2 * (d * Math.cos(beta) + Math.abs(x) * Math.sin(beta));
    return Math.max(side, primary);
  };
  const ang = (j: number) => -Math.PI / 2 + (j / seg) * Math.PI * 2;
  const wall = (r: number, top: number, inward: boolean) => {
    const b = buf(), s = inward ? -1 : 1;
    for (let j = 0; j <= seg; j++) {
      const c = Math.cos(ang(j)), q = Math.sin(ang(j)), y0 = cut(r * c, r * q);
      for (const y of [y0, top]) { b.P.push(r * c, y, r * q); b.N.push(s * c, 0, s * q); b.U.push(j / seg, y / 12); }
    }
    for (let j = 0; j < seg; j++) { const a = j * 2; b.I.push(...(inward ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2])); }
    return finish(b);
  };
  // ground faces: flat-shaded, meshed along the exact crease so the primary bevel and both side facets read as separate planes
  const f = buf(), q = k1 - k2 * Math.cos(beta), p = k2 * Math.sin(beta);
  const radii = (j: number) => { const den = p * Math.abs(Math.cos(ang(j))) - q * Math.sin(ang(j)); return [LUMEN_R, den > 1e-6 ? THREE.MathUtils.clamp((q * NEEDLE_R) / den, LUMEN_R, NEEDLE_R) : NEEDLE_R, NEEDLE_R]; };
  const corner = (j: number, i: number) => { const r = radii(j)[i], x = r * Math.cos(ang(j)), z = r * Math.sin(ang(j)); return [x, cut(x, z), z] as const; };
  const tri = (side: number, ...v: (readonly [number, number, number])[]) => {
    const n = side ? [side * p, -1, k2 * Math.cos(beta)] : [0, -1, k1], l = Math.hypot(n[0], n[1], n[2]);
    for (const w of v) { f.I.push(f.P.length / 3); f.P.push(...w); f.N.push(n[0] / l, n[1] / l, n[2] / l); f.U.push(w[0], w[1]); }
  };
  for (let j = 0; j < seg; j++) for (let i = 0; i < 2; i++) {
    const a = corner(j, i), b = corner(j, i + 1), c = corner(j + 1, i), d = corner(j + 1, i + 1), side = i ? Math.sign(Math.cos(ang(j + 0.5))) : 0;
    tri(side, a, b, c); tri(side, b, d, c);
  }
  return [new THREE.Mesh(wall(NEEDLE_R, end, false), mat.steel()), new THREE.Mesh(finish(f), mat.paint("#bcc4ca")), new THREE.Mesh(wall(LUMEN_R, 4, true), mat.black())];
}

/** Needle and hub on the axis x = z = 0. */
function needleOnHub(hubColour: string, mounted: boolean) {
  const plastic = mat.paint(hubColour);
  const nose = lathe([
    [0, NEEDLE_LEN + 0.35], [0.42, NEEDLE_LEN + 0.3], [0.62, NEEDLE_LEN], [0.95, NEEDLE_LEN], [1.12, NEEDLE_LEN + 0.18], [1.28, 34], [1.55, 35.6], [1.95, 36.5], [2.7, 37.15], [3.35, 37.5],
  ], plastic, 22);
  const skirt = fluted([
    [3.35, 37.5, 0], [3.72, 37.95, 0.32], [3.8, 42.3, 0.32], [3.8, 42.31, 0], [3.84, 43.15, 0], [3.68, HUB_END, 0], [3.02, HUB_END, 0],
    ...(mounted ? [] : [[2.95, HUB_SOCKET, 0], [0, HUB_SOCKET, 0]] as [number, number, number][]),
  ], 12, 4, plastic);
  // cartridge-side end, cut obliquely
  const butt = mounted ? [] : cannula(BUTT_TIP - HUB_SOCKET + 0.2, 35, false, 20); for (const b of butt) { b.rotation.z = Math.PI; b.position.y = BUTT_TIP; }
  // bevel orientation mark on the bevel side of the hub
  const mark = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10, 0, Math.PI), mat.paint("#1d2126")); mark.scale.set(0.62, 0.62, 0.2); mark.position.set(0, 40.4, 3.7);
  return [...cannula(NEEDLE_LEN + 0.5), nose, skirt, mark, ...butt]; // the butt end is inside the adaptor and the cap once mounted
}

/* ---------------------------------------------------------------- cartridge */
let labelMaterial: THREE.MeshStandardMaterial | null = null;
/** Printed clear film: generic text only. */
function labelFilm() {
  if (labelMaterial) return labelMaterial;
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = "rgba(250,252,253,0.03)"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#eef3f6"; g.fillRect(0, 0, 10, 256); g.fillRect(1014, 0, 10, 256);
  g.textBaseline = "middle"; g.font = "700 80px 'Helvetica Neue', Arial, sans-serif"; g.fillText("local anaesthetic", 44, 96, 620);
  g.font = "500 48px 'Helvetica Neue', Arial, sans-serif"; g.fillText("solution for injection", 46, 178, 520);
  g.textAlign = "right"; g.font = "700 88px 'Helvetica Neue', Arial, sans-serif"; g.fillText("1.8 ml", 984, 130, 240);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  labelMaterial = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.35, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return labelMaterial;
}

/** All cartridge parts with the cap face at y = 0. The stopper is separate because the plunger carries it. */
function cartridgeParts(mounted = false) {
  const glass = lathe([
    [2.45, 5.3], [2.75, 5.5], [2.9, 5.9], [3.35, 6.6], [3.95, 7.4], [4.25, 8.2], [GLASS_R, 9.1], [GLASS_R, GLASS_LEN - 0.35], [GLASS_R - 0.2, GLASS_LEN], [GLASS_IR + 0.2, GLASS_LEN], [GLASS_IR, GLASS_LEN - 0.3],
  ], mat.clear("#a3b7bf", 0.13), 30); glass.renderOrder = 3;
  const cap = lathe([
    [1.75, 0.3], [1.75, 0], [3.45, 0], [3.68, 0.1], [3.8, 0.38], [3.8, 4.35], [3.72, 4.75], [3.42, 5.15], [3.05, 5.5], [2.8, 5.5],
  ], mat.satin(), 26);
  const diaphragm = lathe([[0, 0.12], [1.3, 0.16], [1.78, 0.28]], mat.rubber("#b3542f"), 24);
  const solution = lathe([[0, 1.2], [2.1, 1.2], [2.1, 6.4], [2.85, 7.3], [GLASS_IR - 0.03, SHOULDER], [GLASS_IR - 0.03, SHOULDER + TRAVEL]], mat.clear("#8fc0d0", 0.2), 26); solution.renderOrder = 1;
  const arc = 1.85, film = new THREE.CylinderGeometry(GLASS_R + 0.03, GLASS_R + 0.03, 32, 16, 1, true, -arc / 2, arc);
  const uv = film.getAttribute("uv") as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, 1 - v, u); }
  const label = at(new THREE.Mesh(film, labelFilm()), 0, 33, 0); label.renderOrder = 4;
  return { fixed: [glass, cap, solution, label, ...(mounted ? [] : [diaphragm])], solution };
}

/** Rubber stopper, front face at y = 0, with two sealing ribs. */
const stopperMesh = () => lathe([
  [0, 0], [2.9, 0], [3.4, 0.5], [3.4, 1.4], [3.12, 1.75], [3.12, 3.35], [3.4, 3.7], [3.4, STOPPER_LEN - 0.3], [3.1, STOPPER_LEN], [1.7, STOPPER_LEN], [1.4, STOPPER_LEN - 0.3], [0, STOPPER_LEN - 0.3],
], mat.rubber("#34383d"), 24);

/* ------------------------------------------------------------ syringe body */
/** Sheet-metal barrel between the two end rings: a loading window at +Z and a viewing window at -Z, both with rounded ends and rolled edges. */
function windowedBarrel(m: THREE.Material) {
  const mid = (BARREL_R + BORE_R) / 2, half = (BARREL_R - BORE_R) / 2, endY = 4.4, hF = 1.32, hB = 0.92; // half opening angles
  const rows: { y: number; k: number; c: number; edge: boolean }[] = [{ y: WIN0 - 1, k: 0, c: 1, edge: false }]; const N = 12;
  for (let i = 0; i <= N; i++) { const a = (i / N) * (Math.PI / 2); rows.push({ y: WIN0 + endY * (1 - Math.cos(a)), k: Math.sin(a), c: Math.cos(a), edge: true }); }
  for (let i = N; i >= 0; i--) { const a = (i / N) * (Math.PI / 2); rows.push({ y: WIN1 - endY * (1 - Math.cos(a)), k: Math.sin(a), c: -Math.cos(a), edge: true }); }
  rows.push({ y: WIN1 + 1, k: 0, c: -1, edge: false });
  const b = buf(), OUT = 12, IN = 5, ED = 3;
  const put = (r: number, t: number, y: number, side: number, nr: number, nt: number, ny: number) => {
    const s = Math.sin(t) * side, c = Math.cos(t); b.P.push(r * s, y, r * c); const l = Math.hypot(nr, nt, ny) || 1;
    b.N.push((nr * s + nt * c * side) / l, ny / l, (nr * c - nt * Math.sin(t)) / l); b.U.push(t / 6.283, y / 12);
  };
  for (const side of [1, -1]) {
    const strip = (cols: number, emit: (row: (typeof rows)[number], j: number) => void, only: (i: number) => boolean) => {
      const base = b.P.length / 3; for (const q of rows) for (let j = 0; j <= cols; j++) emit(q, j);
      for (let i = 0; i < rows.length - 1; i++) { if (!only(i)) continue; for (let j = 0; j < cols; j++) { const a = base + i * (cols + 1) + j, c = a + cols + 1; b.I.push(...(side > 0 ? [a, a + 1, c, c, a + 1, c + 1] : [a, c, a + 1, c, c + 1, a + 1])); } }
    };
    const all = () => true, open = (i: number) => rows[i].edge && rows[i + 1].edge;
    strip(OUT, (q, j) => { const t0 = hF * q.k, t1 = Math.PI - hB * q.k; put(BARREL_R, t0 + ((t1 - t0) * j) / OUT, q.y, side, 1, 0, 0); }, all);
    strip(IN, (q, j) => { const t0 = hF * q.k, t1 = Math.PI - hB * q.k; put(BORE_R, t1 + ((t0 - t1) * j) / IN, q.y, side, -1, 0, 0); }, all);
    // rolled edges: bulge along the in-plane normal of the window outline
    const edge = (front: boolean) => strip(ED, (q, j) => {
      const h = front ? hF : hB, w = h * mid, tx = w * q.c, ty = endY * q.k * Math.sign(q.c || 1), l = Math.hypot(tx, ty) || 1; // outline tangent
      const ns = -ty / l * Math.sign(q.c || 1), ny = tx / l; const p = (j / ED) * Math.PI, phi = front ? Math.PI - p : p; const bulge = half * Math.sin(phi) * 0.9;
      const s = front ? 1 : -1, t = front ? h * q.k : Math.PI - h * q.k;
      put(mid + half * Math.cos(phi), t + (s * ns * bulge) / mid, q.y + ny * bulge, side, Math.cos(phi), s * ns * Math.sin(phi), ny * Math.sin(phi));
    }, open);
    edge(true); edge(false);
  }
  return new THREE.Mesh(finish(b), m);
}

/** Closed round thumb ring in the XY plane, forged section: heavier at the shank side. Centre at the origin, shank side at -Y. */
function thumbRing(outer: number, m: THREE.Material) {
  const b = buf(), A = 46, C = 12;
  for (let i = 0; i <= A; i++) for (let j = 0; j <= C; j++) {
    const a = (i / A) * Math.PI * 2 - Math.PI / 2, heavy = (1 - Math.sin(a)) / 2, w = 3.1 + 1.3 * heavy ** 1.6, d = 4.3 + 0.9 * heavy;
    const t = (j / C) * Math.PI * 2, X = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.8 * (w / 2), Z = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.8 * (d / 2), r = outer - w / 2 + X;
    b.P.push(r * Math.cos(a), r * Math.sin(a), Z); b.U.push(j / C, (i / A) * 8);
  }
  for (let i = 0; i < A; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, c = a + C + 1; b.I.push(a, c, a + 1, c, c + 1, a + 1); }
  const g = finish(b), n = g.getAttribute("normal") as THREE.BufferAttribute; const v = new THREE.Vector3(), w = new THREE.Vector3();
  const weld = (p: number, q: number) => { v.fromBufferAttribute(n, p).add(w.fromBufferAttribute(n, q)).normalize(); n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z); };
  for (let i = 0; i <= A; i++) weld(i * (C + 1), i * (C + 1) + C); for (let j = 0; j <= C; j++) weld(j, A * (C + 1) + j);
  return new THREE.Mesh(g, m);
}

/* ------------------------------------------------------------------ exports */
export function buildCartridge(): THREE.Group {
  const g = new THREE.Group(); g.name = "cartridge";
  g.add(...cartridgeParts().fixed, at(stopperMesh(), 0, SHOULDER + TRAVEL, 0));
  return g;
}

/** 27G long needle, hub, and the removed sheath lying alongside. */
export function buildNeedle(hubColour = HUB_COLOUR): THREE.Group {
  const g = new THREE.Group(); g.name = "needle-27g-long";
  const needle = at(group(...needleOnHub(hubColour, false)), 0, 0, NEEDLE_R); g.add(needle);
  const shell = mat.enamelWhite();
  const sheath = group(
    // closed end at the bottom, tapered body, open skirt that pushed onto the hub
    lathe([[0, 0], [1, 0.1], [1.75, 0.5], [2.15, 1.3], [2.3, 2.4], [2.75, 30.5], [3.1, 32], [3.9, 33.4]], shell, 28),
    fluted([[3.9, 33.4, 0], [4.3, 34.3, 0.34], [4.4, 41.8, 0.34], [4.4, 41.81, 0], [4.5, 43.2, 0], [4.38, 43.6, 0], [3.95, 43.6, 0], [3.88, 36.5, 0], [2.4, 34, 0], [2, 18, 0], [0, 18, 0]], 14, 4, shell),
    // gauge band in the ISO colour, on the taper
    lathe([[2.46, 9.4], [2.53, 9.5], [2.77, 24.4], [2.7, 24.5]], mat.paint(hubColour), 28),
    engraving("27G  LONG  0.4 mm", 2.76, 17, 3.2, 14, "#f4f6f7"),
  );
  sheath.position.set(15.5, -1.5, 0.75); sheath.rotation.z = -0.06; g.add(sheath);
  return g;
}

export function buildSyringe(hubColour = HUB_COLOUR): THREE.Group {
  const g = new THREE.Group(); g.name = "aspirating-syringe";
  // the point of a bevelled needle lies on the tube wall: shift the assembly axis by one needle radius so that the point is the origin
  const axis = at(new THREE.Group(), 0, 0, NEEDLE_R); g.add(axis);
  axis.add(...needleOnHub(hubColour, true));

  /* front: M6 x 0.75 needle adaptor, knurled collar, barrel nose */
  const steel = mat.steel();
  axis.add(thread(3, 0.75, 42.4, 44.3, steel));
  axis.add(fluted([[3, 44.2, 0], [4.1, 44.2, 0], [4.3, 44.4, 0], [4.3, 44.41, 0.24], [4.3, 46.1, 0.24], [4.3, 46.11, 0], [4.1, 46.36, 0]], 22, 3, steel));
  axis.add(lathe([[3.6, 46.35], [4.55, 46.35], [4.95, 46.6], [5.35, 47.3], [5.68, 48], [5.78, 48.35], [5.7, 48.7], [BARREL_R, WIN0 - 0.05]], steel, 36));

  /* barrel with two windows, waisted finger grip, wings */
  axis.add(windowedBarrel(steel));
  const G = WIN1; // rear end of the window; the grip is dimensioned from here
  axis.add(lathe([
    [BARREL_R, G + 0.05], [5.75, G + 0.35], [6.15, G + 1], [6.2, G + 2], [5.95, G + 2.6], [5.35, G + 3.3], [4.9, G + 4.7], [4.75, G + 6.4], [4.95, G + 8.4], [5.5, G + 10.3], [6.35, G + 11.8], [7, G + 12.6], [7.15, G + 13.4], [7, G + 14.2], [6.4, G + 14.9], [4.6, G + 15.6], [2.8, G + 16.1], [2.05, G + 15.8], [2.05, G + 13],
  ], steel, 32));
  const wing: Section[] = []; const span = 27;
  for (let i = -18; i <= 18; i++) {
    const s = i / 18, u = Math.abs(s), tip = u > 0.8 ? Math.sqrt(Math.max(0.0025, 1 - ((u - 0.8) / 0.2) ** 2)) : 1;
    wing.push({ p: [s * span, G + 13.4 + 1.1 * Math.sin(Math.PI * Math.min(1, u * 1.1)) - 4.4 * u ** 2.4, 0], w: (9.2 + 2.4 * u) * tip, t: (2.5 - 0.9 * u) * (0.55 + 0.45 * tip), n: 3.2, x: [0, 0, 1] });
  }
  axis.add(loft(wing, steel, 36, 12, false));

  /* cartridge */
  const cart = cartridgeParts(true); const cartridge = at(group(...cart.fixed), 0, CART_Y, 0); axis.add(cartridge);
  // positive aspiration: a pink tinge at the cap end of the solution that fades out upwards (alpha per vertex)
  const bloodMat = mat.clear("#d64a55", 0.001); bloodMat.roughness = 1; bloodMat.clearcoat = 0; bloodMat.vertexColors = true; // own instance: only its opacity is animated
  const blood = lathe([[0, 4.4], [1.9, 5.4], [2.3, 6.6], [2.85, 7.4], [3.3, 8.7], [3.3, 10], [3.3, 11.4], [3.3, 13]], bloodMat, 20, 180); blood.renderOrder = 2; blood.visible = false; cartridge.add(blood);
  const bp = blood.geometry.getAttribute("position"), rgba = new Float32Array(bp.count * 4);
  for (let i = 0; i < bp.count; i++) { const y = bp.getY(i), h = 11.4 + 1.6 * Math.sin(Math.atan2(bp.getZ(i), bp.getX(i)) * 2 + 0.7), f = THREE.MathUtils.clamp((h - y) / 6, 0, 1); rgba.set([1, 1, 1, f * f * (3 - 2 * f)], i * 4); }
  blood.geometry.setAttribute("color", new THREE.BufferAttribute(rgba, 4));

  /* plunger: stopper, harpoon, piston rod, thumb ring */
  const plunger = new THREE.Group(); plunger.name = "plunger"; axis.add(plunger);
  const front = CART_Y + SHOULDER + TRAVEL, back = front + STOPPER_LEN, ringBase = back + 90, ringR = 14.75;
  plunger.add(at(stopperMesh(), 0, front, 0));
  // harpoon: the leading barb is buried in the rubber, the second one stays visible behind the stopper
  plunger.add(lathe([[0, back - 3], [1.2, back - 1.3], [0.7, back - 1.2], [0.7, back + 0.3], [1.55, back + 2], [0.78, back + 2.1], [0.78, back + 3.3], [1.5, back + 4.1]], mat.mirror(), 14));
  // piston rod, stop collar and the forged flare into the ring, one continuous part
  const shaft: [dy: number, w: number, t: number][] = [
    [4, 2.8, 2.8], [4.05, 4, 4], [4.35, 4.5, 4.5], [5.7, 4.5, 4.5], [6.2, 3.9, 3.9], [7.2, 3.4, 3.4], [72, 3.4, 3.4], [72.3, 4, 4], [72.7, 5.3, 5.3], [73, 5.6, 5.6], [74.8, 5.6, 5.6], [75.2, 5.2, 5.2], [75.8, 4.2, 4.2], [77, 3.8, 3.8], [82, 3.6, 3.6], [85.5, 3.9, 3.8], [87.4, 4.7, 4], [88.8, 6, 4.3], [89.6, 7.4, 4.5], [90.2, 8.7, 4.6], [90.7, 10, 4.7], [91.3, 11.7, 4.7],
  ];
  plunger.add(loft(shaft.map(([dy, w, t]) => ({ p: [0, back + dy, 0], w, t, n: 2 })), steel, shaft.length - 1, 16, false));
  plunger.add(at(thumbRing(ringR, steel), 0, ringBase + ringR, 0));

  /* state */
  let ml = 0, pull = 0;
  const pos = cart.solution.geometry.getAttribute("position") as THREE.BufferAttribute; const rest = Array.from({ length: pos.count }, (_, i) => pos.getY(i));
  const apply = () => {
    const dy = -ml * MM_PER_ML + pull; plunger.position.y = dy;
    for (let i = 0; i < pos.count; i++) if (rest[i] > SHOULDER + 1) pos.setY(i, SHOULDER + TRAVEL + dy);
    pos.needsUpdate = true;
    const k = g.userData.positiveAspiration ? pull : 0; blood.visible = k > 0.01;
    if (blood.visible) bloodMat.opacity = 0.27 * k;
  };
  g.userData.plunger = plunger;
  g.userData.positiveAspiration = false;
  g.userData.setInjected = (v: number) => { ml = THREE.MathUtils.clamp(v, 0, VOLUME); apply(); };
  g.userData.setAspirating = (k: number) => { pull = THREE.MathUtils.clamp(k, 0, 1); apply(); };
  return g;
}
