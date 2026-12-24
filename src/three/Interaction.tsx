import { useEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useStore } from "../state/store";
import { STRUCTURE_LABELS, toothLabel, type AnatomyKey } from "../data/anatomy";
import { pickable, wake } from "./registry";

const labelFor = (key: string) => (key.startsWith("tooth_") ? toothLabel(Number(key.slice(6))) : STRUCTURE_LABELS[key] ?? null);
/** tap = identify, double tap = focus, long press = isolate */
export function Interaction() {
  const { gl, camera } = useThree();
  useEffect(() => {
    const el = gl.domElement, ray = new THREE.Raycaster(); let at = 0, x0 = 0, y0 = 0, moved = false, last = 0, timer = 0, down = 0;
    const pick = (x: number, y: number) => {
      const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera); const s = useStore.getState(), xray = s.isolateSafety || s.view === "ian";
      const list = pickable.filter((m) => { let v = m.visible; m.traverseAncestors((p) => { if (!p.visible) v = false; }); return v && !(xray && m.userData.anatomy === "mandible") && !(m.name === "gingiva" && s.step >= 4 && s.step <= 11); });
      const hit = ray.intersectObjects(list, false).find((h) => labelFor(h.object.userData.key)); return hit ? { point: hit.point, key: hit.object.userData.key as string, anatomy: hit.object.userData.anatomy as AnatomyKey | null } : null;
    };
    const dn = (e: PointerEvent) => { wake(3000); down++; if (down > 1) { clearTimeout(timer); return; } at = performance.now(); x0 = e.clientX; y0 = e.clientY; moved = false; timer = window.setTimeout(() => { if (moved || down !== 1) return; const p = pick(x0, y0); if (p?.anatomy) { const s = useStore.getState(); s.setIsolatedKey(s.isolatedKey === p.anatomy ? null : p.anatomy); s.select(labelFor(p.key)); try { navigator.vibrate?.(12); } catch { /* */ } } }, 520); };
    const mv = (e: PointerEvent) => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) { moved = true; clearTimeout(timer); } };
    const up = (e: PointerEvent) => { down = Math.max(0, down - 1); clearTimeout(timer); if (moved || down > 0 || performance.now() - at > 480 || e.type === "pointercancel") return; const p = pick(e.clientX, e.clientY), s = useStore.getState(), now = performance.now(); if (now - last < 320) { if (p) s.focusOn(p.point.toArray() as [number, number, number]); last = 0; return; } last = now; s.select(p ? labelFor(p.key) : null); };
    el.addEventListener("pointerdown", dn); el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); return () => { clearTimeout(timer); el.removeEventListener("pointerdown", dn); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
  }, [gl, camera]);
  return null;
}
