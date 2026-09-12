import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useStore } from "../state/store";
import { anatomyRegistry } from "./AnatomyModel";
import { STRUCTURE_LABELS, toothLabel, type AnatomyKey } from "../data/anatomy";
import { IMPLANT } from "./siteFrame";

/** tap = label, double tap = focus, long press = isolate structure */
export function Interaction() {
  const { gl, camera } = useThree();
  const ray = useRef(new THREE.Raycaster());
  useEffect(() => {
    const el = gl.domElement;
    let downAt = 0, downX = 0, downY = 0, moved = false, lastTap = 0, longTimer = 0, pointers = 0;
    const pick = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      const nd = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.current.setFromCamera(nd, camera);
      const st = useStore.getState();
      const candidates = anatomyRegistry.meshes.filter((m) => m.visible && (m.material as THREE.Material & { opacity: number }).opacity > 0.3);
      const hits = ray.current.intersectObjects(candidates, false);
      for (const h of hits) {
        const m = h.object as THREE.Mesh;
        const key = m.userData.key as string;
        if (!key) continue;
        // ignore flap pieces when closed
        if (key === "gingiva_lower" && m.name.startsWith("flap") && useStore.getState().step < 4) continue;
        if (key === "gingiva_lower" && m.name.startsWith("flap") && st.step > 11) continue;
        return { hit: h, key, anatomy: m.userData.anatomy as AnatomyKey | null };
      }
      return null;
    };
    const labelFor = (key: string) => {
      if (key.startsWith("tooth_")) return toothLabel(parseInt(key.slice(6)));
      if (key === "implant") return { title: STRUCTURE_LABELS.implant.title, sub: `Ø${IMPLANT.outerDiameter} × ${IMPLANT.length} mm · shoulder Ø${IMPLANT.shoulderDiameter} · collar ${IMPLANT.smoothCollar} mm` };
      return STRUCTURE_LABELS[key] ?? { title: key.replace(/_/g, " ") };
    };
    const onDown = (e: PointerEvent) => {
      pointers++;
      if (pointers > 1) { clearTimeout(longTimer); return; }
      downAt = performance.now(); downX = e.clientX; downY = e.clientY; moved = false;
      longTimer = window.setTimeout(() => {
        if (moved || pointers !== 1) return;
        const p = pick(downX, downY);
        if (p?.anatomy) {
          const st = useStore.getState();
          st.setIsolatedKey(st.isolatedKey === p.anatomy ? null : p.anatomy);
          st.select(labelFor(p.key));
          try { navigator.vibrate?.(12); } catch { /* */ }
        }
      }, 520);
    };
    const onMove = (e: PointerEvent) => { if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) { moved = true; clearTimeout(longTimer); } };
    const onUp = (e: PointerEvent) => {
      pointers = Math.max(0, pointers - 1);
      clearTimeout(longTimer);
      if (moved || performance.now() - downAt > 500 || pointers > 0) return;
      const now = performance.now();
      const p = pick(e.clientX, e.clientY);
      const st = useStore.getState();
      if (now - lastTap < 320) {
        // double tap: focus
        if (p) st.focusOn([p.hit.point.x, p.hit.point.y, p.hit.point.z]);
        lastTap = 0; return;
      }
      lastTap = now;
      if (p) st.select(labelFor(p.key)); else st.select(null);
    };
    el.addEventListener("pointerdown", onDown); el.addEventListener("pointermove", onMove); el.addEventListener("pointerup", onUp); el.addEventListener("pointercancel", onUp);
    return () => { el.removeEventListener("pointerdown", onDown); el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerup", onUp); el.removeEventListener("pointercancel", onUp); };
  }, [gl, camera]);
  return null;
}
