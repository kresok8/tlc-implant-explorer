export type ViewId = "clinician" | "occlusal" | "buccal" | "lingual" | "section" | "ian" | "block" | "vestibule";

export interface ViewDef {
  id: ViewId;
  label: string;
  /** camera offset from the site entry point, in the site-local frame (buccal, up, mesial), mm */
  offset: [number, number, number];
  /** look-at offset from the entry point, site-local, mm */
  target: [number, number, number];
  /** buccolingual clipping section through site 46 */
  section?: boolean;
  /** partially transparent bone + highlighted canal */
  safety?: boolean;
  /** not shown in the view selector (used by protocol steps) */
  hidden?: boolean;
}

export const VIEWS: ViewDef[] = [
  { id: "clinician", label: "Clinician", offset: [26, 70, -30], target: [0, -3, 2] },
  { id: "occlusal", label: "Occlusal", offset: [-9, 52, 4], target: [0, 0, 0] },
  { id: "buccal", label: "Buccal", offset: [56, 16, -6], target: [0, -3, 0] },
  { id: "lingual", label: "Lingual", offset: [-46, 20, -4], target: [0, -3, 0] },
  { id: "section", label: "Section", offset: [4, 12, 52], target: [0, -6, 0], section: true },
  { id: "ian", label: "IAN safety", offset: [58, -2, -20], target: [0, -8, 0], safety: true },
  // protocol-only views
  { id: "block", label: "IAN block", offset: [-30, 78, 62], target: [-6, 10, -14], hidden: true },
  { id: "vestibule", label: "Vestibule", offset: [46, 34, 14], target: [7, 1, -14], hidden: true },
];
export const SELECTABLE_VIEWS = VIEWS.filter((v) => !v.hidden);
