import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useStore } from "../state/store";
import { VIEWS } from "../data/views";
import { local, BUCCAL, UP, MESIAL } from "./siteFrame";
import { anatomyRegistry } from "./AnatomyModel";
if (import.meta.env.DEV) console.log("site frame", { buccal: BUCCAL.toArray(), up: UP.toArray(), mesial: MESIAL.toArray() });

export const cameraBus: { controls: OrbitControls | null; goTo: (pos: THREE.Vector3, target: THREE.Vector3, dur?: number) => void; introOrbit: number } = {
  controls: null,
  goTo: () => {},
  introOrbit: 0,
};

export function CameraController() {
  const { camera, gl } = useThree();
  const view = useStore((s) => s.view);
  const focusRequest = useStore((s) => s.focusRequest);
  const anim = useRef<{ p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; start: number; dur: number } | null>(null);
  const controls = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true; c.dampingFactor = 0.08;
    c.rotateSpeed = 0.55; c.zoomSpeed = 0.9; c.panSpeed = 0.5;
    c.minDistance = 12; c.maxDistance = 220;
    c.minPolarAngle = 0.02; c.maxPolarAngle = Math.PI - 0.15;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    c.addEventListener("start", () => { anim.current = null; });
    controls.current = c; cameraBus.controls = c;
    cameraBus.goTo = (pos, target, dur = 1.1) => {
      anim.current = { p0: camera.position.clone(), p1: pos.clone(), t0: c.target.clone(), t1: target.clone(), start: performance.now(), dur: dur * 1000 };
    };
    const v = VIEWS[0];
    camera.position.copy(local(...v.offset)); c.target.copy(local(...v.target)); c.update();
    return () => { c.dispose(); cameraBus.controls = null; };
  }, [camera, gl]);

  useEffect(() => {
    const v = VIEWS.find((x) => x.id === view)!;
    cameraBus.goTo(local(...v.offset), local(...v.target));
  }, [view]);

  useEffect(() => {
    if (!focusRequest) return;
    const p = useStore.getState().focusPoint; if (!p) return;
    const target = new THREE.Vector3(...p);
    const dir = camera.position.clone().sub(controls.current!.target).normalize();
    cameraBus.goTo(target.clone().addScaledVector(dir, 34), target, 0.8);
  }, [focusRequest, camera]);

  useFrame(() => {
    const c = controls.current; if (!c) return;
    const a = anim.current;
    if (a) {
      const k = Math.min(1, (performance.now() - a.start) / a.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(a.p0, a.p1, e);
      c.target.lerpVectors(a.t0, a.t1, e);
      if (k >= 1) anim.current = null;
    }
    c.update();
  });
  return null;
}

// debug handle (dev only)
if (import.meta.env.DEV) (window as unknown as { __tlc: unknown }).__tlc = { cameraBus, useStore, THREE, registry: anatomyRegistry };
