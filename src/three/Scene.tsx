import { Suspense, useMemo, useEffect } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { AnatomyModel } from "./AnatomyModel";
import { CameraController } from "./CameraController";
import { SurgicalStates } from "./SurgicalStates";
import { Interaction } from "./Interaction";
import { useStore } from "../state/store";
import { MESIAL } from "./siteFrame";

function Env() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.45;
    return () => { env.dispose(); pmrem.dispose(); };
  }, [gl, scene]);
  return null;
}

function Section({ plane }: { plane: THREE.Plane }) {
  const view = useStore((s) => s.view);
  useEffect(() => {
    // keep the distal half; clip everything mesial of site 46 when the section view is active
    plane.normal.copy(MESIAL).negate();
    plane.constant = view === "section" ? 0.6 : 1e6;
  }, [view, plane]);
  return null;
}

export default function Scene() {
  const clipPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6), []);
  return (
    <Canvas
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: true, stencil: false, logarithmicDepthBuffer: false, preserveDrawingBuffer: new URLSearchParams(location.search).has("capture") }}
      camera={{ fov: 42, near: 0.8, far: 900, position: [40, 80, -40] }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.98; gl.outputColorSpace = THREE.SRGBColorSpace; gl.setClearColor(0x000000, 0); }}
      style={{ background: "transparent" }}
    >
      <Env />
      <Section plane={clipPlane} />
      <hemisphereLight args={["#d7e3ee", "#3a2e28", 0.55]} />
      <directionalLight position={[-40, 120, 60]} intensity={1.35} color="#fff1e0" />
      <directionalLight position={[70, 30, -80]} intensity={0.45} color="#cfe0ff" />
      <directionalLight position={[10, -60, 20]} intensity={0.25} color="#ffd9c8" />
      <Suspense fallback={null}>
        <AnatomyModel clipPlane={clipPlane} />
        <SurgicalStates clipPlane={clipPlane} />
      </Suspense>
      <CameraController />
      <Interaction />
    </Canvas>
  );
}
