import * as THREE from "three";
import { at, engraving, lathe, loft, mat, plate, rod, tube, type RY, type Section } from "../kit";

/**
 * Powered equipment: 20:1 surgical contra-angle, implant motor unit and the hanging saline bag.
 * Millimetres, real size. Envelope dimensions follow published data sheets for this class of device:
 * head 10.2 x 14.8 mm, contra-angle 102 mm long, motor 23 mm diameter, console 262 x 291 x 100 mm.
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const GREEN = "#1f9d57";
const DARK_GREEN = "#14663a";

/** Smooth (C1) interpolation through [position, value] stations. */
function spline(k: [s: number, v: number][]) {
  const n = k.length;
  const slope = k.map((_, i) => { const a = k[Math.max(0, i - 1)], b = k[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (s: number) => {
    if (s <= k[0][0]) return k[0][1];
    if (s >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (s > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], f = (s - k[i][0]) / h, f2 = f * f, f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * k[i][1] + (f3 - 2 * f2 + f) * h * slope[i] + (3 * f2 - 2 * f3) * k[i + 1][1] + (f3 - f2) * h * slope[i + 1];
  };
}

/** Guarantees outward-facing triangles whatever the sweep direction of the part (signed volume test). */
function outward(mesh: THREE.Mesh) {
  const g = mesh.geometry, p = g.getAttribute("position"), n = g.getAttribute("normal"), ix = g.index!;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let vol = 0;
  for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2)); vol += a.dot(b.cross(c)); }
  if (vol < 0) { for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  return mesh;
}

/** Outline corner: position and fillet radius. */
type Corner = [x: number, y: number, r: number];
/**
 * Moulded slab: convex outline (counter-clockwise, XY plane) with filleted corners, extruded along Z and
 * finished with a true rounded edge of radius `edge`. Normals are analytic, so faces stay flat and edges smooth.
 */
function moulded(outline: Corner[], depth: number, edge: number, m: THREE.Material, arc = 6, edgeSteps = 4) {
  const ring: { x: number; y: number; nx: number; ny: number }[] = [];
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = outline[(i + n - 1) % n], [bx, by, r] = outline[i], [cx, cy] = outline[(i + 1) % n];
    const d1 = Math.hypot(bx - ax, by - ay), d2 = Math.hypot(cx - bx, cy - by);
    const ux = (bx - ax) / d1, uy = (by - ay) / d1, vx = (cx - bx) / d2, vy = (cy - by) / d2;
    const turn = Math.acos(THREE.MathUtils.clamp(ux * vx + uy * vy, -1, 1)), back = r * Math.tan(turn / 2);
    const ox = bx - ux * back - uy * r, oy = by - uy * back + ux * r, a0 = Math.atan2(-ux, uy);
    for (let j = 0; j <= arc; j++) { const a = a0 + (turn * j) / arc, nx = Math.cos(a), ny = Math.sin(a); ring.push({ x: ox + nx * r, y: oy + ny * r, nx, ny }); }
  }
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], k = ring.length;
  const steps: { inset: number; z: number; c: number; s: number }[] = [];
  for (const side of [-1, 1]) for (let j = 0; j <= edgeSteps; j++) { const a = ((side < 0 ? edgeSteps - j : j) / edgeSteps) * Math.PI / 2; steps.push({ inset: edge * (1 - Math.cos(a)), z: side * (depth / 2 - edge + edge * Math.sin(a)), c: Math.cos(a), s: side * Math.sin(a) }); }
  for (const t of steps) for (let i = 0; i <= k; i++) { const q = ring[i % k]; const x = q.x - q.nx * t.inset, y = q.y - q.ny * t.inset; P.push(x, y, t.z); N.push(q.nx * t.c, q.ny * t.c, t.s); U.push(x / 20, y / 20); }
  for (let j = 0; j < steps.length - 1; j++) for (let i = 0; i < k; i++) { const a = j * (k + 1) + i, b = a + k + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const j of [0, steps.length - 1]) {
    const t = steps[j], base = P.length / 3; let sx = 0, sy = 0;
    for (const q of ring) { sx += (q.x - q.nx * t.inset) / k; sy += (q.y - q.ny * t.inset) / k; }
    P.push(sx, sy, t.z); N.push(0, 0, Math.sign(t.s)); U.push(sx / 20, sy / 20);
    for (let i = 0; i < k; i++) { const a = j * (k + 1) + i; if (j) I.push(base, a, a + 1); else I.push(base, a + 1, a); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return new THREE.Mesh(g, m);
}
const box = (w: number, h: number, r: number): Corner[] => [[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]];

/** Canvas drawn once and reused by every copy of the model. */
const textures = new Map<string, THREE.CanvasTexture>();
function drawn(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  let t = textures.get(key);
  if (!t) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; textures.set(key, t); }
  return t;
}
const shared = new Map<string, THREE.Material>();
/** Materials that carry a canvas texture, shared between copies. */
const materials = (key: string, make: () => THREE.Material) => { let m = shared.get(key); if (!m) { m = make(); shared.set(key, m); } return m; };
const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/* ------------------------------------------------------------------ contra-angle */
const NECK_DEG = 3, GRIP_DEG = 22, STRAIGHT = 42;
const radiusAt = spline([[0, 4.4], [2.4, 4.42], [4.2, 4.28], [6.5, 3.95], [10, 3.72], [16, 3.95], [24, 4.75], [32, 5.95], [40, 7.15], [48, 8.05], [56, 8.55], [66, 8.7], [78, 8.7], [86, 8.95], [92, 9.7], [97, 10.1]]);
/** the neck is slightly deeper than wide near the head, round from the bend onwards */
const depthAt = spline([[0, 4.6], [4.5, 4.55], [5.3, 4.2], [6.4, 3.92], [8, 3.76], [10, 3.74], [16, 3.98], [24, 4.8], [32, 5.95], [40, 7.15], [48, 8.05]]);
const slopeAt = (s: number) => THREE.MathUtils.degToRad(NECK_DEG + (GRIP_DEG - NECK_DEG) * THREE.MathUtils.smootherstep(s, 13, STRAIGHT));

/** Centreline by arc length from the head axis: curvature is continuous from neck to grip. */
const centre = (() => {
  const step = 0.25, pts: THREE.Vector3[] = [V(0, 5.75, 0)];
  for (let i = 1; i <= STRAIGHT / step; i++) { const a = slopeAt((i - 0.5) * step), p = pts[i - 1]; pts.push(V(0, p.y + Math.sin(a) * step, p.z + Math.cos(a) * step)); }
  return (s: number) => {
    if (s >= STRAIGHT) { const a = slopeAt(STRAIGHT); return pts[pts.length - 1].clone().add(V(0, Math.sin(a), Math.cos(a)).multiplyScalar(s - STRAIGHT)); }
    const f = Math.max(0, s / step), i = Math.min(pts.length - 2, Math.floor(f)); return pts[i].clone().lerp(pts[i + 1], f - i);
  };
})();
/** Point beside the body: `deg` below the +X side, `gap` clear of the surface. */
const beside = (s: number, deg: number, gap: number, r = radiusAt(s), d = s < 48 ? depthAt(s) : r) => {
  const a = THREE.MathUtils.degToRad(deg), t = slopeAt(s), down = (d + gap) * Math.sin(a);
  return centre(s).add(V((r + gap) * Math.cos(a), -down * Math.cos(t), down * Math.sin(t)));
};
const neckSections = (s0: number, s1: number, count: number, grow = 0): Section[] /* denser towards the head */ => Array.from({ length: count + 1 }, (_, i) => {
  const s = s0 + (s1 - s0) * Math.pow(i / count, 1.5), c = centre(s); return { p: [c.x, c.y, c.z], w: (radiusAt(s) + grow) * 2, t: (depthAt(s) + grow) * 2, n: 2.15 - 0.15 * THREE.MathUtils.smoothstep(s, 24, 40) };
});

export function buildHandpiece(): THREE.Group {
  const g = new THREE.Group();

  /* head: small rounded barrel, push-button cap, chuck sleeve */
  g.add(lathe([[3.0, 1.15], [3.5, 0.95], [4.2, 1.15], [4.75, 1.7], [5.02, 2.5], [5.1, 3.4], [5.1, 10.1], [4.98, 10.4], [4.7, 10.45], [4.7, 10.8]], mat.satin(), 48));
  g.add(lathe([[4.6, 10.7], [4.92, 10.72], [5.05, 10.9], [5.05, 11.35], [4.9, 11.5], [4.86, 12.2], [4.68, 13.05], [4.3, 13.8], [3.8, 14.3], [3.35, 14.55], [3.12, 14.58], [3.0, 14.45], [2.92, 14.12], [1.5, 14.08], [0, 14.16]], mat.steel(), 48, 32));
  g.add(lathe([[1.22, 3.4], [1.22, 0.22], [1.42, 0], [2.5, 0], [2.85, 0.3], [2.9, 1.3], [3.1, 1.35]], mat.steel(), 40));
  g.add(rod(1.22, 1.22, 2.1, 3.3, mat.black(), 0.02, 20));

  /* neck and bend, then the straight grip as a turned part on the same axis */
  g.add(outward(loft(neckSections(2.4, STRAIGHT, 40), mat.satin(), 38, 32, false)));
  const grip = new THREE.Group(); grip.position.copy(centre(STRAIGHT)); grip.rotation.x = Math.PI / 2 - THREE.MathUtils.degToRad(GRIP_DEG); g.add(grip);
  const Y = (s: number) => s - STRAIGHT;
  const body: RY[] = [];
  body.push([radiusAt(42) - 0.3, Y(42)], [radiusAt(42.3), Y(42.3)]);   // fine joint line where the neck screws on
  for (const s of [44, 46.5, 49, 52]) body.push([radiusAt(s), Y(s)]);
  for (let i = 0; i < 8; i++) { const s = 54 + i * 2.2, r = radiusAt(s); body.push([r, Y(s)], [r - 0.26, Y(s + 0.28)], [r - 0.26, Y(s + 0.5)], [r, Y(s + 0.78)]); }
  for (const s of [74, 80, 84.6]) body.push([radiusAt(s), Y(s)]);
  body.push([8.6, Y(84.8)], [8.6, Y(87.6)], [radiusAt(87.8), Y(87.8)], [radiusAt(89), Y(89)], [radiusAt(89) - 0.3, Y(89.2)]);
  grip.add(lathe(body, mat.satin(), 42));
  grip.add(lathe([[8.6, Y(84.85)], [8.95, Y(84.95)], [9.08, Y(87.45)], [8.6, Y(87.55)]], mat.paint(DARK_GREEN), 48));
  grip.add(lathe([[8.9, Y(89.2)], [9.5, Y(89.3)], [9.85, Y(89.9)], [10.1, Y(91.6)], [10.1, Y(95.6)], [9.8, Y(96.4)], [9.0, Y(96.5)]], mat.mirror(), 48));
  grip.add(at(engraving("20 : 1", 8.78, 0, 4.6, 18), 0, Y(78.6), 0)).children.at(-1)!.rotation.y = THREE.MathUtils.degToRad(112);

  /* motor: 23 mm sleeve, rear cone, bend relief and cord */
  grip.add(lathe([[8.8, Y(96)], [8.8, Y(97.4)], [10.7, Y(97.4)], [11.2, Y(97.8)], [11.5, Y(98.8)], [11.5, Y(103)], [11.2, Y(103.3)], [11.2, Y(103.9)], [11.5, Y(104.2)], [11.5, Y(126)], [11.3, Y(128)], [10.6, Y(130.6)], [9.4, Y(132.8)], [8.2, Y(133.8)]], mat.satin(), 42));
  const relief: RY[] = [[8.1, Y(133.4)], [7.6, Y(135.4)], [6.4, Y(136.6)]];
  for (let i = 0; i < 4; i++) { const r = 5.7 - i * 0.5, s = 137 + i * 2.8; relief.push([r, Y(s)], [r - 0.1, Y(s + 1.6)], [r - 0.85, Y(s + 1.9)], [r - 0.95, Y(s + 2.65)]); }
  relief.push([3.6, Y(148.6)], [3.0, Y(149)]);
  grip.add(lathe(relief, mat.silicone("#23272b"), 24, 40));
  const cordAt = (s: number) => { const u = Math.max(0, s - 143); return centre(s).add(V(0, -0.0056 * u * u, 0)); };
  g.add(tube([142, 150, 158, 168, 178, 186].map(cordAt), 3.05, mat.silicone("#9aa2a8"), 18, 12));

  /* external spray: steel cannula from the hose joint, along the neck, ending beside the chuck */
  const nozzle = V(3.0, -1.3, 5.5), nozzleDir = V(0, -27, 0).sub(nozzle).normalize(), back = (d: number) => nozzle.clone().addScaledVector(nozzleDir, -d);
  const LOW = 34;
  g.add(tube([nozzle, back(1.3), back(2.5), V(3.42, 2.5, 6.75), beside(9.4, LOW + 2, 0.95), beside(13, LOW, 0.95), beside(17, LOW, 0.95), beside(24, LOW, 0.95), beside(31, LOW, 1.1)], (t) => (t < 0.035 ? 0.62 + t * 4 : 0.76), mat.steel(), 66, 9));
  const bore = rod(0.42, 0.42, -0.06, 0.06, mat.black(), 0, 14); bore.position.copy(nozzle); bore.quaternion.setFromUnitVectors(V(0, 1, 0), nozzleDir); g.add(bore);
  /* clip: snap ring around the neck with a saddle for the cannula */
  const band = ([[14.4, 0.3], [14.7, 0.6], [16.6, 0.68], [18.5, 0.6], [18.8, 0.3]] as const).map(([s, grow]) => neckSections(s, s + 1, 1, grow)[0]);
  g.add(outward(loft(band, mat.paint(GREEN), 8, 32, false)));
  g.add(tube([14.1, 16.6, 19.1].map((s) => beside(s, LOW, 0.98)), (t) => 1.1 + 0.32 * Math.sqrt(Math.sin(Math.PI * THREE.MathUtils.clamp(t, 0.02, 0.98))), mat.paint(GREEN), 10, 14));
  /* silicone hose pushed on to the cannula, held at the coupling */
  const run = [28, 34, 44, 58].map((s) => beside(s, LOW, s < 30 ? 1.1 : 1.85));
  run.push(...[78, 98, 114, 130].map((s) => beside(s, LOW, s < 90 ? 2.9 : 1.9, s < 90 ? 8.9 : 11.5, s < 90 ? 8.9 : 11.5)), beside(143, 40, 1.4, 8.2, 8.2), ...[158, 172, 185.5].map((s) => cordAt(s).add(V(3.7, -3, 0))));
  g.add(tube(run, (t) => (t < 0.02 ? 1.45 : 1.75), mat.clear("#dfeaf0", 0.5), 44, 9));
  const tie = [164.5, 165, 168, 168.5].map((s, i): Section => { const c = cordAt(s).add(V(1.85, -1.5, 0)), e = i % 3 ? 0 : 0.8; return { p: [c.x, c.y, c.z], w: 12.4 - e, t: 7.4 - e, x: [0.777, -0.629, 0] }; });
  g.add(outward(loft(tie, mat.black(), 6, 20, false)));
  /* light window under the neck, facing the drill */
  const lens = lathe([[1.5, -0.3], [1.42, 0.12], [1.0, 0.36], [0, 0.45]], mat.paint("#f3efdf"), 18, 60); lens.position.copy(centre(9.2)).add(V(0, -depthAt(9.2) + 0.12, 0)); lens.rotation.x = Math.PI - 0.1; lens.scale.z = 1.45; g.add(lens);

  g.userData.nozzle = nozzle; g.userData.nozzleDir = nozzleDir;
  g.userData.gripAxis = V(0, Math.sin(slopeAt(STRAIGHT)), Math.cos(slopeAt(STRAIGHT)));
  return g;
}

/* -------------------------------------------------------------------- motor unit */
/** Operating screen: speed, torque and saline level, with a black border so it runs to the edge of the glass. */
const motorScreen = () => drawn("motor", 1494, 640, (c) => {
  const text = (t: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = "left") => { c.font = `${font} ${FONT}`; c.fillStyle = fill; c.textAlign = align; c.fillText(t, x, y); };
  const panel = (x: number, y: number, w: number, h: number, fill: string, r = 26) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  c.fillStyle = "#04080b"; c.fillRect(0, 0, 1494, 640); c.translate(43, 0);
  const steps = ["Pilot", "Drill", "Profile", "Implant"];
  steps.forEach((t, i) => { const on = i === 1, x = 36 + i * 236; panel(x, 34, 220, 76, on ? "#12a594" : "#101b22", 38); text(t, x + 110, 85, "600 36px", on ? "#ffffff" : "#8ea3ad", "center"); });
  text("20:1", 1372, 86, "600 40px", "#8ea3ad", "right");
  panel(36, 140, 610, 464, "#0c161c"); text("SPEED", 76, 206, "600 36px", "#7fd6ca"); text("rpm", 606, 206, "500 36px", "#8ea3ad", "right"); text("800", 341, 460, "600 268px", "#f4fbfb", "center");
  panel(672, 140, 440, 464, "#0c161c"); text("TORQUE", 708, 206, "600 36px", "#7fd6ca"); text("Ncm", 1076, 206, "500 36px", "#8ea3ad", "right"); text("35", 892, 460, "600 268px", "#f4fbfb", "center");
  for (const [x, w, f] of [[76, 530, 0.4], [708, 368, 0.44]] as const) { panel(x, 528, w, 16, "#1d2c35", 8); panel(x, 528, w * f, 16, "#12a594", 8); }
  panel(1138, 140, 234, 464, "#0c161c"); text("SALINE", 1255, 206, "600 36px", "#6fb9ea", "center");
  panel(1207, 236, 96, 272, "#1a2a36", 22); panel(1207, 296, 96, 212, "#3a9fe0", 22);
  for (let i = 1; i < 5; i++) { c.fillStyle = "#0c161c"; c.fillRect(1207, 236 + i * 54.4 - 2, 30, 4); }
  text("80 %", 1255, 568, "600 44px", "#f4fbfb", "center");
});

export function buildMotor(): THREE.Group {
  const g = new THREE.Group();
  const shell = mat.paint("#bcc2c5"), tray = mat.silicone("#434a4f"), dark = mat.silicone("#2a2f34");
  /* housing: 100 mm high, 291 mm deep, low front lip and a display slope that faces the operator */
  const W = 230, X = -9, zFront = 145.5, zBack = -145.5, lip = 30, slopeTop = 72;
  const turn = <T extends THREE.Mesh>(m: T) => { m.geometry.rotateY(-Math.PI / 2); return m; };   // outline x becomes world z
  g.add(at(turn(moulded([[zBack, 16, 5], [zFront, 16, 3], [zFront, lip, 5.5], [slopeTop, 100, 16], [zBack, 93, 20]], W, 9, shell, 6, 5)), X, 0, 0));
  g.add(at(turn(moulded([[zBack + 6, 0, 2.5], [zFront - 6, 0, 2.5], [zFront - 2.5, 17.5, 3], [zBack + 2.5, 17.5, 3]], W - 5, 6, tray, 3, 3)), X, 0, 0));

  g.add(at(turn(moulded(box(1.6, 3, 0.7), 46, 0.6, mat.paint("#14a595"), 2, 2)), X, 24, zFront + 0.1));
  const key = lathe([[0, 1.2], [3.4, 1.2], [3.8, 1.5], [4.2, 1.5], [4.6, 1.1], [4.6, -0.5]].reverse() as RY[], tray, 24); key.rotation.x = Math.PI / 2; g.add(at(key, X + 88, 24, zFront));

  /* display: bonded glass with the lit panel just below its surface */
  const tilt = Math.atan2(100 - lip, zFront - slopeTop), face = new THREE.Group();
  face.position.set(X, (100 + lip) / 2, (zFront + slopeTop) / 2); face.rotation.x = tilt - Math.PI / 2; g.add(face);
  face.add(at(moulded(box(212, 92, 8), 4, 1, mat.black(), 6, 3), 0, 0, 0.2));
  const map = motorScreen();
  const lit = materials("motor-screen", () => new THREE.MeshStandardMaterial({ color: "#07090b", emissive: "#ffffff", emissiveMap: map, roughness: 0.22, metalness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  face.add(at(new THREE.Mesh(new THREE.PlaneGeometry(204, 87.4), lit), 0, 0, 2.6));

  /* peristaltic pump on the right flank: U-shaped race open at the top, three rollers, smoked lid */
  const px = X + W / 2, py = 47, pz = 0;
  g.add(at(turn(moulded([[-43, -39, 12], [43, -39, 12], [43, 42, 9], [-43, 42, 9]], 16, 3, dark, 5, 3)), px + 5, py, pz));
  const rotor = new THREE.Group(); rotor.position.set(px + 13, py, pz); rotor.rotation.z = -Math.PI / 2; g.add(rotor);
  rotor.add(lathe([[0, -0.5], [15, -0.5], [15, 1.4], [14.4, 2], [6, 2], [5.6, 2.4], [5.6, 12], [5, 12.6], [0, 12.6]], mat.enamelWhite(), 32));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; rotor.add(at(rod(6, 6, 2, 11.5, mat.steel(), 0.8, 20), Math.cos(a) * 14.5, 0, Math.sin(a) * 14.5)); }
  g.userData.rotor = rotor;   // spins about its local Y while irrigating
  const tx = px + 20, R = 24.5, hose = mat.clear("#dbe8ef", 0.5);
  const race = Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return V(tx, py + Math.sin(a) * R, pz + Math.cos(a) * R); });
  g.add(tube([V(tx + 2, 3, -152), V(tx + 2, 14, -150), V(tx + 1, 62, -128), V(tx, 104, -86), V(tx, 112, -48), V(tx, 92, -26), ...race, V(tx, 92, 25), V(tx - 7, 111, 23), V(tx - 30, 109, 20), V(tx - 56, 101.5, 22), V(40, 101.4, 27), V(-4, 101.6, 34), V(-34, 101.4, 25)], 2.9, hose, 88, 9));
  g.add(at(turn(moulded([[-39, -35, 10], [39, -35, 10], [39, 26, 6], [-39, 26, 6]], 15, 3.5, mat.clear("#58666f", 0.34), 5, 3)), px + 21, py, pz));

  /* handpiece motor parked on two silicone rests; cord returns to the socket on the left flank */
  const parked = new THREE.Group(); parked.position.set(-6, 115.4, -30); parked.rotation.set(0, 0.22, -Math.PI / 2); g.add(parked);
  parked.add(lathe([[8.1, -34], [9.6, -33], [10.9, -30.5], [11.5, -27], [11.5, 24], [11.2, 24.3], [11.2, 25], [11.5, 25.3], [11.5, 28.5], [11, 29.3], [8.4, 29.5], [8.1, 30], [8.1, 44], [7.6, 44.6], [6, 44.6], [6, 40]], mat.satin(), 40));
  parked.add(lathe([[3.1, -52], [3.8, -51.6], [6.2, -38], [7.4, -34.5], [8.2, -33.8]], dark, 28));
  for (const s of [-18, 16]) { const rest = moulded([[-17, -9, 3], [17, -9, 3], [13, 4, 3], [-13, 4, 3]], 9, 1.6, dark, 3, 2); rest.position.set(-6 + s * Math.cos(0.22), 107.4, -30 - s * Math.sin(0.22)); rest.rotation.y = 0.22 + Math.PI / 2; g.add(rest); }
  const sx = X - W / 2;
  const plug = lathe([[13, -1], [13, 2.4], [12.4, 3], [9.4, 3], [9.2, 3.4], [9.2, 13], [8.6, 13.8], [6.4, 14.2], [5.2, 20], [3.6, 25], [3, 25.2]], dark, 28); plug.position.set(sx, 42, 62); plug.rotation.z = Math.PI / 2; g.add(plug);
  g.add(tube([V(sx - 21, 42, 62), V(sx - 27, 43, 61), V(sx - 33, 58, 49), V(sx - 25, 88, 27), V(sx - 2, 104.5, 7), V(sx + 26, 105, -5), V(sx + 48, 110.5, -13), V(-6 - 50 * Math.cos(0.22), 115.4, -30 + 50 * Math.sin(0.22))], 3.4, mat.silicone("#9aa2a8"), 56, 12));
  const luer = rod(3.5, 2.1, 0, 13, shell, 0.4, 18); luer.position.set(-29, 101.4, 27); luer.quaternion.setFromUnitVectors(V(0, 1, 0), V(-1, 0, -0.42).normalize()); g.add(luer);
  return g;
}

/* ------------------------------------------------------------------- saline bag */
const BAG = { bottom: 176, height: 246, half: 66, weld: 5.5, deep: 25 };
/** Half width of the welded outline at height v (0..1): rounded corners, slight taper to the ports. */
const bagHalf = (y: number) => {
  const r0 = 26, r1 = 18, top = BAG.height - y, round = (d: number, r: number) => (d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) : 0);
  return BAG.half - round(y, r0) - round(top, r1);
};
/** Front surface of the filled pillow; `q` runs -1..1 between the side welds. */
function bagPoint(q: number, y: number, inset = 0) {
  const inner = bagHalf(y) - BAG.weld, d0 = Math.max(0, y - BAG.weld), d1 = Math.max(0, BAG.height - BAG.weld - y);
  const dome = (d: number, len: number) => Math.sqrt(1 - (1 - Math.min(1, d / len)) ** 2);
  const full = BAG.deep * dome(d0, 74) * dome(d1, 190), edge = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), 2.5)), 0.62);
  const pucker = 0.7 * Math.sin(y * 0.42) * Math.pow(Math.abs(q), 6) * edge * Math.min(1, d0 / 12) * Math.min(1, d1 / 12);
  const slack = 1.5 * Math.sin(q * 6.4 + y * 0.05) * edge * THREE.MathUtils.smoothstep(y, 130, 205) * Math.min(1, d1 / 25);
  return V(q * (inner - inset), y, Math.max(0.3, full * edge + pucker + slack - inset));
}
/** Closed or open sheet of the pillow between two heights. */
function bagSheet(rows: number[], cols: number[], point: (q: number, y: number) => THREE.Vector3, sides: 1 | 2, m: THREE.Material, lid = false) {
  const P: number[] = [], U: number[] = [], I: number[] = [], w = cols.length;
  for (let s = 0; s < sides; s++) {
    const o = P.length / 3;
    for (const y of rows) for (const q of cols) { const p = point(q, y); P.push(p.x, p.y, s ? -p.z : p.z); U.push(0.5 + p.x / (BAG.half * 2), y / BAG.height); }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = o + i * w + j, b = a + w; I.push(...(s ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1])); }
  }
  if (lid && sides === 2) { const f = P.length / 3, top = (rows.length - 1) * w, back = rows.length * w; for (const o of [top, back + top]) for (let j = 0; j < w; j++) { P.push(...P.slice((o + j) * 3, (o + j) * 3 + 3)); U.push(0, 0); } for (let j = 0; j < w - 1; j++) I.push(f + j, f + j + 1, f + w + j, f + w + j, f + j + 1, f + w + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
const bagPrint = () => drawn("saline", 1056, 1968, (c) => {   // 8 px per mm over 132 x 246 mm
  const ink = "#0a3d75", X = (mm: number) => (mm + 66) * 8, Y = (mm: number) => (BAG.height - mm) * 8;
  c.clearRect(0, 0, 1056, 1968); c.fillStyle = "rgba(247,250,252,0.86)"; c.beginPath(); c.roundRect(X(-56), Y(182), 82 * 8, 82 * 8, 28); c.fill(); c.fillStyle = ink; c.textAlign = "left";
  const line = (t: string, x: number, y: number, font: string) => { c.font = `${font} ${FONT}`; c.fillText(t, X(x), Y(y)); };
  line("0.9% NaCl", -52, 168, "700 114px"); line("Sodium chloride 9 mg/ml", -52, 158, "500 48px"); line("Sterile irrigation solution", -52, 150.5, "500 48px");
  c.fillRect(X(-52), Y(145.5), 66 * 8, 5);
  line("1000 ml", -52, 131, "700 96px"); line("STERILE", -52, 118.5, "700 56px"); line("Isotonic · Single use", -52, 110.5, "500 44px");
  c.textAlign = "right"; c.font = `600 46px ${FONT}`;
  for (let ml = 50; ml <= 900; ml += 50) { const y = 30 + (ml / 1000) * 186, major = ml % 100 === 0, len = major ? 10 : 6; c.fillRect(X(54 - len), Y(y) - 2.5, len * 8, 5); if (major) c.fillText(String(ml), X(42), Y(y) + 16); }
});

export function buildSaline(): THREE.Group {
  const g = new THREE.Group(), film = mat.clear("#eef5f9", 0.19), water = mat.clear("#a9d8f0", 0.27);
  const bag = new THREE.Group(); bag.position.y = BAG.bottom; g.add(bag);
  const spread = (n: number) => Array.from({ length: n + 1 }, (_, i) => Math.sin(((i / n) * 2 - 1) * Math.PI * 0.5));
  const H = BAG.height, w = BAG.weld, rows = [0, 1, 3, w, 9, 14, 20, 28, 40, 58, 82, 110, 140, 166, 186, 200, 214, 224, 232, 237, H - w, H - 3, H - 1, H];
  const weldCols = [-1, ...spread(16), 1];
  /* film: pillow plus the flat welded border */
  const shell = bagSheet(rows, weldCols.map((q, i) => (i === 0 ? -2 : i === weldCols.length - 1 ? 2 : q)), (q, y) => (Math.abs(q) > 1 ? V(Math.sign(q) * bagHalf(y), y, 0.3) : bagPoint(q, y)), 2, film);
  shell.renderOrder = 3; bag.add(shell);
  const level = 198, fluid = bagSheet([...rows.filter((y) => y >= w && y < level), level], spread(14), (q, y) => bagPoint(q, y, 0.7), 2, water, true); fluid.renderOrder = 2; bag.add(fluid);
  const ink = materials("saline-print", () => new THREE.MeshStandardMaterial({ map: bagPrint(), transparent: true, roughness: 0.5, metalness: 0, depthWrite: false }));
  const print = bagSheet([24, 40, 60, 90, 120, 150, 176, 190, 202], [-0.92, -0.8, -0.62, -0.4, -0.2, 0, 0.2, 0.4, 0.62, 0.8, 0.92], (q, y) => bagPoint(q, y).add(V(0, 0, 0.5)), 1, ink); print.renderOrder = 4; bag.add(print);

  /* hanger tab with its slot */
  const tab = new THREE.Shape(); tab.moveTo(-40, -0.4); tab.lineTo(40, -0.4); tab.lineTo(34, 12); tab.quadraticCurveTo(31, 20, 23, 20); tab.lineTo(-23, 20); tab.quadraticCurveTo(-31, 20, -34, 12); tab.closePath();
  const slot = new THREE.Path(); slot.absarc(-9, 10, 3.6, Math.PI / 2, -Math.PI / 2, false); slot.absarc(9, 10, 3.6, -Math.PI / 2, Math.PI / 2, false); tab.holes.push(slot);
  const hanger = plate(tab, 1.1, film, 0.2, 6); hanger.position.y = H; hanger.renderOrder = 3; bag.add(hanger);

  /* steel hook of the drip stand */
  bag.add(tube([V(0, H + 25, 13), V(0, H + 16, 11), V(0, H + 11.6, 0), V(0, H + 17, -11.5), V(0, H + 34, -12), V(0, H + 50, -4), V(0, H + 60, 0), V(0, H + 74, 0)], 1.9, mat.steel(), 26, 10));

  /* ports: spiked outlet and capped additive port */
  const px = -11;
  bag.add(at(lathe([[3.4, -17], [4.6, -17], [4.6, -4], [5.4, -1], [6.4, 5], [0, 5.4]], mat.enamelWhite(), 20), px, 0, 0));
  bag.add(at(lathe([[0, -20], [4.4, -20], [5.2, -19], [5.2, -11.5], [4.2, -11], [4.2, -4], [5.2, -1], [6.2, 5], [0, 5.4]], mat.paint("#2f6fb5"), 20), -px, 0, 0));

  /* drip chamber: spike and cap, drop tube, clear wall, one third fluid */
  g.add(at(lathe([[2, 128], [2.1, 141], [8.9, 141.2], [9.3, 142], [9.3, 145.4], [8.8, 146], [4.4, 146.6], [4.2, 150], [7.4, 150.4], [7.4, 152.2], [3.4, 152.8], [3, 162]], mat.enamelWhite(), 24), px, 0, 0));
  const wall = at(lathe([[2.6, 80], [3, 86], [7.2, 90.5], [8.5, 93.5], [8.8, 141.4]], mat.clear("#eef5f9", 0.24), 24), px, 0, 0); wall.renderOrder = 3; g.add(wall);
  const pool = at(lathe([[2.2, 86.4], [6.6, 91], [7.9, 94], [8, 111], [0, 111.1]], water, 24, 40), px, 0, 0); pool.renderOrder = 2; g.add(pool);

  /* line with roller clamp, open end at the origin */
  g.add(tube([V(px, 83, 0), V(px, 70, 0), V(px + 0.8, 54, 0), V(px + 4, 34, 0), V(px + 9.4, 15, 0), V(0, 5, 0), V(0, 0, 0)], 2.05, mat.clear("#d3e6f0", 0.5), 22, 10));
  const clamp = new THREE.Group(); clamp.position.set(px + 0.6, 55, 0); g.add(clamp);
  clamp.add(moulded([[-5, -15, 2.5], [5, -15, 2.5], [7, 15, 3], [-7, 15, 3]], 9.5, 1.4, mat.enamelWhite(), 4, 2));
  const wheel = rod(5.4, 5.4, -2.4, 2.4, mat.paint("#2f6fb5"), 0.5, 22); wheel.rotation.z = Math.PI / 2; clamp.add(at(wheel, 0, 4, 4.4));
  return g;
}
