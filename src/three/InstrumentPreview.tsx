import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Instrument } from "../data/instruments";
import { buildInstrument, drillSpec } from "./instrumentModels";

function Model({ instrument }: { instrument: Instrument }) {
  const ref = useRef<THREE.Group>(null!);
  const { scene, gl, camera } = useThree();
  const group = useMemo(() => {
    const spec = drillSpec[instrument.id];
    const g = buildInstrument(instrument.model, spec);
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3()); const center = box.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group();
    g.position.sub(center);
    const s = 34 / Math.max(size.x, size.y, size.z, 1);
    wrap.scale.setScalar(s);
    // long tools: lay them diagonally so they fit the portrait preview
    const longest = Math.max(size.x, size.y, size.z);
    if (size.y === longest) wrap.rotation.z = -0.45;
    wrap.add(g);
    return wrap;
  }, [instrument]);
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl); const env = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = env;
    camera.position.set(0, 8, 60); camera.lookAt(0, 0, 0);
    return () => { env.dispose(); pm.dispose(); };
  }, [scene, gl, camera]);
  useFrame((_, dt) => { ref.current.rotation.y += dt * 0.7; });
  return <group ref={ref}><primitive object={group} /></group>;
}

export default function InstrumentPreview({ instrument }: { instrument: Instrument }) {
  return (
    <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: 32, near: 1, far: 300 }} style={{ background: "transparent" }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.outputColorSpace = THREE.SRGBColorSpace; }}>
      <hemisphereLight args={["#e8eef4", "#1a1f26", 0.6]} />
      <directionalLight position={[20, 40, 30]} intensity={1.4} />
      <directionalLight position={[-30, 10, -20]} intensity={0.5} color="#bcd4ff" />
      <Model instrument={instrument} />
    </Canvas>
  );
}
