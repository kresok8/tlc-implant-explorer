export type ViewId = "clinician" | "occlusal" | "buccal" | "lingual" | "section" | "ian" | "block" | "vestibule" | "incision" | "field" | "cap" | "suture" | "overview";
export interface ViewDef {
  id: ViewId; label: string;
  /** camera position and look-at point in the site frame: buccal, up (implant axis), mesial, in mm */
  offset: [number, number, number]; target: [number, number, number];
  /** buccolingual section through the implant axis */ section?: boolean;
  /** X-ray bone with the canal lit */ safety?: boolean;
  /** used by protocol steps, not listed in the view menu */ hidden?: boolean;
}
export const VIEWS: ViewDef[] = [
  { id: "clinician", label: "Clinician", offset: [54, 100, -62], target: [0, 0, 3] },
  { id: "occlusal", label: "Occlusal", offset: [4, 112, -3], target: [0, 0, 1] },
  { id: "buccal", label: "Buccal", offset: [104, 30, 6], target: [0, 1, 1] },
  { id: "lingual", label: "Lingual", offset: [-92, 48, 6], target: [0, 0, 1] },
  { id: "section", label: "Section", offset: [8, 16, 108], target: [0, -5, 0], section: true },
  { id: "ian", label: "Canal safety", offset: [112, 14, 26], target: [0, -5, -1], safety: true },
  { id: "block", label: "Nerve block", offset: [-64, 142, 62], target: [-10, 12, -22], hidden: true },
  { id: "vestibule", label: "Vestibule", offset: [74, 128, 6], target: [7, 6, -18], hidden: true },
  { id: "incision", label: "Incision", offset: [50, 96, 12], target: [0, 1, 1.5], hidden: true },
  { id: "field", label: "Surgical field", offset: [70, 74, -30], target: [0, 2, 1], hidden: true },
  { id: "cap", label: "Healing cap", offset: [68, 56, 20], target: [0, 2.5, 1], hidden: true },
  { id: "suture", label: "Suturing", offset: [56, 76, 16], target: [0, 2.5, 0.5], hidden: true },
  { id: "overview", label: "Overview", offset: [90, 130, 180], target: [-24, 2, 8], hidden: true },
];
export const viewById = (id: ViewId) => VIEWS.find((v) => v.id === id)!;
export const SELECTABLE_VIEWS = VIEWS.filter((v) => !v.hidden);
