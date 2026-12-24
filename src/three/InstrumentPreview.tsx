import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildInstrument } from "./instruments";
import { studioEnvironment } from "./kit";

function Model({ id }: { id: string }) {
  const { gl, scene, camera, size } = useThree(); const spin = useRef<THREE.Group>(null!); const touched = useRef(0);
  const { obj, hw, hh } = useMemo(() => { const g = buildInstrument(id), w = new THREE.Group(); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); g.position.sub(c); w.add(g); const wide = Math.hypot(s.x, s.z), long = s.y > wide * 2.2; if (long) w.rotation.z = -0.62; /* half extents of the turning silhouette */ const hw = (long ? s.y * 0.58 + wide * 0.82 : wide) / 2, hh = (long ? s.y * 0.82 + wide * 0.58 : s.y + wide * 0.3) / 2; return { obj: w, hw, hh }; }, [id]);
  useEffect(() => { const e = studioEnvironment(gl); scene.environment = e; scene.environmentIntensity = 0.9; return () => e.dispose(); }, [gl, scene]);
  useEffect(() => { const cam = camera as THREE.PerspectiveCamera, a = size.width / size.height; const d = (Math.max(hh, hw / a) / Math.tan(THREE.MathUtils.degToRad(12))) * 1.1 + hw; cam.near = d * 0.05; cam.far = d * 4; cam.position.set(d * 0.18, d * 0.3, d * 0.94); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); const c = new OrbitControls(cam, gl.domElement); c.enablePan = false; c.enableDamping = true; c.minDistance = d * 0.12; c.maxDistance = d * 1.6; const on = () => { touched.current = performance.now(); }; c.addEventListener("start", on); let id2 = 0; const loop = () => { c.update(); id2 = requestAnimationFrame(loop); }; loop(); return () => { cancelAnimationFrame(id2); c.dispose(); }; }, [camera, gl, hw, hh, size]);
  useFrame((_, dt) => { if (performance.now() - touched.current > 2500) spin.current.rotation.y += Math.min(dt, 0.05) * 0.5; });
  return <group ref={spin}><primitive object={obj} /></group>;
}
export default function InstrumentPreview({ id }: { id: string }) {
  return (<Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: 24 }} style={{ touchAction: "none" }} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; }}>
    <directionalLight position={[-40, 90, 60]} intensity={1.6} color="#fff4e6" /><directionalLight position={[50, 10, -40]} intensity={0.5} color="#cfe0ff" /><Model id={id} />
  </Canvas>);
}
