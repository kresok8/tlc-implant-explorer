import * as THREE from "three";
import { at, group, lathe, mat, plate, rbox } from "../kit";

/**
 * Suturing set: Adson 1x2 forceps, Crile-Wood carbide needle holder, curved suture scissors,
 * 3/8 reverse-cutting needle and an opened suture packet. Millimetres, working tip at the origin, handle along +Y.
 */

type V3 = [number, number, number];
const TAU = Math.PI * 2, RAD = Math.PI / 180;

/* ---------------------------------------------------------------- local materials */
const cache = new Map<string, THREE.Material>();
const local = <T extends THREE.Material>(key: string, make: () => T): T => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key) as T; };
const gold = () => local("gold", () => new THREE.MeshStandardMaterial({ color: "#dcae55", metalness: 1, roughness: 0.27 }));
const carbide = () => local("carbide", () => new THREE.MeshStandardMaterial({ color: "#8b9096", metalness: 1, roughness: 0.4 }));
const thread = () => local("thread", () => new THREE.MeshPhysicalMaterial({ color: "#1f4fae", metalness: 0, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
const paper = () => local("paper", () => new THREE.MeshStandardMaterial({ color: "#ecebe5", metalness: 0, roughness: 0.92, side: THREE.DoubleSide }));
const trayMat = () => local("tray", () => new THREE.MeshStandardMaterial({ color: "#d3dbe2", metalness: 0, roughness: 0.46 }));
const wellMat = () => local("well", () => { const t = texture(256, 200, (c) => { c.fillStyle = "#b9c5cf"; c.fillRect(0, 0, 256, 200); c.translate(128, 100); c.scale(1.28, 1); const g = c.createRadialGradient(0, 0, 66, 0, 3, 100); g.addColorStop(0, "rgba(40,58,74,0)"); g.addColorStop(1, "rgba(40,58,74,.62)"); c.fillStyle = g; c.fillRect(-120, -110, 240, 220); }); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0 }); });
const foam = () => local("foam", () => new THREE.MeshStandardMaterial({ color: "#8fa3b3", metalness: 0, roughness: 1 }));

/* ----------------------------------------------------------------- mesh building */
/** Closed solid from raw triangles: faces outward, area-weighted normals split at edges sharper than `crease`, box-projected UVs.
 *  Triangles from index `cut` on become a second mesh in material `m2` (same edges, no overlap). */
function solids(P: V3[], I: number[], m: THREE.Material, crease = 38, cut = I.length / 3, m2 = m): THREE.Mesh[] {
  const nt = I.length / 3, fn: V3[] = [], len: number[] = []; const mid: V3 = [0, 0, 0]; for (const p of P) { mid[0] += p[0] / P.length; mid[1] += p[1] / P.length; mid[2] += p[2] / P.length; }
  let vol = 0; const adj: number[][] = P.map(() => []);
  for (let f = 0; f < nt; f++) {
    const [a, b, c] = [P[I[f * 3]], P[I[f * 3 + 1]], P[I[f * 3 + 2]]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    vol += n[0] * (a[0] - mid[0]) + n[1] * (a[1] - mid[1]) + n[2] * (a[2] - mid[2]);
    fn.push(n); len.push(Math.hypot(...n)); if (len[f] > 1e-9) for (let k = 0; k < 3; k++) adj[I[f * 3 + k]].push(f);
  }
  const flip = vol < 0 ? -1 : 1, cosC = Math.cos(crease * RAD), out: THREE.Mesh[] = []; let pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const flush = (mt: THREE.Material) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); out.push(new THREE.Mesh(g, mt)); pos = []; nor = []; uv = []; };
  for (let f = 0; f < nt; f++) {
    if (f === cut) flush(m); if (len[f] < 1e-9) continue; const n = fn[f], ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    for (const k of flip > 0 ? [0, 1, 2] : [0, 2, 1]) {
      const vi = I[f * 3 + k], p = P[vi]; let x = 0, y = 0, z = 0;
      for (const g of adj[vi]) { const q = fn[g]; if ((g < cut) === (f < cut) && (q[0] * n[0] + q[1] * n[1] + q[2] * n[2]) / (len[f] * len[g]) >= cosC) { x += q[0]; y += q[1]; z += q[2]; } }
      const l = (Math.hypot(x, y, z) || 1) * flip; pos.push(...p); nor.push(x / l, y / l, z / l);
      uv.push((ax > ay && ax > az ? p[2] : p[0]) / 12, (ay > ax && ay > az ? p[2] : p[1]) / 12);
    }
  }
  flush(cut < nt ? m2 : m); return out;
}
const solid = (P: V3[], I: number[], m: THREE.Material, crease = 38) => solids(P, I, m, crease)[0];
/** Skin over closed rings of equal point count, ends capped. The closing facet of the first `ground` spans (a blade's bevel) is split off in material `m2`. */
function skins(rings: V3[][], m: THREE.Material, crease = 38, ground = 0, m2 = m) {
  const n = rings[0].length, P = rings.flat(), I: number[] = [], J: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n; (i < ground && j === n - 1 ? J : I).push(a, b, c, b, d, c); }
  for (const i of [0, rings.length - 1]) { const o = i * n, c: V3 = [0, 0, 0]; for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) c[k] += P[o + j][k] / n; const base = P.length; P.push(c); for (let j = 0; j < n; j++) { const a = o + j, b = o + ((j + 1) % n); I.push(...(i === 0 ? [base, b, a] : [base, a, b])); } }
  return solids(P, I.concat(J), m, crease, I.length / 3, m2);
}
const skin = (rings: V3[][], m: THREE.Material, crease = 38) => skins(rings, m, crease)[0];
/** Monotone cubic through keyed rows [key, a, b, c ...]: no overshoot, so tapers stay clean. */
function track(rows: number[][]) {
  const n = rows.length, w = rows[0].length - 1; const d = (i: number, c: number) => (rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0]);
  const slope = rows.map((_, i) => Array.from({ length: w }, (_v, k) => { const c = k + 1; if (i === 0) return d(0, c); if (i === n - 1) return d(n - 2, c); const p = d(i - 1, c), q = d(i, c); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); }));
  return (y: number) => { let i = 0; while (i < n - 2 && y > rows[i + 1][0]) i++; const h = rows[i + 1][0] - rows[i][0], t = THREE.MathUtils.clamp((y - rows[i][0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
    return Array.from({ length: w }, (_v, k) => (2 * t3 - 3 * t2 + 1) * rows[i][k + 1] + (t3 - 2 * t2 + t) * h * slope[i][k] + (-2 * t3 + 3 * t2) * rows[i + 1][k + 1] + (t3 - t2) * h * slope[i + 1][k]); };
}
/** Key positions of a track plus even infill no coarser than `step`. */
function stops(rows: number[][], step: number) { const o: number[] = []; rows.forEach((r, i) => { o.push(r[0]); if (i < rows.length - 1) { const h = rows[i + 1][0] - r[0], k = Math.ceil(h / step); for (let j = 1; j < k; j++) o.push(r[0] + (h * j) / k); } }); return o; }

/** Cross-section between u = l and u = r, thickness t. Left/right corner radii; `bev`/`te` grind the top right corner into a blade bevel. */
interface Sec { l: number; r: number; t: number; rl: number; rr: number; bev?: number; te?: number }
function outline(s: Sec, seg = 3): [number, number][] {
  const h = s.t / 2, w = s.r - s.l, cl = (v: number) => Math.max(0.001, Math.min(v, h * 0.999, w * 0.499)); const bev = s.bev ?? 0, te = s.te ?? s.t;
  const c: [number, number, number, number, number][] = [
    [s.r - bev, -h + te, bev > 0 ? 0.02 : cl(s.rr), -1, -1], [s.l, h, cl(s.rl), 1, -1], [s.l, -h, bev > 0 ? cl(0.12) : cl(s.rl), 1, 1], [s.r, -h, bev > 0 ? 0.01 : cl(s.rr), -1, 1]];
  return c.flatMap(([u, z, q, su, sz], k) => Array.from({ length: seg + 1 }, (_v, j): [number, number] => { const a = (k + j / seg) * (Math.PI / 2); return [u + su * q + Math.cos(a) * q, z + sz * q + Math.sin(a) * q]; }));
}
/** Place a section in space: origin, in-plane width direction, z offset. `turn` = -1 gives the opposite half (half-turn about Y). */
const place = (sec: [number, number][], x: number, y: number, ux: number, uy: number, z: number, turn: number, zc = 0): V3[] => sec.map(([u, v]) => [(x + u * ux) * turn, y + u * uy, zc + (z + v) * turn]);

/* --------------------------------------------------- ring-handled instruments (shared) */
interface HandleSpec { /** shank start: centre and heading */ x0: number; y0: number; /** ring centre, centreline semi-axes, tilt */ cx: number; cy: number; a: number; b: number; tilt: number }
/** Shank flowing tangentially into an oval finger ring. Returns path points with unit tangents; `s` 0..1 on the shank, 1..2 round the ring. */
function handlePath(h: HandleSpec, nShank: number, nRing: number) {
  const ct = Math.cos(h.tilt), st = Math.sin(h.tilt); const ring = (th: number) => { const u = h.a * Math.cos(th), v = h.b * Math.sin(th); return [h.cx + u * ct + v * st, h.cy - u * st + v * ct]; };
  const e = ring(Math.PI), L = e[1] - h.y0, p: { x: number; y: number; s: number; tx: number; ty: number }[] = [];
  const m0 = [0.02 * L, L], m1 = [st * L, ct * L];
  for (let i = 0; i < nShank; i++) { const t = i / nShank, t2 = t * t, t3 = t2 * t; const f = (k: 0 | 1) => (2 * t3 - 3 * t2 + 1) * [h.x0, h.y0][k] + (t3 - 2 * t2 + t) * m0[k] + (3 * t2 - 2 * t3) * e[k] + (t3 - t2) * m1[k]; p.push({ x: f(0), y: f(1), s: t, tx: 0, ty: 0 }); }
  // the ring overruns its start a little and sinks into itself, which reads as a forged, seamless junction
  for (let i = 0; i <= nRing + 4; i++) { const th = Math.PI - (i / nRing) * TAU, [x, y] = ring(th), u = h.a * Math.sin(th), v = -h.b * Math.cos(th), tx = u * ct + v * st, ty = v * ct - u * st, l = Math.hypot(tx, ty); p.push({ x, y, s: 1 + i / nRing, tx: tx / l, ty: ty / l }); }
  p.forEach((q, i) => { if (i >= nShank) return; const a = p[Math.max(0, i - 1)], b = p[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y); q.tx = (b.x - a.x) / l; q.ty = (b.y - a.y) / l; });
  return p;
}
/** Slotted flat-head screw facing +Z, seated at z. */
function screw(r: number, z: number, y: number) {
  const head = lathe([[0, 0], [r, 0], [r, 0.22], [r - 0.12, 0.34], [0, 0.34]], mat.steel(), 36); head.rotation.x = Math.PI / 2;
  const slot = rbox(r * 2 - 0.22, 0.42, 0.2, 0.01, mat.laser()); slot.position.z = 0.25; slot.rotation.z = 0.5;
  const rim = lathe([[r + 0.13, -0.3], [r + 0.13, 0.05], [r - 0.01, 0.05]], mat.laser(), 36); rim.rotation.x = Math.PI / 2;
  return at(group(head, slot, rim), 0, y, z);
}
/** Two halves pivoting on z about (0, pivotY). Half A carries the left jaw and the right-hand ring. */
function hinge(aParts: THREE.Object3D[], bParts: THREE.Object3D[], pivotY: number, openDeg: number, closed: number) {
  const mk = (parts: THREE.Object3D[]) => { for (const p of parts) p.position.y -= pivotY; const g = group(...parts); g.position.y = pivotY; return g; };
  const A = mk(aParts), B = mk(bParts), root = group(A, B);
  const setClosed = (k: number) => { const o = openDeg * RAD * (1 - THREE.MathUtils.clamp(k, 0, 1)); A.rotation.z = -o; B.rotation.z = o; };
  setClosed(closed); root.userData = { arms: [A, B], pivotY, openDeg, setClosed }; return root;
}

/* ------------------------------------------------------------------- needle holder */
const JAW = 16.6;                                            // length of the carbide insert
const NH_PIVOT = 27.4;
// y, xL (outer), xR (face), thickness, outer radius, face radius: the half that carries the left jaw, box joint and right shank
const NH_HALF: number[][] = [
  [0, -0.82, -0.55, 1.35, 0.3, 0.02], [0.22, -1.12, -0.55, 1.75, 0.55, 0.02], [0.7, -1.36, -0.55, 2.05, 0.4, 0.02], [1.6, -1.5, -0.55, 2.25, 0.47, 0.02],
  [9, -2.2, -0.55, 3.0, 0.82, 0.02], [JAW, -3.05, -0.55, 3.85, 1.2, 0.02], [JAW + 0.12, -3.06, -0.03, 3.86, 1.2, 0.03], [19.4, -3.55, -0.03, 4.35, 1.25, 0.12],
  [20, -3.8, 0.35, 4.6, 1.4, 0.25], [24.2, -4.55, 4.35, 5.2, 0.9, 0.7], [25.4, -4.65, 4.65, 5.25, 0.8, 0.8], [29.4, -4.65, 4.65, 5.25, 0.8, 0.8], [30.6, -4.35, 4.6, 5.2, 0.7, 0.8],
  [34.8, 0.05, 4.4, 4.6, 0.3, 1.0], [35.6, 0.42, 4.38, 4.4, 0.5, 1.1], [40, 0.6, 4.4, 3.9, 1.0, 1.2]];

/** Cross-hatched carbide pad on the jaw face: true diamond pyramids, about 0.45 mm pitch. Left jaw, teeth facing +X. */
function insert(half: (y: number) => number[]) {
  const nz = 8, ny = 4 * Math.round(JAW / 0.92), P: V3[] = [], I: number[] = []; const id = (i: number, j: number) => i * (nz + 1) + j;
  for (let i = 0; i <= ny; i++) { const y = 0.02 + (i / ny) * (JAW - 0.04), w = half(y)[2] * 0.47, ease = Math.min(1, 0.35 + y / 0.5); for (let j = 0; j <= nz; j++) { const e = i === 0 || i === ny || j === 0 || j === nz; const peak = (i + j) % 2 === 0; P.push([e ? -0.14 - (1 - ease) * 0.12 : (peak ? 0 : -0.15) - (1 - ease) * 0.2, y, (j / nz - 0.5) * 2 * w]); } }
  for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) { const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j), d = id(i + 1, j + 1); I.push(...((i + j) % 2 === 0 ? [a, c, b, b, c, d] : [a, c, d, a, d, b])); }
  const rim: number[] = []; for (let j = 0; j < nz; j++) rim.push(id(0, j)); for (let i = 0; i < ny; i += 4) rim.push(id(i, nz)); rim.push(id(ny, nz)); for (let j = nz - 1; j > 0; j--) rim.push(id(ny, j)); for (let i = ny; i > 0; i -= 4) rim.push(id(Math.min(ny, i), 0));
  const o = P.length; for (const k of rim) P.push([-0.62, P[k][1], P[k][2]]); const c = P.length; P.push([-0.62, JAW / 2, 0]);
  rim.forEach((k, q) => { const q2 = (q + 1) % rim.length; I.push(k, rim[q2], o + q, rim[q2], o + q2, o + q, o + q, o + q2, c); });
  return solid(P, I, carbide(), 12);
}

/** Crile-Wood needle holder, 150 mm: carbide jaws, box joint, ratchet, gold-plated rings (the usual mark of a carbide version). `closed` 0 = open, 1 = jaws shut. */
export function buildNeedleHolder(closed = 1): THREE.Group {
  const half = track(NH_HALF), H: HandleSpec = { x0: 2.5, y0: 40, cx: 17, cy: 135.2, a: 10.9, b: 13.1, tilt: 9 * RAD };
  const path = handlePath(H, 20, 36), ringAt = path.findIndex((p) => p.y > 124);
  // y along the shank -> in-plane width, thickness, corner radius
  const bar = track([[0, 3.8, 3.9, 1.1], [0.25, 3.5, 3.5, 1.05], [0.6, 3.3, 3.2, 1.0], [0.8, 3.7, 3.4, 1.15], [0.92, 3.7, 3.7, 1.5], [1, 3.5, 4.1, 1.75], [1.5, 3.7, 4.3, 1.85], [2, 3.5, 4.1, 1.75], [2.12, 3.1, 3.7, 1.55]]);
  const handle = path.map((p): V3[] => { const [w, t, r] = bar(p.s); return place(outline({ l: -w / 2, r: w / 2, t, rl: r, rr: r }), p.x, p.y, p.ty, -p.tx, 0, 1); });
  const build = (turn: 1 | -1) => {
    const ys = stops(NH_HALF, 3).filter((y) => y < 40);
    const front = ys.map((y) => { const [l, r, t, rl, rr] = half(y); const inBox = THREE.MathUtils.smoothstep(y, 17, 21) * (1 - THREE.MathUtils.smoothstep(y, 34.5, 39)); const k = turn < 0 ? 1 - 0.09 * inBox : 1; return place(outline({ l: l * k, r: r * k, t: turn < 0 ? t - 0.75 * inBox : t, rl, rr }), 0, y, 1, 0, 0, turn); });
    const spin = (rs: V3[][]) => rs.map((r) => r.map(([x, y, z]): V3 => [x * turn, y, z * turn]));
    const steel = skin([...front, ...spin(handle.slice(0, ringAt + 1))], mat.satin()), ring = skin(spin(handle.slice(ringAt)), gold());
    const pad = insert(half); if (turn < 0) pad.rotation.y = Math.PI;
    // ratchet arm: three saw teeth facing the partner arm
    const x1 = 3.1, s = new THREE.Shape(); s.moveTo(x1, 1.42); s.lineTo(-2.6, 1.42); s.lineTo(-3.1, 1.0); for (let i = 0; i < 4; i++) { s.lineTo(-3.1 + i * 1.35, 0.06); s.lineTo(-3.1 + (i + 1) * 1.35 - 0.12, 0.68); } s.lineTo(2.6, 0.2); s.lineTo(x1, 0.2); s.closePath();
    const arm = plate(s, 4.6, mat.satin(), 0.14, 4); arm.rotation.x = Math.PI / 2; const arms = at(new THREE.Group().add(arm), 0, 115.5, 0); if (turn < 0) arms.rotation.y = Math.PI;
    return [steel, ring, pad, arms];
  };
  return hinge([...build(1), screw(1.9, 2.6, NH_PIVOT)], build(-1), NH_PIVOT, 9, closed);
}

/* ------------------------------------------------------------------------ scissors */
const SC_PIVOT = 32.5, SC_CURVE = 3.4;
/** blades curve out of the handle plane toward the tips */
const curveZ = (y: number) => { const s = Math.max(0, 1 - y / 30); return SC_CURVE * (s * s - 1); };
// y, back, edge, thickness, thickness at the bevel, bevel width: the half with its back on the left, ring on the right
const SC_HALF: number[][] = [
  [0, -0.16, 0.08, 0.34, 0.2, 0.08], [0.5, -0.36, 0.2, 0.45, 0.24, 0.14], [2, -0.66, 0.38, 0.62, 0.3, 0.22], [6, -1.2, 0.7, 0.88, 0.4, 0.34], [14, -2.05, 1.2, 1.28, 0.54, 0.46], [22, -2.75, 1.68, 1.62, 0.72, 0.54], [25.6, -3.05, 1.95, 1.78, 0.98, 0.52],
  [27.6, -3.2, 2.35, 1.9, 1.45, 0.44], [29.6, -3.32, 2.95, 2.0, 1.84, 0.32], [33, -3.2, 3.6, 2.1, 2.05, 0.25], [36, -2.2, 3.75, 2.2, 2.15, 0.25], [40, -0.35, 3.75, 2.3, 2.25, 0.3], [44, 0.35, 3.7, 2.5, 2.45, 0.4]];

/** Fine curved suture scissors, 115 mm. `closed` 0 = open, 1 = shut. */
export function buildScissors(closed = 1): THREE.Group {
  const half = track(SC_HALF), H: HandleSpec = { x0: 2.02, y0: 46, cx: 14, cy: 101.3, a: 10.1, b: 11.9, tilt: 10 * RAD }, zh = -SC_CURVE;
  const path = handlePath(H, 18, 46);
  const bar = track([[0, 3.3, 2.6, 0.7], [0.3, 3.0, 2.7, 0.9], [0.7, 2.8, 2.8, 1.1], [0.9, 2.9, 3.1, 1.3], [1, 2.9, 3.4, 1.42], [1.5, 3.1, 3.6, 1.5], [2, 2.9, 3.4, 1.42], [2.1, 2.5, 3.0, 1.25]]);
  const build = (turn: 1 | -1) => {
    const front = stops(SC_HALF, 2.2).map((y) => { const [l, r, t, te, bev] = half(y); return place(outline({ l, r, t, rl: Math.min(0.7, t * 0.42), rr: 0.1, bev, te }, 4), 0, y, 1, 0, t / 2 + 0.015, turn, curveZ(y)); });
    const back = path.map((p): V3[] => { const [w, t, r] = bar(p.s), z = (1 - THREE.MathUtils.smoothstep(p.s, 0, 0.55)) * 1.27; return place(outline({ l: -w / 2, r: w / 2, t, rl: r, rr: r }, 4), p.x, p.y, p.ty, -p.tx, z, turn, zh); });
    return skins([...front, ...back], mat.satin(), 42, stops(SC_HALF, 2.2).filter((y) => y < 27).length - 1, mat.steel());   // cutting bevel shows its grinding lines
  };
  return hinge([...build(1), screw(1.95, zh + 2.05, SC_PIVOT)], build(-1), SC_PIVOT, 10, closed);
}

/* ------------------------------------------------------------------------- forceps */
const FC_JOINT = 109;
// y, width (z), thickness (x), inner face offset when closed
const FC_LEAF: number[][] = [
  [0, 0.95, 0.4, 0.4], [0.1, 1.35, 0.6, 0.33], [0.4, 1.78, 0.82, 0.3], [1.2, 1.95, 0.95, 0.22], [4, 2.05, 1.15, 0.16], [12, 2.6, 1.6, 0.55], [20, 3.5, 1.95, 1.3], [25, 5.2, 1.9, 1.85], [30, 8.6, 1.65, 2.4], [35, 11.6, 1.45, 2.9], [41, 13.1, 1.35, 3.35],
  [50, 13.4, 1.3, 3.75], [64, 12.7, 1.3, 3.75], [80, 11.2, 1.35, 2.95], [94, 9.8, 1.4, 1.55], [103, 9.0, 1.45, 0.45], [FC_JOINT, 8.7, 1.5, 0.05], [116, 8.4, 1.5, 0.03]];

/** Adson 1x2 toothed tissue forceps, 120 mm. Leaves face +/-X, thumb plates are seen from the side. `closed` 0 = relaxed, 1 = tips meet. */
export function buildForceps(closed = 0): THREE.Group {
  const leaf = track(FC_LEAF);
  const build = (turn: 1 | -1) => {                          // turn 1: leaf on +X
    const rings = stops(FC_LEAF, 3).map((y) => { const [w, t, xi] = leaf(y); return outline({ l: -w / 2, r: w / 2, t, rl: Math.min(0.42, w * 0.3), rr: Math.min(0.42, w * 0.3) }, 3).map(([u, v]): V3 => [(xi + t / 2 + v) * turn, y, u]); });
    const body = skin(rings, mat.satin(), 32);
    // transverse thumb ridges, cut as saw-backed bars that die into the plate at both sides
    const P: V3[] = [], I: number[] = [], n = 25, y0 = 42, pitch = 1.28, across = [-1, -0.965, 0, 0.965, 1], cols = 4;
    for (let i = 0; i <= n * 2; i++) { const y = y0 + (i * pitch) / 2, [w, t, xi] = leaf(y), top = xi + t; for (let j = 0; j <= cols; j++) { const u = across[j], edge = j === 0 || j === cols || i === 0 || i === n * 2; P.push([(top + (edge ? -0.1 : i % 2 ? 0.28 : 0.05)) * turn, y, u * (w / 2 - 0.7)]); } }
    const id = (i: number, j: number) => i * (cols + 1) + j; for (let i = 0; i < n * 2; i++) for (let j = 0; j < cols; j++) I.push(id(i, j), id(i + 1, j), id(i, j + 1), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1));
    const c = P.length; P.push([0, y0 + (n * pitch) / 2, 0]); const rim: number[] = []; for (let j = 0; j < cols; j++) rim.push(id(0, j)); for (let i = 0; i < n * 2; i++) rim.push(id(i, cols)); for (let j = cols; j > 0; j--) rim.push(id(n * 2, j)); for (let i = n * 2; i > 0; i--) rim.push(id(i, 0));
    const ridges = solid(P, I.concat(rim.flatMap((k, q) => [k, rim[(q + 1) % rim.length], c])), mat.satin(), 20); ridges.geometry.setDrawRange(0, I.length);
    // teeth: one on the left leaf, two on the right with the notch between them
    const tooth = (z: number) => { const r: V3[][] = [[0.42, 0.3, 0.4], [0.2, 0.3, 0.37], [-0.12, 0.2, 0.24], [-0.36, 0.05, 0.05]].map(([x, ry, rz], i) => Array.from({ length: 10 }, (_v, k): V3 => { const a = (k / 10) * TAU; return [x * turn, 0.34 - i * 0.035 + Math.sin(a) * ry, z + Math.cos(a) * rz]; })); return skin(r, mat.steel(), 50); };
    return [body, ridges, ...(turn < 0 ? [tooth(0)] : [tooth(0.56), tooth(-0.56)])];
  };
  const mk = (parts: THREE.Object3D[]) => { for (const p of parts) p.position.y -= FC_JOINT; return at(group(...parts), 0, FC_JOINT, 0); };
  const L = mk(build(-1)), R = mk(build(1));
  // welded tail
  const tail = track([[107.4, 8.5, 3.0], [108.4, 8.9, 3.42], [112, 8.7, 3.5], [117.4, 8.3, 3.4], [119, 7.6, 3.2], [119.7, 6.2, 2.7], [120, 4.6, 2.0]]);
  const joint = skin([107.4, 107.9, 108.4, 110, 112, 115, 117.4, 118.3, 119, 119.4, 119.7, 119.9, 120].map((y) => { const [w, t] = tail(y); return outline({ l: -w / 2, r: w / 2, t, rl: 0.7, rr: 0.7 }, 3).map(([u, v]): V3 => [v, y, u]); }), mat.satin(), 32);
  const root = group(L, R, joint), open = 2.5 * RAD;
  const setClosed = (k: number) => { const o = open * (1 - THREE.MathUtils.clamp(k, 0, 1)); L.rotation.z = -o; R.rotation.z = o; };
  setClosed(closed); root.userData = { arms: [L, R], pivotY: FC_JOINT, setClosed }; return root;
}

/* -------------------------------------------------------------------------- needle */
/** 3/8 of a circle with a 13 mm arc: radius = 13 / (3/8 x 2 pi) = 5.52 mm. */
const NEEDLE_ARC = 13, NEEDLE_SWEEP = 0.375 * TAU, NEEDLE_R = NEEDLE_ARC / NEEDLE_SWEEP;
const needleAt = (t: number) => { const f = t * NEEDLE_SWEEP; return new THREE.Vector3(NEEDLE_R * (1 - Math.cos(f)), NEEDLE_R * Math.sin(f), 0); };

/** Needle body: triangular reverse-cutting point (edge on the outer curve), flattened grip section, round swaged end. */
function needleBody(N: number, S: number) {
  const rings: V3[][] = []; const ss = THREE.MathUtils.smoothstep;
  for (let i = 0; i <= S; i++) {
    const t = Math.pow(i / S, 1.25), f = t * NEEDLE_SWEEP, p = needleAt(t), ox = -Math.cos(f), oy = Math.sin(f);
    const grow = t < 0.34 ? 1 - Math.pow(1 - t / 0.34, 1.7) : 1, tri = Math.max(0.006, 0.172 * grow), body = ss(t, 0.3, 0.46), end = ss(t, 0.8, 0.88);
    rings.push(Array.from({ length: N }, (_v, k): V3 => {
      const a = (k / N) * TAU, c = Math.cos(a), s = Math.sin(a); const m = ((a + 1e-9) % (TAU / 3)) - TAU / 6, rt = (tri / Math.cos(m)) * (1 - 0.1 * (1 - Math.abs(m) / (TAU / 6)));
      const rb = Math.pow(Math.pow(Math.abs(c) / 0.205, 3.4) + Math.pow(Math.abs(s) / 0.26, 3.4), -1 / 3.4), rr = THREE.MathUtils.lerp(rb, 0.25, end), r = THREE.MathUtils.lerp(rt, rr, body) * (i === S ? 0.86 : 1);
      return [p.x + ox * c * r, p.y + oy * c * r, s * r];
    }));
  }
  // steel at one constant roughness: the machining lines of the shared material do not belong on a drawn, polished wire
  const m = skin(rings, mat.steel(), 34); (m.geometry.getAttribute("uv") as THREE.BufferAttribute).array.fill(0.5); return m;
}
/** 3/8 circle reverse-cutting needle, 13 mm. Tip at the origin, heading +Y and curving toward +X. */
export function buildSutureNeedle(): THREE.Group { return needleGroup(24, 54); }
function needleGroup(N: number, S: number) {
  const needle = needleBody(N, S), swage = needleAt(1), dir = new THREE.Vector3(Math.sin(NEEDLE_SWEEP), Math.cos(NEEDLE_SWEEP), 0);
  const stub = lathe([[0, -0.3], [0.08, -0.3], [0.08, 0.55], [0, 0.55]], thread(), 10); stub.position.copy(swage); stub.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const g = group(needle, stub); g.userData = { swage, swageDir: dir, arc: needleAt, radius: NEEDLE_R, sweep: NEEDLE_SWEEP, arcLength: NEEDLE_ARC }; return g;
}

/* ---------------------------------------------------------------------------- pack */
const texture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
const roundRect = (w: number, h: number, r: number, y = 0) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, y - b); s.lineTo(a - r, y - b); s.quadraticCurveTo(a, y - b, a, y - b + r); s.lineTo(a, y + b - r); s.quadraticCurveTo(a, y + b, a - r, y + b); s.lineTo(-a + r, y + b); s.quadraticCurveTo(-a, y + b, -a, y + b - r); s.lineTo(-a, y - b + r); s.quadraticCurveTo(-a, y - b, -a + r, y - b); return s; };
const FW = 62, FH = 98;
/** aluminium pouch with a diagonal knurl pressed into the heat-seal border and faint creases inside */
const foilMat = () => local("foil", () => { const k = 8, bump = texture(FW * k, FH * k, (c) => {
  c.fillStyle = "#808080"; c.fillRect(0, 0, FW * k, FH * k); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { c.strokeStyle = r() > 0.5 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.16)"; c.lineWidth = 2 + r() * 7; c.beginPath(); const x = r() * FW * k, y = r() * FH * k; c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 220, y + (r() - 0.5) * 260); c.stroke(); }
  c.beginPath(); c.rect(0, 0, FW * k, FH * k); c.rect(4.6 * k, 4.6 * k, (FW - 9.2) * k, (FH - 9.2) * k); c.clip("evenodd"); c.fillStyle = "#606060"; c.fillRect(0, 0, FW * k, FH * k); c.strokeStyle = "#e8e8e8"; c.lineWidth = 3; for (let x = -FH * k; x < (FW + FH) * k; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + FH * k, FH * k); c.moveTo(x, FH * k); c.lineTo(x + FH * k, 0); c.stroke(); } });
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(1 / FW, 1 / FH); bump.offset.set(0.5, 0.5); return new THREE.MeshStandardMaterial({ color: "#c4c9ce", metalness: 1, roughness: 0.42, bumpMap: bump, bumpScale: 1.4 }); });
const labelMat = () => local("label", () => { const map = texture(1000, 480, (c) => {
  c.fillStyle = "#fbfbf9"; c.fillRect(0, 0, 1000, 480); c.fillStyle = "#1f4fae"; c.fillRect(0, 0, 1000, 118); const F = "'Helvetica Neue', Arial, sans-serif";
  c.textBaseline = "middle"; c.fillStyle = "#ffffff"; c.font = `700 84px ${F}`; c.fillText("5-0", 34, 62); c.font = `500 46px ${F}`; c.fillText("monofilament, blue, 45 cm", 196, 64);
  c.fillStyle = "#16181b"; c.font = `600 50px ${F}`; c.fillText("3/8 circle, 13 mm", 34, 186); c.fillText("reverse cutting", 34, 250); c.font = `400 34px ${F}`; c.fillStyle = "#3b4046"; c.fillText("Non-absorbable suture", 34, 332); c.fillText("Sterile, single use only", 34, 380); c.fillText("Educational model", 34, 428);
  // life-size needle silhouette and cutting-section symbol
  const k = 1000 / 46; c.strokeStyle = "#16181b"; c.lineWidth = 0.52 * k; c.lineCap = "round"; c.beginPath(); c.arc(760, 330, NEEDLE_R * k, Math.PI + 0.39, Math.PI + 0.39 + NEEDLE_SWEEP); c.stroke();
  c.lineWidth = 6; c.lineJoin = "miter"; c.beginPath(); c.moveTo(728, 306); c.lineTo(792, 306); c.lineTo(760, 362); c.closePath(); c.stroke(); });
  map.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); });

/** Opened suture packet: peeled foil pouch, moulded tray, monofilament wound in an oval figure-of-eight, needle parked in foam. */
export function buildSuturePack(): THREE.Group {
  const back = plate(roundRect(FW, FH, 2), 0.5, foilMat(), 0.08, 5);
  // front foil peeled down over the top edge: silver outside, paper-lined inside
  const curl = (off: number) => (u: number, v: number): V3 => { const s = v * 34, r = 6.2 + 1.2 * u, x = u * (FW / 2) * (1 - 0.02 * v); const lead = 4, a = Math.max(0, s - lead) / r, R = r + off; return s < lead ? [x, 40.5 + s, 0.42 + off * -1 + 0.02 * s] : [x, 40.5 + lead + R * Math.sin(Math.min(a, 4.1)), 0.5 + r - R * Math.cos(Math.min(a, 4.1))]; };
  const sheet = (f: (u: number, v: number) => V3, m: THREE.Material, face: number) => { const nu = 6, nv = 26, P: number[] = [], U: number[] = [], I: number[] = []; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { P.push(...f((j / nu) * 2 - 1, i / nv)); U.push((j / nu) * FW - FW / 2, FH / 2 - (i / nv) * 34); } for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + nu + 1; I.push(...(face > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, m); };
  const flapIn = sheet(curl(0), paper(), 1), flapOut = sheet(curl(0.14), foilMat(), -1);
  // tray with an oval winding well
  const TW = 50, TH = 80, ty = -4, wy = -20, well = new THREE.Path(); well.absellipse(0, wy, 22.4, 17.4, 0, TAU, true);
  const floor = at(plate(roundRect(TW, TH, 3, ty), 0.6, trayMat(), 0.1, 6), 0, 0, 0.55), top = roundRect(TW, TH, 3, ty); top.holes.push(well); const deck = at(plate(top, 1.5, trayMat(), 0.3, 40), 0, 0, 1.6);
  const label = at(new THREE.Mesh(new THREE.PlaneGeometry(46, 22.08), labelMat()), 0, 23.2, 2.44);
  // retaining tongues over the well
  const tongue = (a: number) => { const s = new THREE.Shape(); s.moveTo(-3.4, 0); s.lineTo(3.4, 0); s.quadraticCurveTo(3.1, 5.6, 0, 6); s.quadraticCurveTo(-3.1, 5.6, -3.4, 0); const m = plate(s, 0.35, trayMat(), 0.08, 8), x = 23.2 * Math.cos(a), y = wy + 18.1 * Math.sin(a); m.position.set(x, y, 2.05); m.rotation.z = Math.atan2(-y + wy, -x) - Math.PI / 2; return m; };
  const base = at(new THREE.Mesh(new THREE.PlaneGeometry(45.6, 35.6), wellMat()), 0, wy, 0.93);
  // needle parked in the slit of a foam strip, both ends free
  const needle = needleGroup(12, 32); needle.rotation.z = -NEEDLE_SWEEP / 2 + Math.PI / 4; needle.position.set(-NEEDLE_R * Math.sin(NEEDLE_SWEEP / 2), 4.6, 4.02);
  const block = at(plate(roundRect(15, 4.6, 0.5), 1.8, foam(), 0.25, 3), 0, 7.6, 3.1);
  // 0.13 mm thread (drawn 0.16) from the swage over the rim, then 3.5 oval figure-of-eight turns: about 45 cm, as labelled
  needle.updateMatrix(); const sw = (needle.userData.swage as THREE.Vector3).clone().applyMatrix4(needle.matrix), sd = (needle.userData.swageDir as THREE.Vector3).clone().transformDirection(needle.matrix);
  const loops = 3.5, per = 100, f0 = 0.92, wind = (n: number) => { const g = n * TAU + f0, f = g + 0.22 * Math.sin(2 * g), k = 1 - 0.035 * n - 0.03 * Math.sin(n * 5.1); return new THREE.Vector3(19.6 * k * Math.sin(f), wy + 12.3 * k * Math.sin(2 * f) * (0.94 + 0.06 * Math.cos(n * 3)), 1.02 + n * 0.12 + 0.1 * Math.cos(f)); };
  const w0 = wind(0), wd = wind(0.01).sub(w0).normalize(); const lead = new THREE.CubicBezierCurve3(sw, sw.clone().addScaledVector(sd, 6).setZ(3.6), w0.clone().addScaledVector(wd, -6).setZ(3.5), w0).getPoints(26);
  const pts = lead.concat(Array.from({ length: loops * per }, (_v, i) => wind((i + 1) / per)));
  const wound = skin(pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y), sx = (b.y - a.y) / l, sy = -(b.x - a.x) / l; return [[0.08, 0], [0, 0.08], [-0.08, 0], [0, -0.08]].map(([u, v]): V3 => [p.x + sx * u, p.y + sy * u, p.z + v]); }), thread(), 100);
  return group(back, flapIn, flapOut, floor, base, deck, label, tongue(0.62), tongue(Math.PI - 0.62), tongue(Math.PI + 0.62), tongue(-0.62), block, needle, wound);
}
