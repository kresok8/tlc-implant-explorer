import * as THREE from "three";
import site from "../data/site.json";

/**
 * Site-local frame at the implant entry point (world origin).
 *  up      = planned implant axis (out of the bone)
 *  mesial  = along the arch toward 45
 *  buccal  = lateral (patient's right side, -X)
 */
export const UP = new THREE.Vector3(...(site.axis as [number, number, number])).normalize();
const c45 = new THREE.Vector3(...(site.teethCenters["45"] as [number, number, number]));
const c47 = new THREE.Vector3(...(site.teethCenters["47"] as [number, number, number]));
export const MESIAL = c45.clone().sub(c47);
MESIAL.sub(UP.clone().multiplyScalar(MESIAL.dot(UP))).normalize();
export const BUCCAL = new THREE.Vector3().crossVectors(UP, MESIAL);
if (BUCCAL.x > 0) BUCCAL.negate();
// re-orthogonalise mesial against buccal & up
MESIAL.crossVectors(BUCCAL, UP).normalize();
if (MESIAL.dot(c45.clone().sub(c47)) < 0) MESIAL.negate();

export const ENTRY = new THREE.Vector3(0, 0, 0);
export const SITE = site;

/** site-local (buccal, up, mesial) -> world */
export function local(b: number, u: number, m: number, out = new THREE.Vector3()) {
  return out.set(0, 0, 0).addScaledVector(BUCCAL, b).addScaledVector(UP, u).addScaledVector(MESIAL, m);
}
export const localBasis = new THREE.Matrix4().makeBasis(BUCCAL, UP, MESIAL);
export const localQuat = new THREE.Quaternion().setFromRotationMatrix(localBasis);

export const MENTAL_FORAMEN = new THREE.Vector3(...(site.mentalForamen as [number, number, number]));
export const MANDIBULAR_FORAMEN = new THREE.Vector3(...(site.mandibularForamen as [number, number, number]));
export const CANAL_CENTERLINE = (site.canalCenterline as [number, number, number][]).map((p) => new THREE.Vector3(...p));
export const PATHS = site.paths as unknown as Record<string, [number, number, number][] | [number, number, number][][]>;
export const APEX_TO_CANAL_MM = site.apexToCanalSurfaceMm as number;
export const CREST_TO_CANAL_MM = site.crestToCanalRoofMm as number;

export const IMPLANT = {
  length: 10,          // endosseous length, mm
  outerDiameter: 4.5,
  shoulderDiameter: 4.8,
  smoothCollar: 1.8,   // smooth shoulder height (Standard Plus)
  bevel: 0.55,         // 45° bevel height
  platform: 3.7,
  connectionDiameter: 2.7,
  connectionDepth: 2.8,
  apicalCore: 2.36,
  apicalThread: 3.5,
  taperLength: 2.7,
  pitch: 1.8,
  threadDepth: 0.45,
  drillDepth: 10.5,
};
