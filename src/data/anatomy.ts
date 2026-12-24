export type AnatomyKey = "gingiva" | "teeth" | "mandible" | "maxilla" | "ian" | "lingualNerve" | "mentalNerve" | "buccalNerve" | "implant";
export interface AnatomyDef { key: AnatomyKey; label: string; color: string }
export const ANATOMY: AnatomyDef[] = [
  { key: "gingiva", label: "Gingiva", color: "#d08078" },
  { key: "teeth", label: "Teeth", color: "#e9dfc8" },
  { key: "mandible", label: "Mandible", color: "#cdb78c" },
  { key: "maxilla", label: "Upper jaw", color: "#a99a7c" },
  { key: "ian", label: "Inferior alveolar nerve and canal", color: "#f0c64a" },
  { key: "lingualNerve", label: "Lingual nerve", color: "#e2b44a" },
  { key: "mentalNerve", label: "Mental nerve", color: "#e2b44a" },
  { key: "buccalNerve", label: "Long buccal nerve", color: "#e2b44a" },
  { key: "implant", label: "Implant and cap", color: "#c9ced2" },
];
export const ANATOMY_KEYS = ANATOMY.map((a) => a.key);

export const STRUCTURE_LABELS: Record<string, { title: string; sub?: string }> = {
  mandible: { title: "Mandible", sub: "Healed ridge at 46" },
  maxilla: { title: "Maxilla", sub: "Alveolar process" },
  gingiva: { title: "Gingiva", sub: "Keratinised over the healed ridge" },
  gingiva_upper: { title: "Gingiva", sub: "Upper jaw" },
  canal_right: { title: "Mandibular canal", sub: "Right, from the CBCT" },
  canal_left: { title: "Mandibular canal", sub: "Left, from the CBCT" },
  ian_nerve: { title: "Inferior alveolar nerve", sub: "Branch of V3, inside the canal" },
  lingual_nerve: { title: "Lingual nerve", sub: "Medial to the ramus, close to the lingual plate" },
  mental_nerve: { title: "Mental nerve", sub: "Leaves through the mental foramen" },
  buccal_nerve: { title: "Long buccal nerve", sub: "Buccal gingiva of the molars" },
  implant: { title: "Straumann TLC", sub: "Ø4.5 × 10 mm, RT, SLActive" },
  healing_cap: { title: "RT healing cap", sub: "Ø5.5 mm, height 2 mm" },
};
const NAMES = ["central incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar", "second molar", "third molar"];
export const toothLabel = (fdi: number) => { const q = Math.floor(fdi / 10); return { title: `FDI ${fdi}`, sub: `${q <= 2 ? "Upper" : "Lower"} ${q === 1 || q === 4 ? "right" : "left"} ${NAMES[(fdi % 10) - 1]}` }; };
