import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useStore } from "../state/store";
import { viewById } from "../data/views";
import { local } from "./siteFrame";
import { instant, wake } from "./registry";

const REF_ASPECT = 390 / 844; const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const rig: { controls: OrbitControls | null } = { controls: null };

export function CameraRig() {
  const { gl, size } = useThree(); const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const view = useStore((s) => s.view), playId = useStore((s) => s.stepPlayId), focusReq = useStore((s) => s.focusRequest), introDone = useStore((s) => s.introDone), loaded = useStore((s) => s.loaded);
  const anim = useRef<{ s0: THREE.Spherical; s1: THREE.Spherical; t0: THREE.Vector3; t1: THREE.Vector3; at: number; dur: number } | null>(null); const covered = useRef({ top: 0, panel: 0, cur: 0 });
  const aspect = size.width / size.height; const k = aspect < REF_ASPECT ? REF_ASPECT / aspect : 1;

  const go = (offset: [number, number, number], target: [number, number, number], dur: number) => {
    const c = rig.controls; if (!c) return; const t1 = local(...target), p1 = local(...offset), d = p1.clone().sub(t1).multiplyScalar(k); const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target)), s1 = new THREE.Spherical().setFromVector3(d);
    while (s1.theta - s0.theta > Math.PI) s1.theta -= 2 * Math.PI; while (s1.theta - s0.theta < -Math.PI) s1.theta += 2 * Math.PI;
    if (dur <= 0 || instant()) { camera.position.copy(t1).add(new THREE.Vector3().setFromSpherical(s1)); c.target.copy(t1); c.update(); anim.current = null; } else anim.current = { s0, s1, t0: c.target.clone(), t1, at: performance.now(), dur: dur * 1000 }; wake(dur * 1000 + 400);
  };
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement); c.enableDamping = true; c.dampingFactor = 0.09; c.rotateSpeed = 0.6; c.zoomSpeed = 1.1; c.enablePan = true; c.panSpeed = 0.6; c.minDistance = 26; c.maxDistance = 420; c.minPolarAngle = 0.02; c.maxPolarAngle = Math.PI - 0.12;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }; const onStart = () => { anim.current = null; wake(4000); }, onChange = () => wake(700); c.addEventListener("start", onStart); c.addEventListener("change", onChange); rig.controls = c;
    const v = viewById("overview"); go([v.offset[0] * 1.35, v.offset[1] * 0.75, v.offset[2] * 1.5], v.target, 0); return () => { c.dispose(); rig.controls = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, gl]);
  // intro: slow arc from the front of the jaw towards the operator's side
  useEffect(() => { if (loaded && !introDone) { const v = viewById("overview"); go(v.offset, v.target, 3.8); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [loaded, introDone]);
  useEffect(() => { if (!introDone) return; const v = viewById(view); go(v.offset, v.target, 1.25); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [view, playId, introDone, k]);
  useEffect(() => { if (!focusReq) return; const p = useStore.getState().focusPoint, c = rig.controls; if (!p || !c) return; const t1 = new THREE.Vector3(...p); const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target)), s1 = s0.clone(); s1.radius = Math.max(46, s0.radius * 0.55); anim.current = { s0, s1, t0: c.target.clone(), t1, at: performance.now(), dur: 700 }; wake(1000); }, [focusReq, camera]);

  useFrame((_, dt) => {
    const c = rig.controls; if (!c) return; const a = anim.current;
    if (a) { const x = Math.min(1, (performance.now() - a.at) / a.dur), e = ease(x); const s = new THREE.Spherical(THREE.MathUtils.lerp(a.s0.radius, a.s1.radius, e), THREE.MathUtils.lerp(a.s0.phi, a.s1.phi, e), THREE.MathUtils.lerp(a.s0.theta, a.s1.theta, e)); s.makeSafe(); c.target.lerpVectors(a.t0, a.t1, e); camera.position.copy(c.target).add(new THREE.Vector3().setFromSpherical(s)); if (x >= 1) anim.current = null; else wake(200); }
    c.update();
    // keep the subject centred in the part of the screen the panel leaves free
    const cs = getComputedStyle(document.documentElement), q = covered.current; q.panel = introDone ? parseFloat(cs.getPropertyValue("--panel-h")) || 0 : 0; q.top = introDone ? parseFloat(cs.getPropertyValue("--top-h")) || 0 : 0;
    const want = (q.panel - q.top) / 2; q.cur = instant() || Math.abs(want - q.cur) < 0.5 ? want : q.cur + (want - q.cur) * (1 - Math.exp(-Math.min(dt, 0.05) * 9)); if (q.cur !== want) wake(200);
    camera.setViewOffset(size.width, size.height, 0, q.cur, size.width, size.height);
  });
  return null;
}
