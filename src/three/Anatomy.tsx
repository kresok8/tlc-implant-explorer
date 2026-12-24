import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { isVisible, useStore } from "../state/store";
import type { AnatomyKey } from "../data/anatomy";
import { BUCCAL, MESIAL, SITE, UP, local, path } from "./siteFrame";
import { boneMaterial, canalMaterial, gingivaMaterial, nerveMaterial, sectionMaterial, toothMaterial, U, type Ghost } from "./tissue";
import { tube } from "./kit";
import { instant, pickable, wake } from "./registry";

const keyOf = (n: string): AnatomyKey | null => {
  if (n === "mandible") return "mandible"; if (n.startsWith("gingiva") && !n.includes("upper")) return "gingiva";
  if (n === "maxilla" || n.includes("upper") || /^tooth_[12]/.test(n)) return "maxilla"; if (n.startsWith("tooth")) return "teeth"; if (n.startsWith("canal")) return "ian"; return null;
};
/** Quantised attributes -> plain floats in world millimetres, so the shaders can work in one frame. */
function bake(m: THREE.Mesh) {
  m.updateWorldMatrix(true, false); const g = m.geometry; const M = m.matrixWorld, N = new THREE.Matrix3().getNormalMatrix(M); const v = new THREE.Vector3();
  for (const [name, isN] of [["position", false], ["normal", true]] as const) { const a = g.getAttribute(name); const o = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (isN) v.applyMatrix3(N).normalize(); else v.applyMatrix4(M); v.toArray(o, i * 3); } g.setAttribute(name, new THREE.BufferAttribute(o, 3)); }
  g.computeBoundingSphere(); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.updateMatrixWorld(true);
}
const ghost = (m: THREE.Mesh) => (m.material as THREE.Material).userData.uniforms as Ghost | undefined;

export function Anatomy({ clip }: { clip: THREE.Plane }) {
  const root = useRef<THREE.Group>(null!); const { gl } = useThree();
  const setLoaded = useStore((s) => s.setLoaded), setProgress = useStore((s) => s.setProgress);
  const parts = useRef<{ mesh: THREE.Mesh; key: AnatomyKey }[]>([]); const pre = useRef<THREE.Mesh | null>(null);
  const cap = useRef<{ plane: THREE.Mesh; ging: THREE.Mesh | null } | null>(null); const upper = useRef<THREE.Group | null>(null);

  const mats = useMemo(() => {
    const bone = boneMaterial(true), bone2 = boneMaterial(false), ging = gingivaMaterial(), ging2 = gingivaMaterial(), gsec = gingivaMaterial(true), canal = canalMaterial();
    for (const m of [bone, bone2, ging, ging2]) { m.transparent = true; } for (const m of [bone, ging, canal]) m.clippingPlanes = [clip]; return { bone, bone2, ging, ging2, gsec, canal };
  }, [clip]);

  const nerves = useMemo(() => {
    const g = new THREE.Group(); const add = (name: string, key: AnatomyKey, pts: number[][], r: number | ((t: number) => number), clipIt = false) => {
      const m = nerveMaterial(); if (clipIt) m.clippingPlanes = [clip]; const t = tube(path(pts), r, m, Math.max(24, pts.length * 2), 12); t.name = name; t.userData = { key: name, anatomy: key }; t.renderOrder = 4; g.add(t);
    };
    add("ian_nerve", "ian", SITE.ian, (t) => 0.92 - 0.12 * t * 0 - 0.1 * Math.max(0, 0.12 - t) * 5, true);           // nerve about 1.84 mm thick
    add("lingual_nerve", "lingualNerve", SITE.lingual, (t) => 1.0 - 0.35 * t);
    SITE.longBuccal.forEach((p, i) => add("buccal_nerve", "buccalNerve", p, (t) => (i ? 0.42 - 0.2 * t : 0.62 - 0.14 * t)));
    SITE.mental.forEach((p) => add("mental_nerve", "mentalNerve", p, (t) => 0.5 - 0.25 * t)); return g;
  }, [clip]);

  useEffect(() => {
    gl.localClippingEnabled = true; let off = false; const base = import.meta.env.BASE_URL; const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); const made: THREE.Object3D[] = [];
    nerves.traverse((o) => { if (o instanceof THREE.Mesh) { parts.current.push({ mesh: o, key: o.userData.anatomy }); pickable.push(o); } });
    const collect = (scene: THREE.Object3D) => { const out: THREE.Mesh[] = []; scene.updateMatrixWorld(true); scene.traverse((o) => { if (o instanceof THREE.Mesh) out.push(o); }); for (const m of out) bake(m); return out; };
    loader.load(`${base}models/jaw-lower.glb`, (gltf) => {
      if (off) return;
      for (const m of collect(gltf.scene)) {
        const n = m.name, key = keyOf(n); m.userData = { key: n === "gingiva" ? "gingiva" : n, anatomy: key }; m.receiveShadow = true;
        if (n === "gingiva_section") { m.material = mats.gsec; m.visible = false; m.renderOrder = 7; m.position.copy(MESIAL).multiplyScalar(-0.04); root.current.add(m); made.push(m); if (cap.current) cap.current.ging = m; continue; }
        if (n === "mandible") { m.material = mats.bone; m.renderOrder = 9; const p = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true, clippingPlanes: [clip] })); p.renderOrder = 8; p.visible = false; pre.current = p; root.current.add(p); made.push(p); }
        else if (n === "gingiva") { m.material = mats.ging; m.renderOrder = 10; m.frustumCulled = false; }
        else if (n.startsWith("tooth")) { const t = toothMaterial(); t.transparent = true; t.clippingPlanes = [clip]; m.material = t; m.castShadow = true; m.renderOrder = 6; }
        else if (n.startsWith("canal")) { m.material = mats.canal; m.renderOrder = 5; m.receiveShadow = false; }
        root.current.add(m); made.push(m); if (key) { parts.current.push({ mesh: m, key }); pickable.push(m); }
      }
      setProgress(1); setLoaded(true); wake(3000);
      loader.load(`${base}models/jaw-upper.glb`, (g2) => {
        if (off) return; const g = new THREE.Group();
        for (const m of collect(g2.scene)) { const n = m.name; m.userData = { key: n, anatomy: "maxilla" }; m.receiveShadow = true;
          if (n === "maxilla") { m.material = mats.bone2; m.renderOrder = 9; } else if (n.includes("gingiva")) { m.material = mats.ging2; m.renderOrder = 10; } else { const t = toothMaterial(); t.transparent = true; m.material = t; m.renderOrder = 6; }
          (ghost(m) as Ghost).uAlpha.value = 0; m.visible = false; g.add(m); parts.current.push({ mesh: m, key: "maxilla" }); pickable.push(m); }
        // the scan was taken in occlusion: open the mouth about the condylar axis
        const hinge = new THREE.Vector3(0, 34, -52), piv = new THREE.Group(); piv.position.copy(hinge); g.position.copy(hinge).negate(); piv.add(g); piv.rotation.x = -0.5; root.current.add(piv); upper.current = piv; made.push(piv); wake(2000);
      }, undefined, () => { /* the upper jaw is optional */ });
    }, (e) => setProgress(Math.min(0.98, e.loaded / (e.total || 1.4e6))), (e) => console.error("model load failed", e));
    // section plane, 40 x 40 mm, through the implant axis
    const tex = new THREE.TextureLoader().load(`${base}models/section.png`, () => wake()); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const pg = new THREE.PlaneGeometry(40, 40); const x = BUCCAL, y = UP, o = local(0, -14, 0); const P = pg.getAttribute("position"), N = pg.getAttribute("normal"); const w = new THREE.Vector3(); for (let i = 0; i < 4; i++) { w.copy(o).addScaledVector(x, P.getX(i)).addScaledVector(y, P.getY(i)); P.setXYZ(i, w.x, w.y, w.z); N.setXYZ(i, MESIAL.x, MESIAL.y, MESIAL.z); }
    const plane = new THREE.Mesh(pg, sectionMaterial(tex)); plane.visible = false; plane.renderOrder = 7; plane.receiveShadow = true; plane.frustumCulled = false; root.current.add(plane); made.push(plane); cap.current = { plane, ging: null };
    const list = parts.current; const r = root.current;
    return () => { off = true; made.forEach((m) => r.remove(m)); list.length = 0; pickable.length = 0; };
  }, [gl, mats, nerves, clip, setLoaded, setProgress]);

  const val = useRef(new Map<THREE.Mesh, number>());
  useFrame((_, dt) => {
    const s = useStore.getState(), k = instant() ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 7), xray = s.isolateSafety || s.view === "ian", section = s.view === "section"; let moving = false;
    for (const { mesh, key } of parts.current) {
      let a = isVisible(s, key) ? 1 : 0; if (key === "maxilla" && !s.introDone) a = 1;
      if (s.isolatedKey && key !== s.isolatedKey) a = Math.min(a, key === "mandible" ? 1 : 0);
      if (xray && key === "gingiva") a = 0; if (xray && key === "ian") a = 1;
      const isCanal = mesh.name.startsWith("canal"); const g = ghost(mesh); const tgtGhost = (key === "mandible" && (xray || (s.isolatedKey && s.isolatedKey !== "mandible"))) ? 1 : 0;
      const cur = val.current.get(mesh) ?? (g ? g.uAlpha.value : 1), next = Math.abs(a - cur) < 0.004 ? a : cur + (a - cur) * k; if (next !== cur) moving = true; val.current.set(mesh, next);
      const mt = mesh.material as THREE.MeshPhysicalMaterial;
      if (g) { g.uAlpha.value = next; const gg = g.uGhost.value, ng = Math.abs(tgtGhost - gg) < 0.004 ? tgtGhost : gg + (tgtGhost - gg) * k; if (ng !== gg) moving = true; g.uGhost.value = ng; mt.depthWrite = ng < 0.05 && next > 0.5; if (key === "mandible" && pre.current) pre.current.visible = ng >= 0.05 && next > 0.05; }
      else if (isCanal) mt.opacity = next * (xray ? 0.42 : 0.28); else { mt.opacity = next; mt.emissiveIntensity = xray ? 0.55 : 0.25; }
      mesh.visible = next > 0.01;
    }
    if (cap.current) { cap.current.plane.visible = section && s.visible.mandible; if (cap.current.ging) cap.current.ging.visible = section && s.visible.gingiva; }
    U.uSection.value = section ? 1 : 0; clip.normal.copy(MESIAL).negate(); clip.constant = section ? 0.02 : 1e6; if (moving) wake(300);
  });
  return <group ref={root}><primitive object={nerves} /></group>;
}
