import type { ViewId } from "./views";
import type { AnatomyKey } from "./anatomy";

export type SurgicalState =
  | "intact" | "incision" | "flap" | "pilot" | "pin" | "d32" | "d37" | "profile"
  | "implant" | "healing" | "closed" | "sutured" | "final";

export interface Fact { k: string; v: string; safety?: boolean; wide?: boolean }

export interface ProtocolStep {
  id: number;
  slug: string;
  shortLabel: string;
  title: string;
  instrumentIds: string[];
  cameraView: ViewId;
  anatomyFocus: AnatomyKey[];
  surgicalState: SurgicalState;
  /** rpm and irrigation come from Straumann 705650/en (12/2024) where given */
  technical?: { rpm?: number; irrigation?: string; torque?: string; depthMm?: number; diameterMm?: number; article?: string };
  facts: Fact[];
}

/**
 * Representative TLC Ø4.5 mm RT, 10 mm, MEDIUM bone workflow.
 * Drill sequence, speeds and article numbers: Straumann® TLC Implant System – Technical Information
 * 705650/en, section 5.2.3 "Workflow for TLC Ø 4.5 mm" (12/2024).
 * Medium bone: Ø2.2 pilot → alignment pin → Ø3.2 → Ø3.7 → Ø4.5 Profile Drill → implant.
 */
export const PROTOCOL: ProtocolStep[] = [
  {
    id: 1, slug: "ian-block", shortLabel: "IAN", title: "Inferior alveolar nerve block",
    instrumentIds: ["syringe", "needle"], cameraView: "block", anatomyFocus: ["ian", "lingualNerve"], surgicalState: "intact",
    facts: [
      { k: "Target", v: "Right IAN at mandibular foramen" },
      { k: "Approach", v: "Barrel over contralateral premolars" },
      { k: "Landmarks", v: "Coronoid notch · pterygomandibular raphe · medial ramus", wide: true },
      { k: "Safety", v: "Bone contact, withdraw slightly, aspirate, then inject", safety: true, wide: true },
    ],
  },
  {
    id: 2, slug: "long-buccal", shortLabel: "Buccal", title: "Long buccal nerve anaesthesia",
    instrumentIds: ["syringe", "needle"], cameraView: "vestibule", anatomyFocus: ["buccalNerve"], surgicalState: "intact",
    facts: [
      { k: "Target", v: "Long buccal nerve, buccal vestibule" },
      { k: "Site", v: "Distal & buccal to last molar" },
      { k: "Purpose", v: "Buccal soft tissue of molar region", wide: true },
      { k: "Note", v: "Educational visualisation, not a dosing guide", safety: true, wide: true },
    ],
  },
  {
    id: 3, slug: "incision", shortLabel: "Incision", title: "Crestal incision",
    instrumentIds: ["scalpel", "retractor", "suction"], cameraView: "occlusal", anatomyFocus: ["gingiva"], surgicalState: "incision",
    facts: [
      { k: "Blade", v: "#15C on #3 handle" },
      { k: "Design", v: "Mid-crestal, 46 healed site" },
      { k: "Extension", v: "Sulcular around 45 and 47, full thickness to bone", wide: true },
    ],
  },
  {
    id: 4, slug: "flap", shortLabel: "Flap", title: "Full-thickness flap elevation",
    instrumentIds: ["elevator", "retractor", "suction"], cameraView: "clinician", anatomyFocus: ["mandible"], surgicalState: "flap",
    facts: [
      { k: "Layer", v: "Mucoperiosteal, subperiosteal" },
      { k: "Exposure", v: "Crestal bone, buccal & lingual plates" },
      { k: "Check", v: "Ridge width for Ø4.5 mm (≥ 1 mm bone each side)", wide: true },
      { k: "Safety", v: "Identify mental foramen region anteriorly", safety: true, wide: true },
    ],
  },
  {
    id: 5, slug: "pilot", shortLabel: "Ø2.2", title: "Pilot osteotomy",
    instrumentIds: ["pilot-2-2", "handpiece", "motor", "irrigation"], cameraView: "clinician", anatomyFocus: ["mandible", "ian"], surgicalState: "pilot",
    technical: { rpm: 800, irrigation: "Continuous sterile saline", depthMm: 10, diameterMm: 2.2, article: "066.1301" },
    facts: [
      { k: "Rotation", v: "800 rpm" },
      { k: "Irrigation", v: "Continuous sterile saline" },
      { k: "Depth", v: "To 10 mm mark · tip adds up to 0.5 mm" },
      { k: "Safety", v: "Maintain planned distance to mandibular canal", safety: true },
    ],
  },
  {
    id: 6, slug: "pin", shortLabel: "Pin", title: "Alignment pin & depth check",
    instrumentIds: ["alignment-pin"], cameraView: "buccal", anatomyFocus: ["mandible", "ian", "teeth"], surgicalState: "pin",
    technical: { article: "046.799" },
    facts: [
      { k: "Instrument", v: "Alignment pin Ø2.2 / Ø2.8" },
      { k: "Check", v: "Axis, parallelism, depth" },
      { k: "Position", v: "Prosthetically centred between 45 and 47", wide: true },
      { k: "Safety", v: "Radiograph if canal proximity uncertain", safety: true, wide: true },
    ],
  },
  {
    id: 7, slug: "d32", shortLabel: "Ø3.2", title: "Ø3.2 VeloDrill",
    instrumentIds: ["velodrill-3-2", "handpiece", "motor", "irrigation"], cameraView: "clinician", anatomyFocus: ["mandible", "ian"], surgicalState: "d32",
    technical: { rpm: 800, irrigation: "Continuous sterile saline", depthMm: 10, diameterMm: 3.2, article: "066.1303" },
    facts: [
      { k: "Purpose", v: "Sequential osteotomy enlargement" },
      { k: "Rotation", v: "800 rpm" },
      { k: "Irrigation", v: "Continuous sterile saline" },
      { k: "Safety", v: "Never undersize length with Ø3.2 for Ø4.5 implants", safety: true },
    ],
  },
  {
    id: 8, slug: "d37", shortLabel: "Ø3.7", title: "Ø3.7 VeloDrill",
    instrumentIds: ["velodrill-3-7", "handpiece", "motor", "irrigation"], cameraView: "clinician", anatomyFocus: ["mandible", "ian"], surgicalState: "d37",
    technical: { rpm: 800, irrigation: "Continuous sterile saline", depthMm: 10, diameterMm: 3.7, article: "066.1305" },
    facts: [
      { k: "Purpose", v: "Final drill, medium bone" },
      { k: "Rotation", v: "800 rpm" },
      { k: "Irrigation", v: "Continuous sterile saline" },
      { k: "Bone density", v: "Hard bone adds Ø4.2 (066.1306) before profiling", wide: true },
    ],
  },
  {
    id: 9, slug: "profile", shortLabel: "Profile", title: "Ø4.5 TLC Profile Drill",
    instrumentIds: ["profile-drill", "handpiece", "motor", "irrigation"], cameraView: "occlusal", anatomyFocus: ["mandible"], surgicalState: "profile",
    technical: { rpm: 300, irrigation: "Continuous sterile saline", diameterMm: 4.5, article: "034.365" },
    facts: [
      { k: "Rotation", v: "300 rpm" },
      { k: "Irrigation", v: "Continuous sterile saline" },
      { k: "Indication", v: "Medium/hard bone or hard cortical layer · subcrestal placement", wide: true },
      { k: "Purpose", v: "Shapes crest for the tissue-level shoulder", wide: true },
    ],
  },
  {
    id: 10, slug: "implant", shortLabel: "TLC", title: "TLC implant insertion",
    instrumentIds: ["implant", "implant-driver", "handpiece", "ratchet"], cameraView: "clinician", anatomyFocus: ["implant", "mandible"], surgicalState: "implant",
    technical: { rpm: 15, torque: "≥ 35 Ncm for immediate function" },
    facts: [
      { k: "Implant", v: "TLC Ø4.5 × 10 mm RT · SLActive" },
      { k: "Rotation", v: "Clockwise · max 15 rpm" },
      { k: "Final position", v: "SLActive margin at bone level · ratchet for last turns", wide: true },
      { k: "Torque", v: "Avoid excessive insertion torque (bone resorption)", safety: true, wide: true },
    ],
  },
  {
    id: 11, slug: "healing", shortLabel: "Healing", title: "RT healing cap",
    instrumentIds: ["healing-cap", "scs-screwdriver"], cameraView: "buccal", anatomyFocus: ["implant"], surgicalState: "healing",
    technical: { torque: "Hand-tight", article: "036.1203S" },
    facts: [
      { k: "Component", v: "RT healing cap 3 mm · titanium" },
      { k: "Tightening", v: "Hand-tight, SCS screwdriver" },
      { k: "Check", v: "Clean connection · verify seating before closure", wide: true },
      { k: "Healing", v: "Transmucosal healing over the shoulder", wide: true },
    ],
  },
  {
    id: 12, slug: "irrigation", shortLabel: "Irrigation", title: "Irrigation & flap repositioning",
    instrumentIds: ["irrigation", "suction", "forceps"], cameraView: "occlusal", anatomyFocus: ["gingiva", "implant"], surgicalState: "closed",
    facts: [
      { k: "Irrigation", v: "Sterile saline, remove debris" },
      { k: "Flap", v: "Adapt around healing cap" },
      { k: "Goal", v: "Tension-free, tissue closely approximated to the cap", wide: true },
    ],
  },
  {
    id: 13, slug: "suture", shortLabel: "Suture", title: "Suturing",
    instrumentIds: ["needle-holder", "forceps", "suture-needle", "suture", "scissors"], cameraView: "occlusal", anatomyFocus: ["gingiva"], surgicalState: "sutured",
    facts: [
      { k: "Technique", v: "Simple interrupted sutures" },
      { k: "Material", v: "Monofilament, 5-0" },
      { k: "Goal", v: "Tight seal, flaps approximated around the cap", wide: true },
    ],
  },
  {
    id: 14, slug: "final", shortLabel: "Final", title: "Final safety assessment",
    instrumentIds: [], cameraView: "ian", anatomyFocus: ["implant", "ian"], surgicalState: "final",
    facts: [
      { k: "Verify", v: "Cap seating · radiograph" },
      { k: "Healing", v: "SLActive: ≥ 3–4 weeks in good bone" },
      { k: "Canal", v: "Apex-to-canal clearance in this model shown below", safety: true, wide: true },
    ],
  },
];

export const stepById = (id: number) => PROTOCOL[id - 1];
export const DRILL_STEPS = new Set([5, 7, 8, 9]);
