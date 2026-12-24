import * as THREE from "three";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, engraving, group, lathe, mat } from "../kit";
import type { RY } from "../kit";

/**
 * Hand instruments. Millimetres, working tip at the origin, handle along +Y, flat side facing Z.
 * Outlines are traced from full-size catalogue views: 15C blade 39 mm, No. 3 handle 122 mm,
 * Molt 9 178 mm (8.4 / 4.3 mm ends), Minnesota 139 mm, Frazier-type cannula 3 mm.
 */

/* ----------------------------------------------------------------- helpers */
type V2 = [number, number];
const { sin, cos, abs, sqrt, min, max, PI, sign } = Math;
const lerp = THREE.MathUtils.lerp;
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** Monotone cubic through [x, y] keys: no overshoot, so widths and tapers stay clean. */
function through(keys: V2[]) {
  const n = keys.length, d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0]));
  const m = keys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => {
    if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (x - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return keys[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + keys[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}

/** Collects triangles, then gives smooth normals inside surfaces and hard ones across real edges. */
class Skin {
  P: number[] = []; U: number[] = []; I: number[] = [];
  v(p: THREE.Vector3, u = p.x / 12, w = p.y / 12) { this.P.push(p.x, p.y, p.z); this.U.push(u, w); return this.P.length / 3 - 1; }
  tri(a: number, b: number, c: number) {
    const q = (i: number) => new THREE.Vector3(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]); const A = q(a);
    if (q(b).sub(A).cross(q(c).sub(A)).lengthSq() > 1e-12) this.I.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }
  geometry(crease = 34) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.U, 2)); g.setIndex(this.I);
    return mergeVertices(toCreasedNormals(g, THREE.MathUtils.degToRad(crease)));
  }
  mesh(m: THREE.Material, crease = 34) { return new THREE.Mesh(this.geometry(crease), m); }
}

/** Skins closed loops (each running X -> +Z -> -X -> -Z) stacked along the direction of travel. */
function skin(loops: THREE.Vector3[][], m: THREE.Material, crease = 34, capStart = true, capEnd = true) {
  // v runs round the part, so the drawn / brushed finish lies along its length
  const s = new Skin(), k = loops[0].length, id = loops.map((l) => [...l, l[0]].map((p, j) => s.v(p, p.y / 12, j / k)));
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < k; j++) s.quad(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]);
  const cap = (l: number[], q: THREE.Vector3[], up: boolean) => { const c = s.v(q.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(k)); l.slice(0, k).forEach((a, j) => { const b = l[j + 1]; if (up) s.tri(c, b, a); else s.tri(c, a, b); }); };
  if (capStart) cap(id[0], loops[0], false); if (capEnd) cap(id[id.length - 1], loops[loops.length - 1], true);
  return s.mesh(m, crease);
}

/**
 * Flat stock cut to an outline and finished all the way round. `left` and `right` hold the two edges row by row
 * (row 0 nearest the tip); `rings` walk from the underside over the edge to the top as [inset from edge, height].
 */
function sheet(left: V2[], right: V2[], rings: V2[], m: THREE.Material, o: { cols?: number; warp?: (x: number, y: number, h: number) => THREE.Vector3; crease?: number; bottom?: boolean; top?: boolean } = {}) {
  const { cols = 1, warp = (x, y, h) => new THREE.Vector3(x, y, h), crease = 34, bottom = true, top = true } = o;
  const loop = [...right, ...[...left].reverse()], N = loop.length, R = right.length; const s = new Skin();
  const far = (i: number, d: number) => { for (let k = 1; k < N; k++) { const q = loop[(i + d * k + N * 2) % N]; if (Math.hypot(q[0] - loop[i][0], q[1] - loop[i][1]) > 1e-4) return q; } return loop[i]; };
  const miter = loop.map((p, i): V2 => {
    const a = far(i, -1), b = far(i, 1); const e = (u: V2, v: V2): V2 => { const x = v[0] - u[0], y = v[1] - u[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
    const n1 = e(a, p), n2 = e(p, b), k = max(0.45, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k];
  });
  const pt = (i: number, ins: number): V2 => [loop[i][0] - miter[i][0] * ins, loop[i][1] - miter[i][1] * ins];
  const add = (p: V2, h: number) => s.v(warp(p[0], p[1], h), p[0] / 12, p[1] / 12);
  const ids = rings.map(([ins, h]) => loop.map((_, i) => add(pt(i, ins), h)));
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < N; i++) { const n = (i + 1) % N; s.quad(ids[r][i], ids[r][n], ids[r + 1][n], ids[r + 1][i]); }
  const cap = (r: number, up: boolean) => {
    const [ins, h] = rings[r]; const rows = right.map((_, i) => { const a = pt(N - 1 - i, ins), b = pt(i, ins); return steps(0, 1, cols).map((u, j) => (j === 0 ? ids[r][N - 1 - i] : j === cols ? ids[r][i] : add([lerp(a[0], b[0], u), lerp(a[1], b[1], u)], h))); });
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < cols; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j]; if (up) s.quad(a, b, c, d); else s.quad(a, d, c, b); }
  };
  if (bottom) cap(0, false); if (top) cap(rings.length - 1, true);
  return s.mesh(m, crease);
}
/** Quarter-round edge as [inset, height] pairs from the side wall up to a face at height `h` (use negative h for the underside). */
const round = (r: number, h: number, n = 4): V2[] => steps(0, PI / 2, n).map((a) => [r * (1 - cos(a)), h - sign(h) * r * (1 - sin(a))]);

/** Laser marking drawn on its own transparent decal; w and h in mm, px pixels per mm. Reads along +X of the decal. */
const inks = new Map<string, THREE.Material>();
function marking(key: string, w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D) => void) {
  let m = inks.get(key);
  if (!m) {
    const c = document.createElement("canvas"); c.width = Math.round(w * px); c.height = Math.round(h * px); const x = c.getContext("2d")!; x.scale(px, px); x.fillStyle = x.strokeStyle = "#1e2125"; x.textAlign = "center"; x.textBaseline = "middle"; draw(x);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshStandardMaterial({ map: t, transparent: true, metalness: 0.35, roughness: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); inks.set(key, m);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
const font = (mm: number, weight = 600) => `${weight} ${mm}px 'Helvetica Neue', Arial, sans-serif`;

/** Diamond-knurled steel: the pyramids live in a normal map, so the pattern stays clean at phone size. */
function knurled() {
  let m = inks.get("knurl");
  if (!m) {
    const S = 64, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d")!, im = x.createImageData(S, S);
    // one tile holds two interleaved diamonds; height = distance to the nearest diagonal groove
    const hgt = (u: number, v: number) => { const a = abs((((u + v) % 1) + 1) % 1 - 0.5), b = abs((((u - v) % 1) + 1) % 1 - 0.5); return min(0.4, 1 - 2 * max(a, b)); };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S, v = 1 - j / S, e = 1 / S, dx = (hgt(u + e, v) - hgt(u - e, v)) / (2 * e), dy = (hgt(u, v + e) - hgt(u, v - e)) / (2 * e), k = 0.42, l = Math.hypot(dx * k, dy * k, 1), o = (j * S + i) * 4;
      im.data[o] = 127.5 - (dx * k * 127.5) / l; im.data[o + 1] = 127.5 - (dy * k * 127.5) / l; im.data[o + 2] = 127.5 + 127.5 / l; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 9); t.anisotropy = 8;
    m = new THREE.MeshStandardMaterial({ color: "#b4babf", metalness: 1, roughness: 0.36, normalMap: t }); inks.set("knurl", m);
  }
  return m;
}

/* ----------------------------------------------------------------- scalpel */
/** #15C blade on a No. 3 handle. Blade in the XY plane, tip at the origin, belly on +X, spine on -X. */
export function buildScalpel(): THREE.Group {
  const T = 0.19;                                                     // half thickness of the 0.38 mm blade
  const spine = (y: number) => (y < 14.2 ? (-1.4 * y) / 14.2 : -1.4 - (0.4 * (y - 14.2)) / 22.2);

  /* cutting edge: tight radius at the tip, long shallow belly */
  const edge = new THREE.CatmullRomCurve3(([[0, 0], [0.74, 0.86], [1.42, 1.95], [2.02, 3.3], [2.4, 4.7], [2.54, 6], [2.44, 7.1]] as V2[]).map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal").getSpacedPoints(26);
  const M = edge.length - 1, grind = 0.82;
  const inner = edge.map((p, i): V2 => { const a = edge[max(0, i - 1)], b = edge[min(M, i + 1)], l = a.distanceTo(b); return [p.x - ((b.y - a.y) / l) * grind, p.y + ((b.x - a.x) / l) * grind]; });
  const runIn = inner.findIndex(([x, y]) => x > spine(y)), start: V2 = [spine(inner[runIn][1] - 0.1), inner[runIn][1] - 0.1]; // the grind runs out through the spine at the tip ...
  for (let i = 0; i < runIn; i++) inner[i] = start;
  edge.push(edge[M]); inner.push([1.56, 8.25]);                          // ... and is cut off square by the notch at the back

  /* flat of the blade, cut back to where the grind starts */
  const body = new THREE.Shape(); body.moveTo(...inner[0]); for (const p of inner.slice(runIn)) body.lineTo(...p);
  body.splineThru(([[1.2, 8.7], [0.72, 9.7], [0.6, 10.7], [0.82, 11.7], [1.5, 12.7], [2.5, 13.55], [3.35, 14.2]] as V2[]).map((p) => new THREE.Vector2(...p)));
  body.quadraticCurveTo(3.72, 14.5, 3.76, 14.95); body.lineTo(3.98, 37.5); body.lineTo(3.2, 39.2); body.lineTo(-1.8, 36.4); body.lineTo(-1.4, 14.2); body.closePath();
  const slot = new THREE.Path(); // keyhole: 1.5 mm at the front, 2.6 mm at the back
  slot.moveTo(0.3, 15.4); slot.lineTo(0.22, 17.3); slot.lineTo(0.2, 22.9); slot.lineTo(-0.3, 23.9); slot.lineTo(-0.3, 32); slot.absarc(1, 32, 1.3, PI, 0, true); slot.lineTo(2.3, 23.9); slot.lineTo(1.8, 22.9); slot.lineTo(1.78, 17.3); slot.lineTo(1.7, 15.4); slot.closePath(); body.holes.push(slot);
  const flat = new THREE.ExtrudeGeometry(body, { depth: T * 2, bevelEnabled: false, curveSegments: 10 }); flat.translate(0, 0, -T);
  const bladeBody = new THREE.Mesh(toCreasedNormals(flat, 0.5), mat.satin());

  /* ground bevel, both sides: the main grind is a pale finish that reads bright from any angle, the honed rim is mirror steel */
  const strip = (cuts: V2[], m: THREE.Material) => {                  // cuts: [0 = start of the grind .. 1 = edge, z]
    const g = new Skin(), row = edge.map((e, i) => cuts.map(([k, z]) => g.v(new THREE.Vector3(lerp(inner[i][0], e.x, k), lerp(inner[i][1], e.y, k), z)))), c = cuts.length / 2;
    for (let i = 0; i <= M; i++) for (let j = 0; j < cuts.length - 1; j++) if (cuts[j][0] !== cuts[j + 1][0]) g.quad(row[i][j], row[i + 1][j], row[i + 1][j + 1], row[i][j + 1]);
    for (const [q, f] of [[row[0], false], [row[M + 1], true]] as const) for (let j = 0; j < c - 1; j++) { const [w, x, y, z] = [q[j], q[j + 1], q[cuts.length - 2 - j], q[cuts.length - 1 - j]]; if (f) g.quad(w, z, y, x); else g.quad(w, x, y, z); }
    return g.mesh(m, 9);
  };
  const bevel = group(strip([[0, -T], [0.92, -0.035], [0.92, 0.035], [0, T]], mat.paint("#ccd3d8")), strip([[0.92, -0.035], [1, 0], [1, 0], [0.92, 0.035]], mat.mirror()));
  const size = marking("15c", 4.4, 2, 48, (c) => { c.font = font(1.75, 700); c.fillText("15C", 2.2, 1.05); }); size.position.set(1.05, 35.15, T + 0.006); size.rotation.z = 0.12;
  const blade = group(bladeBody, bevel, size);

  /* No. 3 handle: lower half carries the neck under the blade heel, upper half starts at the diagonal shoulder */
  const cx = 1, end = 138, half = through([[36, 4.15], [44, 4.25], [68, 4.4], [100, 5.0], [128, 5.55], [138, 5.6]]);
  const thin = (y: number) => 1 - 0.0019 * max(0, y - 68), crown = (x: number, h: number) => (abs(h) > 1 ? sign(h) * 0.11 * ((x - cx) / 4) ** 2 : 0); // faces are very slightly crowned, as forged
  const warp = (x: number, y: number, h: number) => new THREE.Vector3(x, y, (h - crown(x, h)) * thin(y));
  const tail: V2[] = [...[48, 58, 68, 84, 100, 116, 126].map((y): V2 => [half(y), y]), ...steps(0, PI / 2, 9).map((a): V2 => [half(132.6) * cos(a) ** 0.92, 132.6 + (end - 132.6) * sin(a)])];
  const side = (k: 1 | -1) => tail.map(([w, y]): V2 => [cx + k * w, y]);
  const H = 1.55, shelf = -T - 0.01;
  const neckL = through([[31, 0.05], [33, 0], [34.6, -0.75], [35.8, -2.2], [36.7, -3.15], [42, cx - half(42)]]), neckR = through([[31, 1.95], [34, 2.05], [36.5, 2.7], [39, 4.1], [40.8, 5.05], [42, cx + half(42)]]), ny = [31, 33, 34, 34.8, 35.4, 36, 36.7, 38, 39, 40, 41, 42];
  const lower = sheet([...ny.map((y): V2 => [neckL(y), y]), ...side(-1)], [...ny.map((y): V2 => [neckR(y), y]), ...side(1)], [...round(0.7, -H).reverse(), [0, shelf]], mat.satin(), { warp, cols: 6 });
  const upper = sheet([[-3.14, 36.15], [neckL(39), 39], [cx - half(42), 42], ...side(-1)], [[neckR(40.9), 40.9], [neckR(41.4), 41.4], [cx + half(42), 42], ...side(1)], [[0, shelf], ...round(0.7, H), [1.1, H], [1.32, H - 0.28]], mat.satin(), { warp, bottom: false, cols: 6 });

  /* tang: locks the blade, visible through the keyhole */
  const tb: V2[] = [...steps(0, PI / 2, 5).map((a): V2 => [0.98 * sin(a), 17.05 - 0.98 * cos(a)]), ...steps(PI / 2, 0, 5).map((a): V2 => [0.98 * sin(a), 31.9 + 0.98 * cos(a)])];
  const tang = sheet(tb.map(([x, y]): V2 => [cx - x, y]), tb.map(([x, y]): V2 => [cx + x, y]), [...round(0.45, -1.25, 3).reverse(), ...round(0.45, 0.95, 3)], mat.satin());

  /* thirteen transverse grip ribs on each face */
  const rb = new Skin(); for (const f of [1, -1]) for (let i = 0; i < 13; i++) {
    const y0 = 46.2 + i * 1.68, base = f > 0 ? H - 0.44 : H - 0.16, top = f > 0 ? H + 0.05 : H + 0.3; const w = half(y0) - 1.02;
    const id = ([[0, 0], [0.24, 1], [0.78, 1], [1.02, 0]] as V2[]).map(([dy, k]) => ([[-w, 0], [-w + 0.3, 1], [w - 0.3, 1], [w, 0]] as V2[]).map(([x, e]) => rb.v(new THREE.Vector3(cx + x, y0 + dy, f * thin(y0) * lerp(base, top, min(k, e))))));
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const q = [id[a][b], id[a][b + 1], id[a + 1][b + 1], id[a + 1][b]] as const; if (f > 0) rb.quad(...q); else rb.quad(q[0], q[3], q[2], q[1]); }
  }
  const ribs = rb.mesh(mat.satin(), 20);

  /* 6 cm rule reading from the tail, size number on the back */
  const rule = marking("rule", 64, 7.4, 16, (c) => {
    c.lineWidth = 0.17; c.beginPath(); for (let i = 0; i <= 60; i++) { const x = 2 + i; c.moveTo(x, 0.4); c.lineTo(x, i % 10 === 0 ? 3.7 : i % 5 === 0 ? 2.9 : 2.1); } c.stroke();
    c.font = font(2.3); for (let i = 0; i <= 6; i++) c.fillText(String(i), 2 + i * 10, 5.5);
  });
  const tilt = Math.atan(0.0019 * (H - 0.28)); rule.rotation.set(-tilt, 0, -PI / 2, "XYZ"); rule.position.set(cx, 100.6, (H - 0.28) * thin(100.6) + 0.012);
  const no = marking("no3", 7, 7, 24, (c) => { c.lineWidth = 0.22; c.beginPath(); c.arc(3.5, 3.5, 2.6, 0, PI * 2); c.stroke(); c.font = font(3.2); c.fillText("3", 3.5, 3.65); });
  no.rotation.set(0, PI, PI / 2); no.position.set(cx, 129, -H * thin(129) - 0.02);

  const o = group(blade, tang, lower, upper, ribs, rule, no); o.userData.length = end; o.userData.blade = blade; return o;
}

/* ---------------------------------------------------------------- elevator */
interface End { len: number; rows: number; w: (y: number) => number; face: (y: number) => number; back: (y: number) => number; z: (y: number) => number }
/** Forged working end: crescent section with a sharp rim at the tip, flowing into a round shank. */
function workingEnd(e: End, m: THREE.Material, radial = 24) {
  const loops: THREE.Vector3[][] = [];
  for (let i = 0; i <= e.rows; i++) {
    const y = 0.012 + (e.len - 0.012) * (i / e.rows) ** 1.75, d = 0.05, dz = (e.z(y + d) - e.z(max(0, y - d))) / (d + min(y, d)), l = Math.hypot(1, dz), w = e.w(y) / 2, f = e.face(y), b = e.back(y);
    const ef = lerp(2, 1, THREE.MathUtils.clamp(f / w, 0, 1)), eb = lerp(1.7, 1, THREE.MathUtils.smoothstep(y, e.len * 0.25, e.len * 0.6));
    loops.push(steps(0, 2 * PI, radial).slice(0, -1).map((a) => { const s = sin(a), h = s >= 0 ? f * s ** ef : -b * (-s) ** eb; return new THREE.Vector3(cos(a) * w, y - (h * dz) / l, e.z(y) + h / l); }));
  }
  return skin(loops, m, 38);
}

/** Molt 9 periosteal elevator: 8.4 mm spoon at the origin (concave face +Z), 4.3 mm pointed end at the top. */
export function buildElevator(): THREE.Group {
  const L = 178, collar = 3.35;
  const sw = through([[6.3, 8.4], [6.5, 8.4], [9, 7.95], [12, 6.55], [15, 5.0], [18, 3.85], [22, 3.05], [26, 2.9], [31, 3.4], [38, 5.1], [44, 6.5], [47, 6.7]]);
  const spoon = workingEnd({
    len: 46, rows: 46, w: (y) => (y < 6.4 ? 8.4 * sqrt(1 - ((6.4 - y) / 6.4) ** 2) : sw(y)),
    face: through([[0, 0], [3, -0.5], [7, -0.95], [11, -0.85], [15, -0.35], [19, 0.55], [23, 1.3], [26, 1.45], [31, 1.7], [38, 2.55], [44, 3.25], [47, 3.35]]),
    back: through([[0, 0.05], [2, 0.7], [7, 1.55], [11, 1.75], [15, 1.7], [19, 1.6], [23, 1.5], [26, 1.45], [31, 1.7], [38, 2.55], [44, 3.25], [47, 3.35]]),
    z: through([[0, 0], [3, -0.62], [8, -1.15], [14, -1.2], [24, -0.65], [36, 0], [47, 0]]),
  }, mat.satin());
  const pw = through([[0, 0], [1.2, 1.15], [3, 2.35], [6, 3.6], [10, 4.3], [14, 3.95], [19, 3.1], [24, 2.7], [29, 2.75], [36, 3.7], [44, 6.1], [47, 6.6], [49, 6.7]]);
  const point = workingEnd({
    len: 48, rows: 40, w: pw,
    face: through([[0, 0], [4, -0.3], [10, -0.42], [15, 0], [20, 0.9], [25, 1.3], [29, 1.375], [36, 1.85], [44, 3.05], [47, 3.3], [49, 3.35]]),
    back: through([[0, 0.05], [3, 0.6], [9, 1.15], [15, 1.4], [20, 1.4], [25, 1.35], [29, 1.375], [36, 1.85], [44, 3.05], [47, 3.3], [49, 3.35]]),
    z: through([[0, 0], [5, -1.0], [12, -1.75], [22, -1.4], [36, 0], [49, 0]]),
  }, mat.satin(), 20);
  point.rotation.z = PI; point.position.set(0, L, 0);

  /* round 9.4 mm handle, 82 mm long: coned ends, machined rings, two knurled zones, plain centre */
  const a = 46, b = 130, R = 4.7, groove = (y: number): RY[] => [[R, y - 0.45], [R - 0.38, y - 0.28], [R - 0.38, y + 0.28], [R, y + 0.45]];
  const front: RY[] = [[0, a - 1.6], [collar - 0.1, a - 1.6], [collar, a - 1.4], [collar, a], [3.6, a], [3.8, a + 0.2], [R - 0.08, a + 9.8], [R, a + 10.6], ...groove(a + 12), [R, a + 13.4], [R - 0.14, a + 13.6], [R - 0.14, a + 35], [R, a + 35.2], ...groove(a + 36.2)];
  const handle = lathe([...front, ...front.map(([r, y]): RY => [r, a + b - y]).reverse()], mat.satin(), 40);
  const knurl = (y: number) => lathe([[R - 0.1, y], [R + 0.04, y + 0.16], [R + 0.04, y + 21.04], [R - 0.1, y + 21.2]], knurled(), 40);
  const o = group(spoon, point, handle, knurl(a + 13.7), knurl(b - 34.9), engraving("MOLT 9", R + 0.012, (a + b) / 2, 1.9, 10.1)); o.userData.length = L; return o;
}

/* --------------------------------------------------------------- retractor */
/** Minnesota retractor: one bent strip, 139 mm. Retracting blade at the origin with its face toward +Z. */
export function buildRetractor(): THREE.Group {
  const S = 152, W = 20.5, t = 0.6;
  /* bend angle of the strip along its length, integrated to a centre line in the YZ plane */
  const bend = through([[0, -11], [12, -7], [30, 0], [42, 5], [50, 44], [58, 52], [68, 46], [80, 4], [100, -1], [133, -3], [138, 6], [145.5, 56], [152, 70]]);
  const n = 616, cy = [0], cz = [0]; for (let i = 0; i < n; i++) { const th = (bend(((i + 0.5) * S) / n) * PI) / 180; cy.push(cy[i] + (cos(th) * S) / n); cz.push(cz[i] + (sin(th) * S) / n); }
  const sag = (x: number, s: number) => { const k = 0.0021 * THREE.MathUtils.smoothstep(s, 0, 16) + 0.0006; return [k * abs(x) ** 3, 3 * k * x * abs(x)]; };
  const warp = (x: number, s: number, h: number) => {
    const u = (THREE.MathUtils.clamp(s, 0, S) * n) / S, i = min(n - 1, Math.floor(u)), f = u - i, th = (bend(s) * PI) / 180, [d, sl] = sag(x, s), l = Math.hypot(1, sl);
    const X = x + (h * sl) / l, Z = h / l - d; return new THREE.Vector3(X, lerp(cy[i], cy[i + 1], f) - Z * sin(th), lerp(cz[i], cz[i + 1], f) + Z * cos(th));
  };
  const hw = through([[13, 8.9], [24, 9.7], [40, W / 2], [90, W / 2], [136, W / 2], [143, 9.8]]);
  const out: V2[] = [...steps(0, PI / 2, 12).map((a): V2 => [hw(13) * sin(a) ** 0.9, 13 * (1 - cos(a))]), ...[18, 24, 30, 36, 40, 43, 45.5, 48, 50.5, 53, 56, 59, 62, 65, 68, 71, 74, 77, 80, 84, 92, 104, 116, 126, 131, 134, 136.5, 138.5, 140.5, 142].map((s): V2 => [hw(s), s]), ...steps(0, PI / 2, 11).map((a): V2 => [hw(143) * cos(a) ** 0.7, 143 + 9 * sin(a)])];
  const strip = sheet(out.map(([x, y]): V2 => [-x, y]), out, [...round(0.5, -t, 3).reverse(), ...round(0.5, t, 3)], mat.satin(), { cols: 14, warp });
  const mark = marking("ss", 26, 2.6, 24, (c) => { c.font = font(1.7); c.fillText("STAINLESS STEEL", 13, 1.35); }); const mp = mark.geometry = new THREE.PlaneGeometry(2.6, 26, 1, 8), pos = mp.getAttribute("position"), uv = mp.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) { const p = warp(pos.getX(i), 110 + pos.getY(i), -t - 0.05); pos.setXYZ(i, p.x, p.y, p.z); uv.setXY(i, uv.getY(i), uv.getX(i)); }
  mp.getIndex()!.array.reverse(); mp.computeVertexNormals();
  const o = group(strip, mark); o.userData.length = 139; return o;
}

/* ----------------------------------------------------------------- suction */
/** Frazier-type surgical suction: 3 mm cannula with a distal bend, finger rest with vent hole, hose nipple and clear tubing. */
export function buildSuction(): THREE.Group {
  /* centre line: 14 mm straight tip leaning 36 degrees, 42 mm radius bend, then straight up at z = zs */
  const th = (36 * PI) / 180, s0 = 14, Rb = 42, s1 = s0 + Rb * th, zs = s0 * sin(th) + Rb * (1 - cos(th)), y1 = s0 * cos(th) + Rb * sin(th);
  const path = (s: number): [y: number, z: number, a: number] => { if (s < s0) return [s * cos(th), s * sin(th), th]; if (s > s1) return [y1 + s - s1, zs, 0]; const a = th - (s - s0) / Rb; return [s0 * cos(th) + Rb * (sin(th) - sin(a)), s0 * sin(th) + Rb * (cos(a) - cos(th)), a]; };
  const pipe = (prof: V2[], m: THREE.Material, radial = 24, start = false, stop = false) => skin(prof.map(([s, r]) => { const [y, z, a] = path(s); return steps(0, 2 * PI, radial).slice(0, -1).map((q) => new THREE.Vector3(r * cos(q), y - r * sin(q) * sin(a), z + r * sin(q) * cos(a))); }), m, 40, start, stop);
  const ri = 1.06, ro = 1.5, mid = (ri + ro) / 2, lip = (ro - ri) / 2, y2 = 96, s2 = s1 + y2 - y1;
  const cannula = pipe([[3, ri], [lip, ri], ...steps(PI, 0, 6).slice(1, -1).map((a): V2 => [lip * (1 - sin(a)), mid + lip * cos(a)]), [lip, ro], [7, ro], [s0, ro], ...steps(s0, s1, 14).slice(1).map((s): V2 => [s, ro]), [s2 + 1, ro]], mat.satin());
  const lumen = pipe([[2.6, 0.01], [2.6, ri - 0.03], [0.34, ri - 0.008]], mat.black(), 24);

  /* finger rest: round barrel milled to a concave thumb saddle on +Z, flatter relief behind */
  const saddle = (u: number) => 2.05 + 1.75 * abs(u) ** 2.6;
  const rest = [0, 0.25, 0.8, 2, 4, 6, 8, 10, 12, 14, 16, 18, 19.2, 19.75, 20].map((d) => {
    const r = 5.6 - 0.6 * max(0, 1 - min(d, 20 - d) / 0.8) ** 2, a1 = Math.asin(saddle((d - 10) / 10) / r), a2 = Math.asin(3.9 / r);
    const arc = steps(-a2, a1, 10).map((a): V2 => [r * cos(a), r * sin(a)]), x1 = arc[10][0], x2 = arc[0][0];
    return [...arc, ...steps(x1, -x1, 6).slice(1, -1).map((x): V2 => [x, arc[10][1]]), ...arc.map(([x, z]): V2 => [-x, z]).reverse(), ...steps(-x2, x2, 6).slice(1, -1).map((x): V2 => [x, arc[0][1]])].map(([x, z]) => new THREE.Vector3(x, y2 + d, zs + z));
  });
  const grip = skin(rest, mat.satin(), 26);
  const vent = lathe([[1.8, 0], [1.68, 0.16], [1.4, 0.2], [1.15, 0.08]], mat.steel(), 28); vent.rotation.x = PI / 2; vent.position.set(0, y2 + 9.6, zs + 2.03);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), mat.black()); hole.position.set(0, y2 + 9.6, zs + 2.16);

  /* ferrule, waist, coupling rings, stepped hose nipple */
  const y3 = y2 + 20, up = (o: THREE.Mesh) => at(o, 0, 0, zs);
  const ferrule = up(lathe([[1.5, y2 - 3.2], [2.05, y2 - 3], [2.3, y2 - 2.6], [2.3, y2 + 0.2]], mat.steel(), 28));
  const hub = up(lathe([[3.5, y3 - 0.2], [3.2, y3 + 0.7], [3.05, y3 + 2], [3.5, y3 + 3.2], [4.6, y3 + 4], [4.6, y3 + 15.2], [3.4, y3 + 15.8], [3.4, y3 + 17], [4.35, y3 + 17], [3.75, y3 + 22], [4.05, y3 + 22], [3.45, y3 + 27], [3.75, y3 + 27], [3.0, y3 + 32], [2.7, y3 + 32.3], [2.0, y3 + 32.3], [2.0, y3 + 29]], mat.steel(), 32));
  const ring = (y: number) => skin([[0, 5.2], [0.45, 5.75], [4.05, 5.75], [4.5, 5.2]].map(([d, r]) => steps(0, 2 * PI, 80).slice(0, -1).map((a, i) => { const q = r + (r > 5.5 && i % 2 ? 0.22 : 0); return new THREE.Vector3(q * cos(a), y + d, zs + q * sin(a)); })), mat.satin(), 12);

  /* clear tubing pushed over the nipple, cut short */
  const yt = y3 + 18.6, tubeAt = (q: number): [number, number, number] => { const k = max(0, q - 14) / 34; return [0, yt + q - k * k * 3.4, zs - 9 * k * k]; };
  const lean = (q: number) => Math.atan2((-18 * max(0, q - 14)) / 34 / 34, 1);
  const hose = (prof: V2[]) => prof.map(([q, r]) => { const [, y, z] = tubeAt(q), a = lean(q); return steps(0, 2 * PI, 24).slice(0, -1).map((b) => new THREE.Vector3(r * cos(b), y - r * sin(b) * sin(a), z + r * sin(b) * cos(a))); });
  const tubing = skin(hose([[0, 4.3], [0, 5.5], [0.3, 5.75], [4, 5.55], [8, 5.45], [13, 5.2], [18, 5], [23, 5], [28, 5], [33, 5], [38, 5], [43, 5], [47.8, 5], [48, 4.85], [48, 3.45], [43, 3.4], [38, 3.4], [33, 3.4], [28, 3.4], [23, 3.4], [18, 3.4], [13.5, 3.5], [0, 4.3]]), mat.clear("#e6eff5", 0.2), 34, false, false); tubing.renderOrder = 2;
  const o = group(cannula, lumen, grip, vent, hole, ferrule, hub, ring(y3 + 4.6), ring(y3 + 10.1), tubing); o.userData.length = y3 + 32; o.userData.tubing = tubing; return o;
}
