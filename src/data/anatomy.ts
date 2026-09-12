export type AnatomyKey =
  | "gingiva" | "teeth" | "mandible" | "maxilla" | "ian" | "lingualNerve" | "mentalNerve" | "buccalNerve"
  | "implant";

export interface AnatomyDef {
  key: AnatomyKey;
  label: string;
  color: string;
  /** structures emphasised by ISOLATE SAFETY ANATOMY */
  safety?: boolean;
}

export const ANATOMY: AnatomyDef[] = [
  { key: "gingiva", label: "Gingiva", color: "#d98b8b" },
  { key: "teeth", label: "Teeth", color: "#ece6d8" },
  { key: "mandible", label: "Mandible", color: "#c9bfa8", safety: true },
  { key: "maxilla", label: "Maxilla", color: "#bfb59f" },
  { key: "ian", label: "IAN / mandibular canal", color: "#f2c94c", safety: true },
  { key: "lingualNerve", label: "Lingual nerve", color: "#e8c46a" },
  { key: "mentalNerve", label: "Mental nerve", color: "#e8c46a" },
  { key: "buccalNerve", label: "Long buccal nerve", color: "#e8c46a" },
  { key: "implant", label: "Implant", color: "#dfe6ec", safety: true },
];

export const ANATOMY_KEYS = ANATOMY.map((a) => a.key);

/** Human labels for tappable structures in the scene */
export const STRUCTURE_LABELS: Record<string, { title: string; sub?: string }> = {
  mandible: { title: "Mandible", sub: "Buccal & lingual cortical plates" },
  maxilla: { title: "Maxilla", sub: "Alveolar process" },
  gingiva_lower: { title: "Gingiva", sub: "Mature keratinised mucosa, site 46 healed" },
  gingiva_upper: { title: "Gingiva", sub: "Upper jaw" },
  canal_right: { title: "Inferior alveolar canal", sub: "Right · inferior alveolar nerve" },
  canal_left: { title: "Inferior alveolar canal", sub: "Left" },
  ian_nerve: { title: "Inferior alveolar nerve", sub: "V3 · inside mandibular canal" },
  lingual_nerve: { title: "Lingual nerve", sub: "V3 · medial to ramus, lingual plate at 48" },
  mental_nerve: { title: "Mental nerve", sub: "Exits mental foramen · premolar region" },
  buccal_nerve: { title: "Long buccal nerve", sub: "V3 · buccal mucosa of molars" },
  implant: { title: "Straumann TLC implant", sub: "Ø4.5 × 10 mm RT · SLActive · Roxolid" },
  healing_cap: { title: "RT healing cap", sub: "3 mm · titanium · hand-tight" },
  sinus_right: { title: "Maxillary sinus floor", sub: "Right" },
  sinus_left: { title: "Maxillary sinus floor", sub: "Left" },
  osteotomy: { title: "Osteotomy", sub: "Site 46 · prosthetically centred" },
};

export const toothLabel = (fdi: number) => {
  const names = ["central incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar", "second molar", "third molar"];
  const q = Math.floor(fdi / 10);
  const side = q === 1 || q === 4 ? "right" : "left";
  const jaw = q <= 2 ? "Upper" : "Lower";
  return { title: `FDI ${fdi}`, sub: `${jaw} ${side} ${names[(fdi % 10) - 1]}` };
};
