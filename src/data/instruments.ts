export type InstrumentType =
  | "anaesthesia" | "incision" | "elevation" | "retraction" | "suction" | "irrigation" | "motor" | "handpiece"
  | "drill" | "gauge" | "driver" | "ratchet" | "screwdriver" | "implant" | "healing" | "forceps" | "suture";

export interface Instrument {
  id: string;
  name: string;
  type: InstrumentType;
  steps: number[];
  /** procedural model builder key (see three/instruments.ts) */
  model: string;
  description: string;
  /** Only values verified from Straumann 705650/en are listed as technical facts */
  tech?: { label: string; value: string }[];
  /** color-code ring shown on the drill shank (as depicted in the Straumann technical information) */
  ring?: string;
}

export const INSTRUMENTS: Instrument[] = [
  { id: "syringe", name: "Aspirating dental syringe", type: "anaesthesia", steps: [1, 2], model: "syringe",
    description: "Cartridge syringe with harpoon for aspiration before injection. Barrel approaches from the contralateral premolars for a right IAN block.",
    tech: [{ label: "Type", value: "Aspirating, cartridge" }] },
  { id: "needle", name: "Long dental needle", type: "anaesthesia", steps: [1, 2], model: "needle",
    description: "Long needle for the inferior alveolar nerve block. Advanced to bone contact on the medial ramus, withdrawn slightly, aspirated, then injected. Never directed into the nerve.",
    tech: [{ label: "Use", value: "IAN block · long buccal" }] },
  { id: "scalpel", name: "#15C scalpel", type: "incision", steps: [3], model: "scalpel",
    description: "Small curved #15C blade on a #3 handle for a precise mid-crestal incision over the healed 46 site with sulcular extensions.",
    tech: [{ label: "Blade", value: "#15C" }, { label: "Handle", value: "#3" }] },
  { id: "elevator", name: "Periosteal elevator", type: "elevation", steps: [4], model: "elevator",
    description: "Double-ended elevator used subperiosteally to raise a full-thickness mucoperiosteal flap and expose the crestal bone.",
    tech: [{ label: "Plane", value: "Subperiosteal" }] },
  { id: "retractor", name: "Minnesota retractor", type: "retraction", steps: [3, 4], model: "retractor",
    description: "Cheek and flap retractor giving visibility and protecting soft tissue during incision and drilling.",
    tech: [{ label: "Type", value: "Minnesota" }] },
  { id: "suction", name: "Surgical suction", type: "suction", steps: [3, 4, 12], model: "suction",
    description: "Fine surgical suction tip keeps the field clear of blood and irrigation fluid.",
    tech: [{ label: "Tip", value: "Surgical, fine" }] },
  { id: "irrigation", name: "Sterile saline irrigation", type: "irrigation", steps: [5, 7, 8, 9, 12], model: "irrigation",
    description: "Continuous sterile saline cooling delivered through the handpiece during every drilling step; also used to rinse the site before closure.",
    tech: [{ label: "Fluid", value: "Sterile saline" }, { label: "During drilling", value: "Continuous" }] },
  { id: "motor", name: "Implant surgical motor", type: "motor", steps: [5, 7, 8, 9, 10], model: "motor",
    description: "Surgical motor with torque and speed control driving the contra-angle. Speed set per drill: 800 rpm VeloDrills, 300 rpm profile drill, ≤ 15 rpm implant insertion.",
    tech: [{ label: "VeloDrill", value: "800 rpm" }, { label: "Profile drill", value: "300 rpm" }, { label: "Implant", value: "max 15 rpm" }] },
  { id: "handpiece", name: "Surgical contra-angle", type: "handpiece", steps: [5, 7, 8, 9, 10], model: "handpiece",
    description: "Reduction contra-angle handpiece with external cooling line; accepts the VeloDrills, profile drill and the implant driver for handpiece.",
    tech: [{ label: "Cooling", value: "External saline line" }] },
  { id: "pilot-2-2", name: "Ø2.2 Pilot Drill", type: "drill", steps: [5], model: "drill", ring: "#2f6fd6",
    description: "First drill of the TLC protocol. Establishes position, axis and depth of the osteotomy. Depth marks at 2 mm intervals; the drill tip is up to 0.5 mm longer than the implant insertion depth.",
    tech: [{ label: "Diameter", value: "Ø2.2 mm" }, { label: "Speed", value: "800 rpm" }, { label: "Article", value: "066.1301 (short)" }] },
  { id: "alignment-pin", name: "Alignment pin Ø2.2 / Ø2.8", type: "gauge", steps: [6], model: "pin",
    description: "Placed in the pilot osteotomy to verify axis, parallelism and depth. Tip and groove are each 1.0 mm long for radiographic distortion measurement.",
    tech: [{ label: "Ends", value: "Ø2.2 / Ø2.8 mm" }, { label: "Article", value: "046.799" }] },
  { id: "velodrill-3-2", name: "Ø3.2 VeloDrill", type: "drill", steps: [7], model: "drill", ring: "#e9ecef",
    description: "Enlarges the pilot osteotomy according to the TLC drilling protocol. Low-heat cutting geometry; compatible with drill stops.",
    tech: [{ label: "Diameter", value: "Ø3.2 mm" }, { label: "Speed", value: "800 rpm" }, { label: "Article", value: "066.1303" }] },
  { id: "velodrill-3-7", name: "Ø3.7 VeloDrill", type: "drill", steps: [8], model: "drill", ring: "#6b7280",
    description: "Final VeloDrill for a Ø4.5 mm TLC implant in medium bone. In hard bone the Ø4.2 drill (066.1306) follows before profiling.",
    tech: [{ label: "Diameter", value: "Ø3.7 mm" }, { label: "Speed", value: "800 rpm" }, { label: "Article", value: "066.1305" }] },
  { id: "profile-drill", name: "Ø4.5 TLC Profile Drill", type: "drill", steps: [9], model: "profile",
    description: "Prepares the crestal bone for the implant shoulder in medium/hard bone, with a hard cortical layer, or for subcrestal placement.",
    tech: [{ label: "Diameter", value: "Ø4.5 mm" }, { label: "Speed", value: "300 rpm" }, { label: "Article", value: "034.365" }] },
  { id: "implant-driver", name: "TorcFit implant driver", type: "driver", steps: [10], model: "driver",
    description: "Picks the implant up from the vial (audible click) and inserts it clockwise with the handpiece at max 15 rpm. A ratchet version completes the final position.",
    tech: [{ label: "Connection", value: "TorcFit™" }, { label: "Handpiece, long", value: "066.4102" }] },
  { id: "ratchet", name: "Ratchet & torque control", type: "ratchet", steps: [10], model: "ratchet",
    description: "Two-part lever with direction knob for the final implant turns. Torque control devices carry 15/35 Ncm and 35–50/80 Ncm markings.",
    tech: [{ label: "Ratchet", value: "046.119" }, { label: "Torque device", value: "046.049 · 066.1100" }] },
  { id: "scs-screwdriver", name: "SCS screwdriver", type: "screwdriver", steps: [11], model: "scs",
    description: "Picks up the healing cap by friction fit and seats it hand-tight in the TorcFit connection.",
    tech: [{ label: "Tightening", value: "Hand-tight" }, { label: "For handpiece", value: "046.410–412" }] },
  { id: "implant", name: "Straumann TLC implant Ø4.5 RT", type: "implant", steps: [10], model: "implant",
    description: "Tissue-level implant with 1.8 mm smooth shoulder, Ø4.8 mm shoulder, apically tapered SLActive endosseous body and internal TorcFit connection. Roxolid.",
    tech: [{ label: "Size", value: "Ø4.5 × 10 mm" }, { label: "Shoulder", value: "Ø4.8 mm · 1.8 mm smooth" }, { label: "Thread pitch", value: "1.8 mm" }, { label: "Connection", value: "TorcFit Ø2.7 · 2.8 mm deep" }] },
  { id: "healing-cap", name: "RT healing cap 3 mm", type: "healing", steps: [11], model: "cap",
    description: "Titanium healing cap covering the whole implant shoulder for transmucosal healing. Seated hand-tight with the SCS screwdriver.",
    tech: [{ label: "Height", value: "3 mm" }, { label: "Article", value: "036.1203S" }, { label: "Torque", value: "Hand-tight" }] },
  { id: "forceps", name: "Adson tissue forceps", type: "forceps", steps: [12, 13], model: "forceps",
    description: "Fine toothed forceps to handle the flap margins gently while repositioning and suturing.",
    tech: [{ label: "Type", value: "Adson, toothed" }] },
  { id: "needle-holder", name: "Needle holder", type: "suture", steps: [13], model: "needleholder",
    description: "Locking needle holder for passing the curved needle through both flaps and tying the surgical knot.",
    tech: [{ label: "Type", value: "Locking" }] },
  { id: "suture-needle", name: "Curved suture needle", type: "suture", steps: [13], model: "curvedneedle",
    description: "3/8 circle reverse-cutting needle swaged to the monofilament suture.",
    tech: [{ label: "Curvature", value: "3/8 circle" }] },
  { id: "scissors", name: "Suture scissors", type: "suture", steps: [13], model: "scissors",
    description: "Cuts the suture tails after each simple interrupted knot.",
    tech: [{ label: "Type", value: "Suture scissors" }] },
  { id: "suture", name: "Monofilament suture", type: "suture", steps: [13], model: "suture",
    description: "5-0 monofilament for simple interrupted sutures approximating the flaps around the healing cap.",
    tech: [{ label: "Material", value: "Monofilament 5-0" }] },
];

export const instrumentById = (id: string) => INSTRUMENTS.find((i) => i.id === id);
export const TYPE_LABEL: Record<InstrumentType, string> = {
  anaesthesia: "Anaesthesia", incision: "Incision", elevation: "Elevation", retraction: "Retraction", suction: "Suction",
  irrigation: "Irrigation", motor: "Motor", handpiece: "Handpiece", drill: "Drill", gauge: "Gauge", driver: "Driver",
  ratchet: "Ratchet", screwdriver: "Screwdriver", implant: "Implant", healing: "Healing", forceps: "Forceps", suture: "Suture",
};
