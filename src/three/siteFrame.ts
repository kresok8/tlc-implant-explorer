import * as THREE from "three";
import site from "../data/site.json";

/**
 * World frame (mm): X = patient left, Y = up (perpendicular to the occlusal plane), Z = anterior.
 * Origin = implant entry point on the levelled healed crest of 46.
 * Site frame: buccal, up (implant axis, leaning 8 degrees lingually towards the opposing cusps), mesial.
 */
type V3 = [number, number, number];
const v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
export const SITE = site;
export const BUCCAL = v(site.buccal), UP = v(site.axis), MESIAL = v(site.mesial);
export const OCCLUSAL = new THREE.Vector3(0, 1, 0);
export const local = (b: number, u: number, m: number, out = new THREE.Vector3()) => out.set(0, 0, 0).addScaledVector(BUCCAL, b).addScaledVector(UP, u).addScaledVector(MESIAL, m);
export const toLocal = (p: THREE.Vector3) => new THREE.Vector3(p.dot(BUCCAL), p.dot(UP), p.dot(MESIAL));
/** local +Y = implant axis, local +Z = mesial */
export const SITE_QUAT = (() => { const x = new THREE.Vector3().crossVectors(UP, MESIAL).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, UP, MESIAL)); })();
export const path = (a: number[][]) => a.map(v);
export const point = (a: number[]) => v(a as V3);

const h = site.height;
const grid = (g: number[][], b: number, m: number) => { const x = THREE.MathUtils.clamp((b - h.b0) / h.step, 0, h.n - 1.001), y = THREE.MathUtils.clamp((m - h.m0) / h.step, 0, h.n - 1.001), i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j; return (g[i][j] * (1 - s) + g[i + 1][j] * s) * (1 - t) + (g[i][j + 1] * (1 - s) + g[i + 1][j + 1] * s) * t; };
/** height of the closed gingiva / the bone crest above the entry level, in the site frame */
export const gingivaTop = (b: number, m: number) => grid(h.ging, b, m);
export const boneTop = (b: number, m: number) => grid(h.bone, b, m);
/** distance from the drill axis to the canal wall at a given depth below the crest */
const lookup = (a: number[], d: number) => { const x = THREE.MathUtils.clamp(d / 0.5, 0, a.length - 1.001), i = Math.floor(x); return a[i] + (a[i + 1] - a[i]) * (x - i); };
/** shortest distance to the canal wall, measured in the CBCT volume: drill tip on the axis, and the inserted implant */
export const canalAtDepth = (d: number) => lookup(site.canalByDepth, d);
export const canalAtImplantDepth = (d: number) => lookup(site.implantCanalByDepth, d);
/** scalpel tip (buccal, up) along the incision: sulcus of 47, crest, sulcus of 45. `m` = mesial */
export const incisionAt = (m: number): [number, number] => { const a = site.incisionPath, x = THREE.MathUtils.clamp((m - a[0][2]) / (a[1][2] - a[0][2]), 0, a.length - 1.001), i = Math.floor(x), f = x - i; return [a[i][0] + (a[i + 1][0] - a[i][0]) * f, a[i][1] + (a[i + 1][1] - a[i][1]) * f]; };
