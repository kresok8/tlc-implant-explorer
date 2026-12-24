export type InstrumentGroup = "Anaesthesia" | "Access" | "Drilling" | "Implant" | "Closure";
export interface Instrument {
  id: string; name: string; group: InstrumentGroup; steps: number[];
  /** what it does, one or two sentences */ purpose: string;
  tech: { label: string; value: string }[];
  /** true when the technical values come from Straumann documentation */ manufacturer?: boolean;
}

export const INSTRUMENTS: Instrument[] = [
  { id: "syringe", name: "Aspirating syringe", group: "Anaesthesia", steps: [1, 2], purpose: "Breech-loading cartridge syringe. The harpoon grips the stopper so the operator can aspirate before depositing.",
    tech: [{ label: "Cartridge", value: "1.8 ml" }, { label: "Grip", value: "Thumb ring" }] },
  { id: "needle", name: "Long needle, 27G", group: "Anaesthesia", steps: [1, 2], purpose: "Must be a long needle for the IAN block, so that the hub never reaches the mucosa. Not bent before use.",
    tech: [{ label: "Diameter", value: "0.4 mm" }, { label: "Length", value: "about 30-35 mm" }, { label: "Alternative", value: "25G long, deflects less" }] },
  { id: "scalpel", name: "#15C scalpel", group: "Access", steps: [3], purpose: "Narrow blade for the mid-crestal cut and the sulcular extensions at 45 and 47.",
    tech: [{ label: "Blade", value: "#15C" }, { label: "Handle", value: "No. 3" }] },
  { id: "elevator", name: "Molt 9 elevator", group: "Access", steps: [4], purpose: "Lifts gingiva and periosteum off the bone in one layer. The concave face stays against bone.",
    tech: [{ label: "Broad end", value: "8.4 mm" }, { label: "Pointed end", value: "4.3 mm" }] },
  { id: "retractor", name: "Minnesota retractor", group: "Access", steps: [3, 4], purpose: "Holds the cheek and the buccal flap out of the field.",
    tech: [{ label: "Size", value: "140 × 20.5 mm" }] },
  { id: "suction", name: "Surgical suction", group: "Access", steps: [3, 4, 12], purpose: "Fine cannula that keeps the field clear of blood and saline.", tech: [{ label: "Use", value: "Near the lingual side, never on the flap edge" }] },
  { id: "motor", name: "Implant motor", group: "Drilling", steps: [5, 7, 8, 9, 10], purpose: "Drives the contra-angle and the saline pump. The speed changes with each step.", manufacturer: true,
    tech: [{ label: "VeloDrill", value: "800 rpm" }, { label: "Profile Drill", value: "300 rpm" }, { label: "Implant", value: "max. 15 rpm" }] },
  { id: "handpiece", name: "20:1 contra-angle", group: "Drilling", steps: [5, 7, 8, 9, 10], purpose: "Gears the motor down 20 times for torque at low speed. External spray cools the drill.",
    tech: [{ label: "Reduction", value: "20:1" }, { label: "Shank", value: "Latch type, Ø2.35 mm" }] },
  { id: "saline", name: "Sterile saline", group: "Drilling", steps: [5, 7, 8, 9, 12], purpose: "Constant cooling during drilling, then rinsing before closure.", manufacturer: true,
    tech: [{ label: "Drilling", value: "Constant, pre-cooled" }, { label: "Fluid", value: "0.9% NaCl, sterile" }] },
  { id: "pilot-2-2", name: "Ø2.2 Pilot Drill", group: "Drilling", steps: [5], purpose: "Defines position, axis and depth. Every later drill follows this channel.", manufacturer: true,
    tech: [{ label: "Speed", value: "800 rpm" }, { label: "Marks", value: "4, 6, 8, bold 10-12 mm" }, { label: "Length", value: "34 mm, short" }, { label: "Article", value: "066.1301" }] },
  { id: "alignment-pin", name: "Alignment pin Ø2.2", group: "Drilling", steps: [6], purpose: "Shows the axis against 45 and 47 and confirms depth. The 1 mm tip and groove calibrate a radiograph.", manufacturer: true,
    tech: [{ label: "Length", value: "27 mm" }, { label: "Material", value: "TAN" }, { label: "Article", value: "046.799" }] },
  { id: "velodrill-3-2", name: "Ø3.2 VeloDrill", group: "Drilling", steps: [7], purpose: "First enlargement for a Ø4.5 mm implant. The narrower leading step follows the pilot channel.", manufacturer: true,
    tech: [{ label: "Speed", value: "800 rpm" }, { label: "Step", value: "Ø3.0 to Ø3.2 mm" }, { label: "Collar", value: "White" }, { label: "Article", value: "066.1303" }] },
  { id: "velodrill-3-7", name: "Ø3.7 VeloDrill", group: "Drilling", steps: [8], purpose: "Last full-depth drill for a Ø4.5 mm implant in medium bone.", manufacturer: true,
    tech: [{ label: "Speed", value: "800 rpm" }, { label: "Step", value: "Ø3.6 to Ø3.7 mm" }, { label: "Collar", value: "Grey" }, { label: "Article", value: "066.1305" }] },
  { id: "profile-drill", name: "Ø4.5 Profile Drill", group: "Drilling", steps: [9], purpose: "Opens the cortical entrance to the implant diameter so the crest is not compressed.", manufacturer: true,
    tech: [{ label: "Speed", value: "300 rpm" }, { label: "Length", value: "26 mm" }, { label: "Rings", value: "Green" }, { label: "Article", value: "034.365" }] },
  { id: "implant", name: "TLC Ø4.5 RT, 10 mm", group: "Implant", steps: [10], purpose: "Tissue-level implant: matt SLActive body in bone, smooth neck through the mucosa. Roxolid.", manufacturer: true,
    tech: [{ label: "Shoulder", value: "Ø4.8 mm" }, { label: "Smooth neck", value: "1.8 mm + 45° bevel" }, { label: "Thread", value: "Double, 1.8 mm per turn" }, { label: "Chip flutes", value: "4" }, { label: "Article", value: "035.7510S" }] },
  { id: "implant-driver", name: "TorcFit driver, short", group: "Implant", steps: [10], purpose: "Clicks into the six-lobed connection. Dots at 1, 2 and 3 mm show the distance to the implant top.", manufacturer: true,
    tech: [{ label: "Length", value: "21 mm" }, { label: "Handpiece", value: "066.4101" }, { label: "Ratchet", value: "066.4201" }, { label: "Note", value: "Long drivers are for anterior sites" }] },
  { id: "ratchet", name: "Ratchet with torque control", group: "Implant", steps: [10], purpose: "Brings the implant to its final position by hand and shows the torque.", manufacturer: true,
    tech: [{ label: "Ratchet", value: "046.119" }, { label: "Torque device", value: "066.1100" }, { label: "Scale", value: "0 / 35 / 50 / 80 Ncm" }] },
  { id: "healing-cap", name: "RT healing cap", group: "Implant", steps: [11], purpose: "Seals the outer 45° shoulder and shapes the mucosa while it heals around the implant.", manufacturer: true,
    tech: [{ label: "Diameter", value: "5.5 mm" }, { label: "Height", value: "2 mm (also 3 and 4.5)" }, { label: "Tightening", value: "By hand" }, { label: "Article", value: "036.1202S" }] },
  { id: "scs-screwdriver", name: "SCS screwdriver", group: "Implant", steps: [11], purpose: "Six-lobed tip that holds the cap by friction while it is carried to the mouth.", manufacturer: true,
    tech: [{ label: "Length", value: "21 mm, short" }, { label: "Article", value: "046.401" }] },
  { id: "forceps", name: "Adson tissue forceps", group: "Closure", steps: [12, 13], purpose: "Fine 1×2 teeth steady the flap margin without crushing it.", tech: [{ label: "Length", value: "120 mm" }] },
  { id: "needle-holder", name: "Crile-Wood needle holder", group: "Closure", steps: [13], purpose: "Carries the needle through both margins and ties the knot.", tech: [{ label: "Length", value: "150 mm" }, { label: "Suture range", value: "3-0 to 6-0" }] },
  { id: "suture-needle", name: "3/8 suture needle", group: "Closure", steps: [13], purpose: "Reverse cutting: the third edge is on the outer curve, away from the wound margin.", tech: [{ label: "Arc length", value: "13 mm" }, { label: "Body", value: "about 0.5 mm" }] },
  { id: "suture", name: "Monofilament suture", group: "Closure", steps: [13], purpose: "Synthetic monofilament collects less plaque than braided thread.", tech: [{ label: "Size", value: "4-0 or 5-0" }, { label: "5-0 thread", value: "0.10-0.15 mm" }] },
  { id: "scissors", name: "Suture scissors", group: "Closure", steps: [13], purpose: "Trim the tails after the knot, leaving a few millimetres.", tech: [{ label: "Length", value: "115 mm" }] },
];
export const instrumentById = (id: string) => INSTRUMENTS.find((i) => i.id === id);
export const INSTRUMENT_GROUPS: InstrumentGroup[] = ["Anaesthesia", "Access", "Drilling", "Implant", "Closure"];
