// dev-only: transparent product renders for the tray. window.__thumb(id) -> webp data URL
import * as THREE from "three";
import { buildInstrument } from "../src/three/instruments";
import { studioEnvironment } from "../src/three/kit";
const W = 320, H = 240, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(3); r.setSize(W, H); document.body.append(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
const s = new THREE.Scene(); s.environment = studioEnvironment(r); s.environmentIntensity = 1; const k = new THREE.DirectionalLight("#fff4e6", 1.6); k.position.set(-40, 90, 60); s.add(k);
const cam = new THREE.PerspectiveCamera(18, W / H, 0.5, 6000);
/** view per instrument: roll of the long axis, yaw, pitch, and an optional crop [from, to] along the axis so small working ends stay legible */
const V: Record<string, { roll?: number; yaw?: number; pitch?: number; crop?: [number, number]; zoom?: number }> = {
  syringe: { roll: -1.02, yaw: 20 }, needle: { roll: -1.0, yaw: 15 }, scalpel: { roll: -1.0, yaw: 25, crop: [0, 74] }, elevator: { roll: -1.0, yaw: 20, crop: [0, 100] }, retractor: { roll: -0.95, yaw: 35 }, suction: { roll: -1.0, yaw: 60 },
  motor: { yaw: 24, pitch: 22 }, handpiece: { yaw: -62, pitch: 12 }, saline: { yaw: 18, pitch: 4 }, "pilot-2-2": { roll: -1.0, yaw: 20 }, "alignment-pin": { roll: -1.0, yaw: 20 }, "velodrill-3-2": { roll: -1.0, yaw: 20 }, "velodrill-3-7": { roll: -1.0, yaw: 20 }, "profile-drill": { roll: -1.0, yaw: 20 },
  implant: { roll: -0.7, yaw: 30, pitch: 16 }, "implant-driver": { roll: -1.0, yaw: 20 }, ratchet: { yaw: 66, pitch: 28 }, "healing-cap": { yaw: 20, pitch: 34 }, "scs-screwdriver": { roll: -1.0, yaw: 20 },
  forceps: { roll: -1.0, yaw: 48 }, "needle-holder": { roll: -1.0, yaw: 18 }, "suture-needle": { yaw: 8, pitch: 10 }, suture: { yaw: 22, pitch: 10 }, scissors: { roll: -1.0, yaw: 18 },
};
(window as any).__thumb = (id: string) => {
  const v = V[id] ?? {}, o = buildInstrument(id), g = new THREE.Group(); g.add(o); const spin = new THREE.Group(); spin.add(g); g.rotation.y = 0; o.rotation.y = ((v.yaw ?? 20) * Math.PI) / 180; g.rotation.z = v.roll ?? 0; s.add(spin); spin.updateMatrixWorld(true);
  const pitch = ((v.pitch ?? 8) * Math.PI) / 180, dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up, dir).normalize(), u2 = new THREE.Vector3().crossVectors(dir, right); let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; const q = new THREE.Vector3(); let n = 0; const mid = new THREE.Vector3();
  o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; const p = m.geometry.getAttribute("position"); const inv = o.matrixWorld.clone().invert(); for (let i = 0; i < p.count; i += 3) { q.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.crop) { const l = q.clone().applyMatrix4(inv); if (l.y < v.crop[0] || l.y > v.crop[1]) continue; } const x = q.dot(right), y = q.dot(u2); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); mid.add(q); n++; } });
  mid.divideScalar(n); const ctr = right.clone().multiplyScalar((a + b) / 2).addScaledVector(u2, (c + d) / 2).addScaledVector(dir, mid.dot(dir)); const half = Math.max((d - c) / 2, (b - a) / 2 / (W / H)) * 1.07; const dist = half / Math.tan((9 * Math.PI) / 180); cam.position.copy(ctr).addScaledVector(dir, dist + half * 1.4); cam.lookAt(ctr); r.setClearColor(0, 0); r.render(s, cam); s.remove(spin);
  const cv = document.createElement("canvas"); cv.width = 480; cv.height = 360; const x = cv.getContext("2d")!; x.imageSmoothingQuality = "high"; x.drawImage(r.domElement, 0, 0, 480, 360); return cv.toDataURL("image/webp", 0.86);
};
(window as any).__ready = true;
