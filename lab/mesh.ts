// dev-only viewer for raw pipeline meshes: /lab/mesh.html?m=name:color,...&v=b,u,m,tb,tu,tm
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const q = new URLSearchParams(location.search);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.setPixelRatio(devicePixelRatio); document.body.append(r.domElement);
r.toneMapping = THREE.ACESFilmicToneMapping;
const s = new THREE.Scene(); s.background = new THREE.Color("#5b646e");
s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.5;
const key = new THREE.DirectionalLight("#fff", 2.2); key.position.set(-60, 120, 50); s.add(key);
const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.5, 900);
const fr = await fetch("/tlc-implant-explorer/lab/data/frame.json").then((x) => x.json());
const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const loc = (b: number, u: number, m: number) => V(fr.Bx).multiplyScalar(b).addScaledVector(V(fr.U), u).addScaledVector(V(fr.M0), m);
const fetchBin = async (n: string) => fetch(`/tlc-implant-explorer/lab/data/${n}`).then((x) => x.arrayBuffer());
for (const it of (q.get("m") ?? "").split(",").filter(Boolean)) {
  const [n, c] = it.split(":"); const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(await fetchBin(n + ".pos")), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(await fetchBin(n + ".idx")), 1)); g.computeVertexNormals();
  s.add(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: "#" + c, roughness: 0.45, side: THREE.DoubleSide, clearcoat: 0.3 })));
}
(window as any).__view = (b: number, u: number, m: number, tb: number, tu: number, tm: number, top = false) => { cam.up.copy(top ? V(fr.M0) : new THREE.Vector3(0, 1, 0)); cam.position.copy(loc(b, u, m)); cam.lookAt(loc(tb, tu, tm)); r.render(s, cam); };
(window as any).__view(26, 52, -34, 0, -1, 2); (window as any).__ready = true;
