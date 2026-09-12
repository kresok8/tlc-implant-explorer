import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { useStore } from "../state/store";
import type { AnatomyKey } from "../data/anatomy";
import { BUCCAL, MESIAL, UP, ENTRY } from "./siteFrame";
import {
  makeBoneMaterial, makeGingivaMaterial, makeFlapMaterial, toothMaterial, canalMaterial,
  holeUniforms, flapUniforms, type HoleUniforms, type FlapUniforms,
} from "./materials";
import { Nerves } from "./Nerves";

export interface AnatomyHandles {
  hole: HoleUniforms;
  flap: FlapUniforms;
  group: THREE.Group;
}

const anatomyKeyFor = (name: string): AnatomyKey | null => {
  if (name === "mandible") return "mandible";
  if (name === "maxilla" || name.startsWith("sinus") || name === "gingiva_upper") return "maxilla";
  if (/^tooth_[12]/.test(name)) return "maxilla";          // upper teeth travel with the upper jaw
  if (name === "gingiva_lower" || name.startsWith("flap")) return "gingiva";
  if (name.startsWith("tooth")) return "teeth";
  if (name.startsWith("canal")) return "ian";
  return null;
};

/** Which anatomy keys stay opaque in ISOLATE SAFETY mode */
const SAFETY_KEYS = new Set<AnatomyKey>(["ian", "implant", "mandible"]);
/** views where the camera sits inside/near the upper jaw: hide it */
const HIDE_MAXILLA_VIEWS = new Set<string>(["occlusal", "block"]);

let sharedHole: HoleUniforms | null = null;
let sharedFlap: FlapUniforms | null = null;
export const getHoleUniforms = () => (sharedHole ??= holeUniforms());
export const getFlapUniforms = () => (sharedFlap ??= flapUniforms());

export const anatomyRegistry: { meshes: THREE.Mesh[]; lower?: THREE.Group; upper?: THREE.Group } = { meshes: [] };

function extractFlap(mesh: THREE.Mesh, side: 1 | -1, halfLen: number, depth: number) {
  const src = mesh.geometry;
  mesh.updateWorldMatrix(true, false);
  const M = mesh.matrixWorld; const NM = new THREE.Matrix3().getNormalMatrix(M);
  const pos = src.getAttribute("position") as THREE.BufferAttribute;
  const nor = src.getAttribute("normal") as THREE.BufferAttribute;
  const idx = src.getIndex()!;
  const outP: number[] = [], outN: number[] = [];
  const v = new THREE.Vector3(); const n = new THREE.Vector3();
  const inside = (i: number) => {
    v.fromBufferAttribute(pos, i).applyMatrix4(M).sub(ENTRY);
    const b = v.dot(BUCCAL), u = v.dot(UP), m = v.dot(MESIAL);
    if (Math.abs(m) > halfLen + 0.35 || u < -depth - 0.35 || u > 8.3 || Math.abs(b) > 9.3) return false;
    return side > 0 ? b > -0.35 : b < 0.35;
  };
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (inside(a) && inside(b) && inside(c)) {
      for (const i of [a, b, c]) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M); outP.push(v.x, v.y, v.z);
        n.fromBufferAttribute(nor, i).applyMatrix3(NM).normalize(); outN.push(n.x, n.y, n.z);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(outP, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(outN, 3));
  return g;
}

export function AnatomyModel({ clipPlane }: { clipPlane: THREE.Plane }) {
  const group = useRef<THREE.Group>(null!);
  const lowerRef = useRef<THREE.Group | null>(null);
  const upperRef = useRef<THREE.Group | null>(null);
  const setLoaded = useStore((s) => s.setLoaded);
  const setProgress = useStore((s) => s.setProgress);
  const { gl } = useThree();
  const hole = getHoleUniforms();
  const flap = getFlapUniforms();

  const mats = useMemo(() => {
    hole.uHoleOrigin.value.copy(ENTRY);
    hole.uHoleDir.value.copy(UP).negate();
    flap.uSiteOrigin.value.copy(ENTRY);
    flap.uBuccal.value.copy(BUCCAL); flap.uUp.value.copy(UP); flap.uMesial.value.copy(MESIAL);
    const bone = makeBoneMaterial(hole);
    const boneUpper = makeBoneMaterial(holeUniforms(), 24);
    const ging = makeGingivaMaterial(flap);
    const gingUpper = makeGingivaMaterial(flapUniforms());
    const flapB = makeFlapMaterial(flap, 1);
    const flapL = makeFlapMaterial(flap, -1);
    const tooth = toothMaterial();
    const canal = canalMaterial();
    const sinus = new THREE.MeshPhysicalMaterial({ color: "#8fb7d9", transparent: true, opacity: 0.25, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide });
    for (const m of [bone, ging, flapB, flapL, tooth, canal]) m.clippingPlanes = [clipPlane];
    return { bone, boneUpper, ging, gingUpper, flapB, flapL, tooth, canal, sinus };
  }, [clipPlane, hole, flap]);

  useEffect(() => {
    gl.localClippingEnabled = true;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    let cancelled = false;
    const attach = (root: THREE.Group, upper: boolean) => {
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const n = o.name;
        o.userData.key = n;
        o.userData.anatomy = anatomyKeyFor(n);
        if (n === "mandible") o.material = mats.bone;
        else if (n === "maxilla") o.material = mats.boneUpper;
        else if (n === "gingiva_lower") o.material = mats.ging;
        else if (n === "gingiva_upper") o.material = mats.gingUpper;
        else if (n.startsWith("tooth")) o.material = mats.tooth.clone();
        else if (n.startsWith("canal")) { o.material = mats.canal.clone(); o.renderOrder = 5; }
        else if (n.startsWith("sinus")) o.material = mats.sinus;
        if (n.startsWith("tooth") || n.startsWith("canal")) (o.material as THREE.Material).clippingPlanes = [clipPlane];
        o.frustumCulled = true;
        anatomyRegistry.meshes.push(o);
      });
      if (!upper) {
        const g = root.getObjectByName("gingiva_lower") as THREE.Mesh;
        if (g) {
          const fb = new THREE.Mesh(extractFlap(g, 1, flap.uHalfLen.value, flap.uFlapDepth.value), mats.flapB);
          fb.name = "flap_buccal"; fb.userData.key = "gingiva_lower"; fb.userData.anatomy = "gingiva"; fb.frustumCulled = false;
          const fl = new THREE.Mesh(extractFlap(g, -1, flap.uHalfLen.value, flap.uFlapDepth.value), mats.flapL);
          fl.name = "flap_lingual"; fl.userData.key = "gingiva_lower"; fl.userData.anatomy = "gingiva"; fl.frustumCulled = false;
          group.current.add(fb, fl);   // world-space geometry: attach to the root, not the (transformed) gltf scene
          anatomyRegistry.meshes.push(fb, fl);
        }
      }
    };
    loader.load(
      `${import.meta.env.BASE_URL}models/jaw-lower.glb`,
      (gltf) => {
        if (cancelled) return;
        attach(gltf.scene, false);
        lowerRef.current = gltf.scene; anatomyRegistry.lower = gltf.scene;
        group.current.add(gltf.scene);
        setProgress(1); setLoaded(true);
        // upper jaw streams in afterwards
        loader.load(`${import.meta.env.BASE_URL}models/jaw-upper.glb`, (g2) => {
          if (cancelled) return;
          attach(g2.scene, true);
          g2.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.userData.fade = 0; });
          // CBCT was taken in occlusion: open the mouth ~25° about the condylar axis so the lower posterior site is accessible
          const pivot = new THREE.Group();
          const hinge = new THREE.Vector3(0, 33, -38);
          pivot.position.copy(hinge);
          g2.scene.position.copy(hinge).negate();
          pivot.rotation.x = -0.44;
          pivot.add(g2.scene);
          upperRef.current = g2.scene; anatomyRegistry.upper = g2.scene;
          group.current.add(pivot);
        });
      },
      (ev) => { if (ev.total) setProgress(Math.min(0.98, ev.loaded / ev.total)); else setProgress(Math.min(0.9, ev.loaded / 2.0e6)); },
      (err) => console.error("model load failed", err),
    );
    return () => { cancelled = true; };
  }, [gl, mats, flap, clipPlane, setLoaded, setProgress]);

  // per-frame visibility / opacity smoothing
  const tmpTargets = useRef(new Map<THREE.Mesh, number>());
  useFrame((_, dt) => {
    const st = useStore.getState();
    const k = 1 - Math.exp(-dt * 7);
    const safety = st.isolateSafety || st.view === "ian";
    for (const m of anatomyRegistry.meshes) {
      const key = m.userData.anatomy as AnatomyKey | null;
      let target = 1;
      if (key && !st.visible[key]) target = 0;
      else if (key === "maxilla" && HIDE_MAXILLA_VIEWS.has(st.view)) target = 0;
      else if (st.isolatedKey && key !== st.isolatedKey) target = 0.12;
      else if (safety) {
        if (key === "mandible") target = 0.34;
        else if (SAFETY_KEYS.has(key as AnatomyKey)) target = 1;
        else target = key === "teeth" ? 0.35 : 0.08;
      }
      if (key === "ian" && m.name.startsWith("canal")) target = Math.min(target, safety ? 0.55 : 0.32);
      if (m.name.startsWith("sinus")) target = Math.min(target, 0.25);
      if (m.userData.fade !== undefined && m.userData.fade < 1) { m.userData.fade = Math.min(1, m.userData.fade + dt * 1.2); target *= m.userData.fade; }
      const cur = tmpTargets.current.get(m) ?? (m.material as THREE.Material & { opacity: number }).opacity;
      const next = cur + (target - cur) * k;
      tmpTargets.current.set(m, next);
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.opacity = next;
      m.visible = next > 0.01;
      mat.depthWrite = next > 0.6 && !m.name.startsWith("canal") && !m.name.startsWith("sinus");
      if (m.name.startsWith("canal")) (mat as THREE.MeshPhysicalMaterial).emissiveIntensity = safety ? 0.9 + 0.3 * Math.sin(performance.now() * 0.004) : 0.25;
    }
  });

  return (
    <group ref={group}>
      <Nerves clipPlane={clipPlane} />
    </group>
  );
}
