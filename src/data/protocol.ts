import type { ViewId } from "./views";
import type { AnatomyKey } from "./anatomy";
import site from "./site.json";

/**
 * Representative case: healed FDI 46, Straumann TLC Ø4.5 RT, 10 mm, MEDIUM bone, transmucosal healing.
 *
 * Origin of every fact:
 *  - straumann: Straumann TLC Basic Information 705650/en (11-2024), iEXCEL Surgical Procedure 707743/en (06-2026) and iEXCEL Guided Surgery instruments 707745/en (02-2026)
 *  - clinical:  peer-reviewed literature or teaching sources, listed in data/sources.ts. Decided per patient by the surgeon.
 *  - model:     measured in this 3D model (one anonymised CBCT), not a recommendation
 */
export type FactSource = "straumann" | "clinical" | "model";
export interface Fact { k: string; v: string; src: FactSource; safety?: boolean }
export interface Phase { at: number; label: string }
export type StepGroup = "Anaesthesia" | "Access" | "Osteotomy" | "Implant" | "Closure";
export type SurgicalState =
  | "ianb" | "buccal" | "incision" | "flap" | "pilot" | "pin" | "d32" | "d37" | "profile"
  | "implant" | "healing" | "closed" | "sutured" | "final";

export interface ProtocolStep {
  id: number; slug: string; shortLabel: string; title: string; group: StepGroup;
  instrumentIds: string[]; cameraView: ViewId; surgicalState: SurgicalState;
  /** nerves shown automatically while this step is active */
  focus: AnatomyKey[];
  /** seconds */ duration: number;
  /** captions synchronised with the animation, `at` in 0..1 of the step */
  phases: Phase[];
  facts: Fact[];
}

const M = site.metrics;
const mm = (v: number) => `${v.toFixed(1)} mm`;

export const PROTOCOL: ProtocolStep[] = [
  {
    id: 1, slug: "ian-block", shortLabel: "IAN block", title: "Inferior alveolar nerve block", group: "Anaesthesia",
    instrumentIds: ["syringe", "needle"], cameraView: "block", surgicalState: "ianb", focus: ["ian", "lingualNerve"], duration: 12,
    phases: [
      { at: 0, label: "Barrel over 34 and 35, parallel to the occlusal plane" }, { at: 0.14, label: "Advance towards the medial ramus" },
      { at: 0.46, label: "Gentle bone contact" }, { at: 0.54, label: "Withdraw about 1 mm" }, { at: 0.62, label: "Aspirate" },
      { at: 0.7, label: "Deposit slowly above the foramen" }, { at: 0.92, label: "Withdraw" },
    ],
    facts: [
      { k: "Approach", v: "From the opposite premolars, 6-10 mm above the occlusal plane", src: "clinical" },
      { k: "Depth", v: "Bone at about 20-25 mm, then back 1 mm", src: "clinical" },
      { k: "Safety", v: "Aspirate first. The hub stays outside the mucosa", src: "clinical", safety: true },
    ],
  },
  {
    id: 2, slug: "long-buccal", shortLabel: "Buccal", title: "Long buccal block", group: "Anaesthesia",
    instrumentIds: ["syringe", "needle"], cameraView: "vestibule", surgicalState: "buccal", focus: ["buccalNerve"], duration: 8,
    phases: [
      { at: 0, label: "Syringe on the same side, buccal to the teeth" }, { at: 0.22, label: "Enter distobuccal to 48" },
      { at: 0.45, label: "Light contact, aspirate" }, { at: 0.56, label: "Deposit" }, { at: 0.86, label: "Withdraw" },
    ],
    facts: [
      { k: "Entry", v: "Distobuccal to the last molar, here 48", src: "clinical" },
      { k: "Depth", v: "Shallow, about 3-4 mm", src: "clinical" },
      { k: "Check", v: "Probe buccal and lingual at 46 first", src: "clinical", safety: true },
    ],
  },
  {
    id: 3, slug: "incision", shortLabel: "Incision", title: "Mid-crestal incision", group: "Access",
    instrumentIds: ["scalpel", "retractor", "suction"], cameraView: "incision", surgicalState: "incision", focus: [], duration: 8,
    phases: [
      { at: 0, label: "#15C, start in the sulcus of 47" }, { at: 0.34, label: "One stroke along the crest, down to bone" },
      { at: 0.67, label: "Continue into the sulcus of 45" }, { at: 0.88, label: "Incision complete" },
    ],
    facts: [
      { k: "Design", v: "Mid-crestal, sulcular at 45 and 47, no releasing cuts", src: "clinical" },
      { k: "Keratinised tissue", v: "Keep at least 2 mm on each flap", src: "clinical" },
      { k: "Depth", v: "Full thickness, blade on bone", src: "clinical" },
    ],
  },
  {
    id: 4, slug: "flap", shortLabel: "Flap", title: "Full-thickness flap", group: "Access",
    instrumentIds: ["elevator", "retractor", "suction"], cameraView: "field", surgicalState: "flap", focus: [], duration: 9,
    phases: [
      { at: 0, label: "Elevator under the periosteum" }, { at: 0.15, label: "Raise the buccal flap" },
      { at: 0.56, label: "Raise the lingual side only as far as needed" }, { at: 0.86, label: "Crest exposed, level and wide enough" },
    ],
    facts: [
      { k: "Ridge needed", v: "At least 7.5 mm: Ø4.5 plus 1.5 mm each side", src: "straumann" },
      { k: "In this model", v: `Thinnest bone: buccal ${mm(M.buccalPlate)}, lingual ${mm(M.lingualPlate)}`, src: "model" },
      { k: "Safety", v: "Lingual periosteum intact. Check for lingual concavity", src: "clinical", safety: true },
    ],
  },
  {
    id: 5, slug: "pilot", shortLabel: "Ø2.2", title: "Ø2.2 Pilot Drill", group: "Osteotomy",
    instrumentIds: ["pilot-2-2", "handpiece", "motor", "saline"], cameraView: "field", surgicalState: "pilot", focus: ["ian"], duration: 11,
    phases: [
      { at: 0, label: "Ø2.2, blue collar" }, { at: 0.2, label: "Set position and axis" }, { at: 0.3, label: "Intermittent drilling under saline" },
      { at: 0.76, label: "Stop at the lower edge of the bold band, 10 mm" }, { at: 0.86, label: "Withdraw while rotating" },
    ],
    facts: [
      { k: "Speed", v: "800 rpm, intermittent, cooled sterile saline", src: "straumann" },
      { k: "Depth", v: "10 mm mark. The tip cuts up to 0.5 mm deeper", src: "straumann" },
      { k: "Safety", v: "Implant apex at least 2 mm from the canal", src: "straumann", safety: true },
    ],
  },
  {
    id: 6, slug: "pin", shortLabel: "Pin", title: "Alignment pin", group: "Osteotomy",
    instrumentIds: ["alignment-pin"], cameraView: "buccal", surgicalState: "pin", focus: ["ian"], duration: 7,
    phases: [
      { at: 0, label: "Ø2.2 pin into the pilot osteotomy" }, { at: 0.5, label: "Read the depth at the crest: 10 mm" }, { at: 0.72, label: "Check the axis between 45 and 47" },
    ],
    facts: [
      { k: "Check", v: "Axis, position and depth before widening", src: "straumann" },
      { k: "To the teeth", v: `${mm(M.to45)} to 45, ${mm(M.to47)} to 47. Straumann min. 1.5 mm`, src: "model" },
      { k: "Radiograph", v: "The 1 mm tip and groove show image distortion", src: "straumann" },
    ],
  },
  {
    id: 7, slug: "d32", shortLabel: "Ø3.2", title: "Ø3.2 VeloDrill", group: "Osteotomy",
    instrumentIds: ["velodrill-3-2", "handpiece", "motor", "saline"], cameraView: "field", surgicalState: "d32", focus: ["ian"], duration: 10,
    phases: [
      { at: 0, label: "Ø3.2, white collar" }, { at: 0.2, label: "Follow the pilot axis" }, { at: 0.3, label: "Intermittent drilling under saline" },
      { at: 0.76, label: "10 mm reached" }, { at: 0.86, label: "Withdraw while rotating" },
    ],
    facts: [
      { k: "Speed", v: "800 rpm, intermittent, cooled sterile saline", src: "straumann" },
      { k: "Drill", v: "Stepped: Ø3.0 leading, Ø3.2 cutting", src: "straumann" },
      { k: "Heat", v: "Keep bone below 47 °C", src: "clinical", safety: true },
    ],
  },
  {
    id: 8, slug: "d37", shortLabel: "Ø3.7", title: "Ø3.7 VeloDrill", group: "Osteotomy",
    instrumentIds: ["velodrill-3-7", "handpiece", "motor", "saline"], cameraView: "field", surgicalState: "d37", focus: ["ian"], duration: 10,
    phases: [
      { at: 0, label: "Ø3.7, grey collar" }, { at: 0.2, label: "Same axis, same depth" }, { at: 0.3, label: "Intermittent drilling under saline" },
      { at: 0.76, label: "10 mm reached" }, { at: 0.86, label: "Withdraw while rotating" },
    ],
    facts: [
      { k: "Speed", v: "800 rpm, intermittent, cooled sterile saline", src: "straumann" },
      { k: "Medium bone", v: "Last full-depth drill for Ø4.5", src: "straumann" },
      { k: "Hard bone", v: "Would add Ø4.2 before the profile drill", src: "straumann" },
    ],
  },
  {
    id: 9, slug: "profile", shortLabel: "Profile", title: "Ø4.5 Profile Drill", group: "Osteotomy",
    instrumentIds: ["profile-drill", "handpiece", "motor", "saline"], cameraView: "field", surgicalState: "profile", focus: ["ian"], duration: 9,
    phases: [
      { at: 0, label: "Ø4.5 Profile Drill, green rings" }, { at: 0.2, label: "Slow to max. 300 rpm" }, { at: 0.3, label: "Widen the cortical entrance" },
      { at: 0.72, label: "Head top level with the crest" }, { at: 0.86, label: "Withdraw while rotating" },
    ],
    facts: [
      { k: "Speed", v: "Max. 300 rpm", src: "straumann", safety: true },
      { k: "Depth", v: "Top of the head level with the crest", src: "straumann" },
      { k: "When", v: "Medium, hard, or any hard cortical layer", src: "straumann" },
    ],
  },
  {
    id: 10, slug: "implant", shortLabel: "Implant", title: "TLC implant placement", group: "Implant",
    instrumentIds: ["implant", "implant-driver", "handpiece", "motor", "ratchet"], cameraView: "field", surgicalState: "implant", focus: ["ian"], duration: 13,
    phases: [
      { at: 0, label: "TLC Ø4.5 RT, 10 mm on the TorcFit driver" }, { at: 0.18, label: "Clockwise, up to 15 rpm" },
      { at: 0.66, label: "Ratchet to the final position" }, { at: 0.86, label: "SLActive margin at bone level" },
    ],
    facts: [
      { k: "Speed", v: "Max. 15 rpm. Tight: remove it, widen the bed", src: "straumann" },
      { k: "Position", v: "SLActive margin at bone level, 1.8 mm smooth neck above", src: "straumann" },
      { k: "Torque", v: "At least 35 Ncm only for immediate function. Avoid excess", src: "straumann", safety: true },
    ],
  },
  {
    id: 11, slug: "healing", shortLabel: "Healing cap", title: "RT healing cap", group: "Implant",
    instrumentIds: ["healing-cap", "scs-screwdriver"], cameraView: "cap", surgicalState: "healing", focus: [], duration: 8,
    phases: [
      { at: 0, label: "Connection clean and free of blood" }, { at: 0.18, label: "Cap carried on the SCS screwdriver" },
      { at: 0.46, label: "Hand-tighten" }, { at: 0.82, label: "Verify full seating" },
    ],
    facts: [
      { k: "Cap", v: "RT Ø5.5 mm, height 2 mm. Also 3 and 4.5 mm", src: "straumann" },
      { k: "Tightening", v: "By hand with the SCS screwdriver", src: "straumann" },
      { k: "Check", v: "Seating confirmed before closing the flap", src: "straumann", safety: true },
    ],
  },
  {
    id: 12, slug: "closure", shortLabel: "Closure", title: "Rinse and reposition the flap", group: "Closure",
    instrumentIds: ["saline", "suction", "forceps"], cameraView: "field", surgicalState: "closed", focus: [], duration: 8,
    phases: [
      { at: 0, label: "Rinse with sterile saline" }, { at: 0.34, label: "Lay the flaps back" }, { at: 0.72, label: "Tissue adapted around the cap" },
    ],
    facts: [
      { k: "Healing", v: "Transmucosal: the cap stays exposed", src: "straumann" },
      { k: "Adaptation", v: "Margins meet passively, without tension", src: "clinical" },
      { k: "Clean", v: "No tissue or debris between cap and shoulder", src: "straumann" },
    ],
  },
  {
    id: 13, slug: "suture", shortLabel: "Sutures", title: "Interrupted sutures", group: "Closure",
    instrumentIds: ["needle-holder", "suture-needle", "forceps", "suture", "scissors"], cameraView: "suture", surgicalState: "sutured", focus: [], duration: 14,
    phases: [
      { at: 0, label: "Needle enters 2-3 mm from the margin" }, { at: 0.1, label: "Buccal to lingual, mesial to the cap" }, { at: 0.36, label: "Surgeon's knot beside the incision" },
      { at: 0.5, label: "Second suture, distal to the cap" }, { at: 0.8, label: "Knot and cut" }, { at: 0.92, label: "Closed around the cap" },
    ],
    facts: [
      { k: "Technique", v: "Simple interrupted, mesial and distal to the cap", src: "clinical" },
      { k: "Material", v: "4-0 or 5-0 synthetic monofilament, 3/8 reverse cutting", src: "clinical" },
      { k: "Removal", v: "Usually after 7-14 days", src: "clinical" },
    ],
  },
  {
    id: 14, slug: "final", shortLabel: "Final check", title: "Final check", group: "Closure",
    instrumentIds: [], cameraView: "ian", surgicalState: "final", focus: ["ian"], duration: 6,
    phases: [{ at: 0, label: "Implant apex to canal, measured in this model" }],
    facts: [
      { k: "Canal clearance", v: `${mm(M.apexToCanal)} in this model`, src: "model", safety: true },
      { k: "Radiograph", v: "Periapical: cap seated, rough margin at bone level", src: "clinical" },
      { k: "Loading", v: "SLActive: at least 3-4 weeks in good bone, 8 in cancellous", src: "straumann" },
    ],
  },
];

export const stepById = (id: number) => PROTOCOL[id - 1];
export const GROUPS: StepGroup[] = ["Anaesthesia", "Access", "Osteotomy", "Implant", "Closure"];
export const SOURCE_LABEL: Record<FactSource, string> = { straumann: "Straumann", clinical: "Clinical", model: "This model" };
