import * as THREE from "three";
import { metalMaterial, darkPlastic } from "./materials";
import { buildImplant, buildHealingCap } from "./Implant";

/**
 * Procedural instrument models. Conventions:
 *  - rotary instruments (drill, pin, profile, driver, scs): axis = +Y, TIP at y = 0, shank extends to +Y.
 *  - hand instruments: working end near the origin, handle extends to +Y.
 *  - all sizes in mm.
 */
const steel = () => metalMaterial();
const darkSteel = () => metalMaterial({ color: new THREE.Color("#8a9097"), roughness: 0.4 });
const gold = () => metalMaterial({ color: new THREE.Color("#d5b36a"), roughness: 0.35 });

const cyl = (rTop: number, rBot: number, h: number, mat: THREE.Material, seg = 32) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  return m;
};
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };

let markTex: THREE.CanvasTexture | null = null;
/** Straumann-style depth marks: every 2 mm from the tip; bold bands 10–12 and 16–18 mm. Texture v = 0 at tip, 1 at 20 mm. */
function depthMarkTexture() {
  if (markTex) return markTex;
  const H = 512; const c = document.createElement("canvas"); c.width = 8; c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#d7dde3"; ctx.fillRect(0, 0, 8, H);
  const y = (mm: number) => H - (mm / 20) * H;
  ctx.fillStyle = "#2b3138";
  for (const mm of [4, 6, 8, 14]) ctx.fillRect(0, y(mm) - 2, 8, 4);
  ctx.fillRect(0, y(12), 8, y(10) - y(12));
  ctx.fillRect(0, y(18), 8, y(16) - y(18));
  markTex = new THREE.CanvasTexture(c); markTex.colorSpace = THREE.SRGBColorSpace;
  return markTex;
}

/** Twist drill with 2 helical flutes, marked shank and colour ring. diameter/length in mm. */
export function buildDrill(diameter: number, ring?: string, workingLength = 20, pilot = false): THREE.Group {
  const g = new THREE.Group();
  const r = diameter / 2;
  const fluteLen = workingLength;
  // fluted cutting part: parametric radius with two helical grooves
  const segY = 120, segT = 40;
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= segY; i++) {
    const y = (i / segY) * fluteLen;
    for (let j = 0; j <= segT; j++) {
      const th = (j / segT) * Math.PI * 2;
      const helix = th * 2 + y * 0.9;
      const groove = Math.pow(Math.max(0, Math.sin(helix)), 3) * 0.42; // two flutes
      let rr = r * (1 - groove);
      // conical tip
      const tipLen = r * 1.1;
      if (y < tipLen) rr *= Math.max(0.06, y / tipLen);
      pos.push(rr * Math.cos(th), y, rr * Math.sin(th)); uv.push(j / segT, y / 20);
    }
  }
  for (let i = 0; i < segY; i++) for (let j = 0; j < segT; j++) { const a = i * (segT + 1) + j, b = a + segT + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const fluted = new THREE.Mesh(geo, metalMaterial({ map: depthMarkTexture(), roughness: 0.35 })); g.add(fluted);
  // shank + latch
  const shankR = Math.max(r, 1.15);
  g.add(at(cyl(shankR, r, 1.2, steel()), 0, fluteLen + 0.6, 0));
  g.add(at(cyl(shankR, shankR, 9, steel()), 0, fluteLen + 5.7, 0));
  if (ring) g.add(at(cyl(shankR + 0.05, shankR + 0.05, 1.4, new THREE.MeshStandardMaterial({ color: ring, roughness: 0.5, metalness: 0.2 })), 0, fluteLen + 3.0, 0));
  g.add(at(cyl(1.17, 1.17, 6, steel()), 0, fluteLen + 13, 0)); // latch section
  const flat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.0), darkSteel()); at(flat, 0, fluteLen + 15, 0.7); g.add(flat);
  g.userData.length = fluteLen + 16; g.userData.diameter = diameter; g.userData.pilot = pilot;
  return g;
}

/** Alignment pin Ø2.2 / Ø2.8, double-ended with depth marks and 1 mm tip/groove. Tip (Ø2.2 end) at y = 0. */
export function buildAlignmentPin(): THREE.Group {
  const g = new THREE.Group();
  const marked = metalMaterial({ map: depthMarkTexture(), roughness: 0.35 });
  const a = cyl(1.1, 1.0, 12, marked); at(a, 0, 6, 0); g.add(a);
  g.add(at(cyl(1.4, 1.1, 0.8, steel()), 0, 12.4, 0));
  g.add(at(cyl(1.4, 1.4, 3.5, steel()), 0, 14.5, 0));
  g.add(at(cyl(1.4, 1.4, 12, marked), 0, 22.2, 0));
  g.add(at(cyl(0.9, 1.4, 1, steel()), 0, 28.7, 0));
  g.userData.length = 29;
  return g;
}

/** Ø4.5 profile drill: guide tip + flared crestal cutter. Tip at y = 0. */
export function buildProfileDrill(): THREE.Group {
  const g = new THREE.Group();
  g.add(at(cyl(1.75, 1.6, 8, steel()), 0, 4, 0));               // guide (fits the Ø3.7 osteotomy)
  const prof = [new THREE.Vector2(1.75, 8), new THREE.Vector2(2.25, 9.6), new THREE.Vector2(2.4, 10.4), new THREE.Vector2(2.4, 12.4), new THREE.Vector2(1.6, 13.2), new THREE.Vector2(1.6, 16)];
  const cutter = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), metalMaterial({ roughness: 0.4 })); g.add(cutter);
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.2, 4.9), darkSteel()); b.position.y = 10.9; b.rotation.y = (k / 4) * Math.PI; b.position.x = 0; g.add(b); }
  g.add(at(cyl(1.6, 1.6, 8, steel()), 0, 20, 0));
  g.add(at(cyl(1.17, 1.17, 6, steel()), 0, 27, 0));
  const flat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.0), darkSteel()); at(flat, 0, 29, 0.7); g.add(flat);
  g.userData.length = 30;
  return g;
}

/** TorcFit implant driver for handpiece: tip engages the implant connection. Tip at y = 0. */
export function buildDriver(): THREE.Group {
  const g = new THREE.Group();
  // six-lobe tip
  for (let k = 0; k < 6; k++) { const lobe = cyl(0.45, 0.45, 2.6, steel(), 12); const a = (k / 6) * Math.PI * 2; lobe.position.set(Math.cos(a) * 0.85, 1.3, Math.sin(a) * 0.85); g.add(lobe); }
  g.add(at(cyl(0.95, 0.95, 2.6, steel()), 0, 1.3, 0));
  g.add(at(cyl(1.75, 1.2, 1.2, steel()), 0, 3.2, 0));
  g.add(at(cyl(1.75, 1.75, 14, metalMaterial({ map: depthMarkTexture(), roughness: 0.35 })), 0, 10.8, 0));
  g.add(at(cyl(1.17, 1.17, 8, steel()), 0, 21.8, 0));
  const flat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.0), darkSteel()); at(flat, 0, 24.5, 0.7); g.add(flat);
  g.userData.length = 26;
  return g;
}

/** SCS screwdriver (for handpiece): cross tip. Tip at y = 0. */
export function buildSCS(): THREE.Group {
  const g = new THREE.Group();
  for (const rot of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 0.36), steel()); b.position.y = 0.6; b.rotation.y = rot; g.add(b); }
  g.add(at(cyl(0.9, 0.9, 6, steel()), 0, 4.2, 0));
  g.add(at(cyl(1.4, 0.9, 1, steel()), 0, 7.7, 0));
  g.add(at(cyl(1.4, 1.4, 10, darkSteel()), 0, 13.2, 0));
  g.add(at(cyl(1.17, 1.17, 6, steel()), 0, 21.2, 0));
  g.userData.length = 24;
  return g;
}

/** Surgical contra-angle: head at origin, bur axis = Y (bur inserts from -Y). Body extends toward +Z (distal) and up. */
export function buildHandpiece(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: "#c9ced3", metalness: 0.85, roughness: 0.3 });
  const dark = darkPlastic();
  g.add(at(cyl(4.6, 4.6, 8.5, body, 48), 0, 4.2, 0));       // head
  g.add(at(cyl(4.9, 4.9, 1.2, dark, 48), 0, 8.8, 0));        // push button ring
  g.add(at(cyl(3.0, 3.0, 1.2, dark, 48), 0, 9.9, 0));
  g.add(at(cyl(1.6, 1.6, 2.0, body, 24), 0, -0.6, 0));       // chuck
  // neck: from head toward +Z and up ~20°
  const neck = cyl(3.2, 4.2, 26, body, 32); neck.rotation.x = -Math.PI / 2 - 0.35; neck.position.set(0, 9.2, 12.5); g.add(neck);
  const grip = cyl(6.5, 5.2, 46, dark, 32); grip.rotation.x = -Math.PI / 2 - 0.35; grip.position.set(0, 21, 46); g.add(grip);
  const back = cyl(6.5, 6.9, 30, body, 32); back.rotation.x = -Math.PI / 2 - 0.35; back.position.set(0, 34.5, 82); g.add(back);
  // irrigation line along the neck to the head
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(3.2, 2.5, 3.5), new THREE.Vector3(3.6, 7, 8), new THREE.Vector3(3.9, 14, 24), new THREE.Vector3(5.5, 26, 58)]), 24, 0.55, 8), new THREE.MeshStandardMaterial({ color: "#dfe7ee", transparent: true, opacity: 0.8, roughness: 0.2 }));
  g.add(line);
  return g;
}

export function buildMotor(): THREE.Group {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(60, 26, 44), new THREE.MeshStandardMaterial({ color: "#e2e6ea", roughness: 0.5, metalness: 0.1 })); shell.position.y = 13; g.add(shell);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(44, 14), new THREE.MeshStandardMaterial({ color: "#0b1d2a", emissive: "#1c5f8a", emissiveIntensity: 0.8, roughness: 0.3 })); screen.position.set(0, 17, 22.1); g.add(screen);
  const knob = cyl(4, 4, 3, darkPlastic()); knob.rotation.x = Math.PI / 2; knob.position.set(20, 7, 22.5); g.add(knob);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(30, 8, 0), new THREE.Vector3(44, 6, 10), new THREE.Vector3(52, 2, 30)]), 16, 1.6, 8), darkPlastic()); g.add(cable);
  return g;
}

/** Aspirating cartridge syringe with harpoon; needle attaches at -Y. Needle hub at y = 0, barrel extends to +Y. */
export function buildSyringe(): THREE.Group {
  const g = new THREE.Group();
  const s = steel();
  g.add(at(cyl(3.2, 2.4, 3, s), 0, 1.5, 0));                       // hub/nozzle
  const barrel = new THREE.Group();
  const window = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 40, 32, 1, true, 0.5, 2.1), s); window.position.y = 23; barrel.add(window);
  const window2 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 40, 32, 1, true, 0.5 + Math.PI, 2.1), s); window2.position.y = 23; barrel.add(window2);
  const cart = cyl(3.9, 3.9, 36, new THREE.MeshPhysicalMaterial({ color: "#eef3f7", transparent: true, opacity: 0.55, roughness: 0.15, clearcoat: 1 })); cart.position.y = 22; barrel.add(cart);
  const stopper = cyl(3.6, 3.6, 4, new THREE.MeshStandardMaterial({ color: "#6b6f74", roughness: 0.7 })); stopper.position.y = 36; barrel.add(stopper);
  g.add(barrel);
  g.add(at(cyl(4.8, 4.8, 3, s), 0, 44.5, 0));
  g.add(at(cyl(1.6, 1.6, 34, s), 0, 62, 0));                        // plunger rod
  const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 1.6, 12, 32), s); ring.position.y = 84; g.add(ring);
  const finger = new THREE.Mesh(new THREE.BoxGeometry(30, 2.5, 8), s); finger.position.y = 46; g.add(finger);
  g.userData.length = 92;
  return g;
}

export function buildNeedle(length = 35): THREE.Group {
  const g = new THREE.Group();
  const hub = cyl(2.2, 1.6, 8, new THREE.MeshStandardMaterial({ color: "#f2c94c", roughness: 0.4 })); hub.position.y = length + 4; g.add(hub);
  const n = cyl(0.2, 0.2, length, steel(), 8); n.position.y = length / 2; g.add(n);
  const bevel = cyl(0.0, 0.2, 0.9, steel(), 8); bevel.position.y = 0.45; g.add(bevel);
  g.userData.length = length + 8;
  return g;
}

export function buildScalpel(): THREE.Group {
  const g = new THREE.Group();
  // #15C blade: small curved cutting edge; tip at origin
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.quadraticCurveTo(2.6, 0.2, 4.2, 2.6); shape.lineTo(9.5, 4.2); shape.lineTo(9.5, 6.4); shape.lineTo(2.8, 6.4); shape.quadraticCurveTo(0.6, 4.0, 0, 0);
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.38, bevelEnabled: false }), metalMaterial({ roughness: 0.15 }));
  blade.rotation.z = Math.PI / 2; blade.position.set(3.2, 0, -0.19); g.add(blade);
  // #3 handle
  const handle = new THREE.Mesh(new THREE.BoxGeometry(5.5, 60, 2.8), darkSteel()); handle.position.y = 39; g.add(handle);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 22, 3.4), darkSteel()); grip.position.y = 60; g.add(grip);
  g.userData.length = 70;
  return g;
}

export function buildElevator(): THREE.Group {
  const g = new THREE.Group();
  const s = steel();
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 2.2, 10, 24, 1, false, 0, Math.PI), s); tip.scale.z = 0.35; tip.position.y = 5; g.add(tip);
  g.add(at(cyl(2.0, 2.4, 20, s), 0, 20, 0));
  g.add(at(cyl(4.2, 4.2, 70, darkSteel()), 0, 65, 0));
  const tip2 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 4.2, 10, 24, 1, false, 0, Math.PI), s); tip2.scale.z = 0.35; tip2.position.y = 108; g.add(tip2);
  g.userData.length = 115;
  return g;
}

export function buildRetractor(): THREE.Group {
  const g = new THREE.Group();
  const s = steel();
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 24, 32, 1, true, 0.4, 1.4), s); blade.rotation.z = Math.PI / 2; blade.position.set(0, 6, -10); g.add(blade);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(18, 40, 1.6), s); neck.position.set(0, 34, 0); neck.rotation.x = 0.25; g.add(neck);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(22, 70, 1.6), s); handle.position.set(0, 86, 8); g.add(handle);
  g.userData.length = 120;
  return g;
}

export function buildSuction(): THREE.Group {
  const g = new THREE.Group();
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 14, 0), new THREE.Vector3(2, 34, 8), new THREE.Vector3(3, 60, 24), new THREE.Vector3(3, 90, 40)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 40, 1.6, 12), steel()));
  g.add(at(cyl(1.3, 1.3, 2, darkSteel()), 0, 1, 0));
  g.userData.length = 100;
  return g;
}

export function buildIrrigation(): THREE.Group {
  const g = new THREE.Group();
  const bag = new THREE.Mesh(new THREE.BoxGeometry(40, 60, 8), new THREE.MeshPhysicalMaterial({ color: "#e8f1f8", transparent: true, opacity: 0.75, roughness: 0.3, clearcoat: 0.8 })); bag.position.y = 50; g.add(bag);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 })); label.position.set(0, 52, 4.2); g.add(label);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 20, 0), new THREE.Vector3(2, 8, 4), new THREE.Vector3(0, 0, 0)]), 16, 0.8, 8), new THREE.MeshStandardMaterial({ color: "#dfe7ee", transparent: true, opacity: 0.8 })); g.add(tube);
  return g;
}

export function buildRatchet(): THREE.Group {
  const g = new THREE.Group();
  const s = steel();
  const head = cyl(6.5, 6.5, 6, s, 32); head.rotation.x = 0; head.position.y = 3; g.add(head);
  g.add(at(cyl(2.2, 2.2, 7, darkSteel()), 0, 0, 0));
  const arm = new THREE.Mesh(new THREE.BoxGeometry(80, 5, 6), s); arm.position.set(44, 3, 0); g.add(arm);
  const knob = cyl(3.2, 3.2, 8, darkSteel()); knob.position.set(0, 9, 0); g.add(knob);
  // torque scale
  const scale = new THREE.Mesh(new THREE.BoxGeometry(30, 1.2, 7), new THREE.MeshStandardMaterial({ color: "#f1f3f5", roughness: 0.6 })); scale.position.set(50, 6.2, 0); g.add(scale);
  return g;
}

export function buildForceps(): THREE.Group {
  const g = new THREE.Group();
  const s = steel();
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 110, 6), s); arm.position.set(side * 2.6, 58, 0); arm.rotation.z = side * -0.06; g.add(arm);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 14, 1.6), s); tip.position.set(side * 0.7, 7, 0); g.add(tip);
  }
  g.userData.length = 120;
  return g;
}

export function buildNeedleHolder(): THREE.Group {
  const g = new THREE.Group();
  const s = steel();
  for (const side of [-1, 1]) {
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 22, 3.4), s); jaw.position.set(side * 1.3, 11, 0); g.add(jaw);
    const shank = new THREE.Mesh(new THREE.BoxGeometry(3, 90, 4), s); shank.position.set(side * 5, 66, 0); shank.rotation.z = side * -0.09; g.add(shank);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 1.5, 10, 28), s); ring.position.set(side * 12, 116, 0); g.add(ring);
  }
  const pivot = cyl(1.8, 1.8, 6, darkSteel()); pivot.rotation.x = Math.PI / 2; pivot.position.y = 24; g.add(pivot);
  g.userData.length = 125;
  return g;
}

export function buildScissors(): THREE.Group {
  const g = new THREE.Group();
  const s = steel();
  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.2, 34, 1.2), s); blade.position.set(side * 1.0, 17, side * 0.6); blade.rotation.z = side * 0.07; g.add(blade);
    const shank = new THREE.Mesh(new THREE.BoxGeometry(3, 60, 3), s); shank.position.set(side * 5, 66, 0); shank.rotation.z = side * -0.1; g.add(shank);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 1.5, 10, 28), s); ring.position.set(side * 12, 104, 0); g.add(ring);
  }
  g.userData.length = 112;
  return g;
}

class ArcCurve extends THREE.Curve<THREE.Vector3> {
  R: number;
  constructor(R: number) { super(); this.R = R; }
  getPoint(t: number, out = new THREE.Vector3()) { const a = -Math.PI * 0.75 * t; return out.set(this.R * Math.sin(a), this.R - this.R * Math.cos(a), 0); }
}

/** 3/8-circle curved needle (13 mm) with a length of monofilament. Needle tip at origin. */
export function buildCurvedNeedle(withSuture = true): THREE.Group {
  const g = new THREE.Group();
  const R = 5.5;
  const arc = new ArcCurve(R);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(arc, 32, 0.19, 8), steel()));
  if (withSuture) {
    const end = arc.getPoint(1);
    const s = new THREE.CatmullRomCurve3([end, end.clone().add(new THREE.Vector3(2, 4, 1)), end.clone().add(new THREE.Vector3(-3, 12, 4)), end.clone().add(new THREE.Vector3(4, 22, -2))]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(s, 40, 0.09, 6), new THREE.MeshStandardMaterial({ color: "#1d2b57", roughness: 0.5 })));
  }
  return g;
}

export function buildSuturePack(): THREE.Group {
  const g = new THREE.Group();
  const pack = new THREE.Mesh(new THREE.BoxGeometry(34, 26, 1.2), new THREE.MeshStandardMaterial({ color: "#f5f7fa", roughness: 0.6 })); g.add(pack);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(34, 6, 1.3), new THREE.MeshStandardMaterial({ color: "#1d2b57", roughness: 0.6 })); strip.position.y = 8; g.add(strip);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-10, -6, 1), new THREE.Vector3(-4, 2, 1.2), new THREE.Vector3(6, -4, 1.1), new THREE.Vector3(12, 4, 1.2)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.09, 6), new THREE.MeshStandardMaterial({ color: "#1d2b57" })));
  const n = buildCurvedNeedle(false); n.scale.setScalar(0.8); n.position.set(8, -8, 1.2); g.add(n);
  return g;
}

export function buildInstrument(model: string, opts: { diameter?: number; ring?: string } = {}): THREE.Group {
  switch (model) {
    case "drill": return buildDrill(opts.diameter ?? 2.2, opts.ring, 20, opts.diameter === 2.2);
    case "pin": return buildAlignmentPin();
    case "profile": return buildProfileDrill();
    case "driver": return buildDriver();
    case "scs": return buildSCS();
    case "handpiece": return buildHandpiece();
    case "motor": return buildMotor();
    case "syringe": return buildSyringe();
    case "needle": return buildNeedle();
    case "scalpel": return buildScalpel();
    case "elevator": return buildElevator();
    case "retractor": return buildRetractor();
    case "suction": return buildSuction();
    case "irrigation": return buildIrrigation();
    case "ratchet": return buildRatchet();
    case "forceps": return buildForceps();
    case "needleholder": return buildNeedleHolder();
    case "scissors": return buildScissors();
    case "curvedneedle": return buildCurvedNeedle(true);
    case "suture": return buildSuturePack();
    case "implant": return buildImplant();
    case "cap": return buildHealingCap();
    default: return new THREE.Group();
  }
}

export const drillSpec: Record<string, { diameter: number; ring?: string }> = {
  "pilot-2-2": { diameter: 2.2, ring: "#2f6fd6" },
  "velodrill-3-2": { diameter: 3.2, ring: "#e9ecef" },
  "velodrill-3-7": { diameter: 3.7, ring: "#6b7280" },
};
void gold;
