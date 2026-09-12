import { useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CANAL_CENTERLINE, PATHS, UP } from "./siteFrame";
import { nerveMaterial } from "./materials";
import { useStore } from "../state/store";
import type { AnatomyKey } from "../data/anatomy";
import { anatomyRegistry } from "./AnatomyModel";

function tube(points: THREE.Vector3[], radius: number, segs = 64) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
  return new THREE.TubeGeometry(curve, segs, radius, 10, false);
}

const toV = (p: [number, number, number]) => new THREE.Vector3(...p);

export function Nerves({ clipPlane }: { clipPlane: THREE.Plane }) {
  const items = useMemo(() => {
    const out: { name: string; anatomy: AnatomyKey; geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
    const cl = CANAL_CENTERLINE;
    // inferior alveolar nerve runs inside the segmented canal
    const nerveP = cl.map((p) => p.clone().addScaledVector(UP, -0.15));
    const nm = nerveMaterial(); nm.clippingPlanes = [clipPlane];
    out.push({ name: "ian_nerve", anatomy: "ian", geo: tube(nerveP, 0.85, 90), mat: nm });
    const ling = (PATHS.lingual_nerve as [number, number, number][]).map(toV);
    out.push({ name: "lingual_nerve", anatomy: "lingualNerve", geo: tube(ling, 0.7, 70), mat: nerveMaterial("#e6be55") });
    const bucc = (PATHS.long_buccal_nerve as [number, number, number][]).map(toV);
    out.push({ name: "buccal_nerve", anatomy: "buccalNerve", geo: tube(bucc, 0.45, 60), mat: nerveMaterial("#e6be55") });
    for (const br of PATHS.mental_nerve as [number, number, number][][]) {
      out.push({ name: "mental_nerve", anatomy: "mentalNerve", geo: tube(br.map(toV), 0.42, 32), mat: nerveMaterial("#e6be55") });
    }
    return out;
  }, [clipPlane]);

  useFrame(() => {
    const st = useStore.getState();
    const t = performance.now() * 0.003;
    for (const it of items) {
      if (it.name === "ian_nerve") (it.mat as THREE.MeshStandardMaterial).emissiveIntensity = st.isolateSafety || st.view === "ian" ? 0.55 + 0.25 * Math.sin(t) : 0.18;
    }
  });

  return (
    <group>
      {items.map((it, i) => (
        <mesh key={i} name={it.name} geometry={it.geo} material={it.mat} userData={{ key: it.name, anatomy: it.anatomy }} renderOrder={6}
          ref={(m) => { if (m && !anatomyRegistry.meshes.includes(m)) anatomyRegistry.meshes.push(m); }} />
      ))}
    </group>
  );
}
