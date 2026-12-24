export interface Source { topic: string; text: string; url?: string }
export const SOURCES: Source[] = [
  { topic: "Manufacturer", text: "Straumann TLC Implant System, Technical Information 705650/en, 11-2024", url: "https://www.straumann.com/content/dam/media-center/straumann/en/documents/brochure/technical-information/705650-en_low.pdf" },
  { topic: "Manufacturer", text: "Straumann iEXCEL, Basic Information Surgical 707743/en, 06-2026", url: "https://www.straumann.com/content/dam/media-center/straumann/en/documents/brochure/technical-information/707743-en_low.pdf" },
  { topic: "Nerve block", text: "Khoury and Townsend 2011; Montserrat-Bosch et al. 2014; Merck Manual Professional: inferior alveolar nerve block" },
  { topic: "Needle and lingual nerve", text: "Morris et al., J Oral Maxillofac Surg 2010; Khoury et al., Clin Anat 2010" },
  { topic: "Canal distance", text: "ITI Consensus Database 2018; Vazquez et al., Clin Oral Implants Res 2008" },
  { topic: "Ridge mucosa", text: "Munakata et al.: vertical mucosal thickness at edentulous molar sites" },
  { topic: "Flap and closure", text: "ITI Blog, Principles of flap design; Spinato et al. 2022; Burkhardt and Lang 2010" },
  { topic: "Heat", text: "Kniha et al., Materials 2020: thermal bone necrosis, systematic review" },
];
