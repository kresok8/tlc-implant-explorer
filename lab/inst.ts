// dev-only turntable: /lab/inst.html?file=rotary&fn=buildVeloDrill&args=[3.2]  -> window.__shot(yawDeg, pitchDeg, zoom, yCentre?)
import * as THREE from "three";
import { studioEnvironment } from "../src/three/kit";
const q = new URLSearchParams(location.search);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
const s = new THREE.Scene(); s.background = new THREE.Color("#141a21"); s.environment = studioEnvironment(r); s.environmentIntensity = 0.9;
const k = new THREE.DirectionalLight("#fff4e6", 1.6); k.position.set(-40, 90, 60); s.add(k);
const mods = import.meta.glob("../src/three/instruments/*.ts") as Record<string, () => Promise<any>>;
const mod = await mods[`../src/three/instruments/${q.get("file")}.ts`]();
const o: THREE.Object3D = mod[q.get("fn")!](...JSON.parse(q.get("args") ?? "[]")); s.add(o);
const bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
let tris = 0, calls = 0; o.traverse((m) => { if (m instanceof THREE.Mesh) { calls++; const g = m.geometry; tris += (g.index ? g.index.count : g.getAttribute("position").count) / 3; } });
const cam = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 0.1, 3000);
(window as any).__shot = (yaw = 30, pitch = 15, zoom = 1, y: number | null = null) => { const a = innerWidth / innerHeight, half = Math.max(sz.y / 2, Math.max(sz.x, sz.z) / 2 / a) / zoom, d = (half / Math.tan((12 * Math.PI) / 180)) * 1.12 + Math.max(sz.x, sz.z) / 2 / zoom; const t = c.clone(); if (y !== null) { t.set(0, y, 0); } const Y = (yaw * Math.PI) / 180, P = (pitch * Math.PI) / 180; cam.position.set(t.x + d * Math.sin(Y) * Math.cos(P), t.y + d * Math.sin(P), t.z + d * Math.cos(Y) * Math.cos(P)); cam.lookAt(t); r.render(s, cam); return `size ${sz.toArray().map((v) => v.toFixed(1))} mm, min ${bb.min.toArray().map((v) => v.toFixed(1))}, ${Math.round(tris)} tris, ${calls} meshes`; };
(window as any).__shot(); (window as any).__ready = true;
