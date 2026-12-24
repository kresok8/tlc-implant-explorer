import * as THREE from "three";
import { buildAlignmentPin, buildDriverHandpiece, buildHealingCap, buildImplant, buildProfileDrill, buildRatchet, buildScrewdriver, buildVeloDrill } from "./rotary";
import { buildElevator, buildRetractor, buildScalpel, buildSuction } from "./hand";
import { buildForceps, buildNeedleHolder, buildScissors, buildSutureNeedle, buildSuturePack } from "./suturing";
import { buildHandpiece, buildMotor, buildSaline } from "./power";
import { buildNeedle, buildSyringe } from "./injection";

const MAKE: Record<string, () => THREE.Group> = {
  syringe: buildSyringe, needle: buildNeedle, scalpel: buildScalpel, elevator: buildElevator, retractor: buildRetractor, suction: buildSuction, motor: buildMotor, handpiece: buildHandpiece, saline: buildSaline,
  "pilot-2-2": () => buildVeloDrill(2.2), "velodrill-3-2": () => buildVeloDrill(3.2), "velodrill-3-7": () => buildVeloDrill(3.7), "alignment-pin": buildAlignmentPin, "profile-drill": buildProfileDrill,
  implant: buildImplant, "implant-driver": buildDriverHandpiece, ratchet: buildRatchet, "healing-cap": buildHealingCap, "scs-screwdriver": buildScrewdriver,
  forceps: buildForceps, "needle-holder": buildNeedleHolder, "suture-needle": buildSutureNeedle, suture: buildSuturePack, scissors: buildScissors,
};
export const buildInstrument = (id: string) => (MAKE[id] ?? (() => new THREE.Group()))();
