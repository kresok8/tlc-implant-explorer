import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useStore } from "../state/store";
import { Anatomy } from "./Anatomy";
import { CameraRig } from "./CameraRig";
import { Interaction } from "./Interaction";
import { Surgery } from "./Surgery";
import { studioEnvironment } from "./kit";
import { isAwake, wake } from "./registry";

const CAPTURE = typeof location !== "undefined" && new URLSearchParams(location.search).has("capture");

function Stage() {
  const { gl, scene } = useThree();
  useEffect(() => { const env = studioEnvironment(gl); scene.environment = env; scene.environmentIntensity = 0.85; wake(500); return () => env.dispose(); }, [gl, scene]);
  const key = useMemo(() => {
    const l = new THREE.DirectionalLight("#fff1de", 2.3); l.position.set(-46, 96, 58); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); const c = l.shadow.camera; c.left = -30; c.right = 30; c.top = 34; c.bottom = -26; c.near = 30; c.far = 200; l.shadow.bias = -0.0012; l.shadow.normalBias = 0.12; l.shadow.radius = 5; return l;
  }, []);
  return (<>
    <primitive object={key} /><primitive object={key.target} />
    <directionalLight position={[70, 40, -60]} intensity={0.55} color="#cfe0ff" />
    <directionalLight position={[-30, 10, -80]} intensity={0.4} color="#ffe2cc" />
    <hemisphereLight args={["#dfe8f2", "#4a332c", 0.3]} />
  </>);
}

/** Renders on demand: the loop sleeps when nothing moves, and lowers resolution if the phone cannot keep up. */
function Pacer() {
  const { invalidate, setDpr } = useThree();
  useEffect(() => { let id = 0; const loop = () => { if (isAwake()) invalidate(); id = requestAnimationFrame(loop); }; loop(); const un = useStore.subscribe(() => wake(1600)); const onVis = () => wake(1500); window.addEventListener("resize", onVis); document.addEventListener("visibilitychange", onVis); wake(4000); return () => { cancelAnimationFrame(id); un(); window.removeEventListener("resize", onVis); document.removeEventListener("visibilitychange", onVis); }; }, [invalidate]);
  const q = useMemo(() => ({ n: 0, t: 0, dpr: Math.min(window.devicePixelRatio || 1, 2) }), []);
  useFrame((_, dt) => { if (CAPTURE || dt > 0.2) return; q.n++; q.t += dt; if (q.n >= 45) { const ms = (q.t / q.n) * 1000; if (ms > 24 && q.dpr > 1.25) { q.dpr = Math.max(1.25, q.dpr - 0.25); setDpr(q.dpr); } q.n = 0; q.t = 0; } });
  return null;
}

export default function Scene() {
  const clip = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6), []);
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} shadows="percentage" gl={{ antialias: true, powerPreference: "high-performance", alpha: true, stencil: false, preserveDrawingBuffer: CAPTURE || import.meta.env.DEV }} camera={{ fov: 30, near: 4, far: 700, position: [90, 120, 200] }}
      onCreated={({ gl, camera, scene }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__three = { gl, camera, scene }; }}>
      <Stage /><Anatomy clip={clip} /><Surgery /><CameraRig /><Interaction /><Pacer />
    </Canvas>
  );
}
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__tlc = { useStore, wake };
