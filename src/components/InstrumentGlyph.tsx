/** Minimal line glyphs for the tray cards (the selected card gets a real 3D preview). */
export function InstrumentGlyph({ model }: { model: string }) {
  const s = { fill: "none", stroke: "#c9d3dc", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (model) {
    case "drill": return (<svg viewBox="0 0 60 40" {...s}><path d="M8 20h14M22 16v8M22 14h20l6 6-6 6H22z" /><path d="M28 17l4 6M34 17l4 6M40 17l4 6" /></svg>);
    case "pin": return (<svg viewBox="0 0 60 40" {...s}><path d="M6 20h22M28 17v6M28 17h24v6H28z" /><path d="M36 17v6M44 17v6" /></svg>);
    case "profile": return (<svg viewBox="0 0 60 40" {...s}><path d="M6 20h16M22 16v8M22 14h10l6 4h8v4h-8l-6 4H22z" /></svg>);
    case "driver": return (<svg viewBox="0 0 60 40" {...s}><path d="M6 20h10M16 17v6M16 15h30v10H16z" /><path d="M46 17h6v6h-6" /></svg>);
    case "scs": return (<svg viewBox="0 0 60 40" {...s}><path d="M8 20h30M38 16v8M40 14h12v12H40z" /><path d="M12 17v6" /></svg>);
    case "handpiece": return (<svg viewBox="0 0 60 40" {...s}><path d="M10 30a8 8 0 1 1 0-1zM16 24l24-12h14v8L22 32" /><path d="M12 30v-10" /></svg>);
    case "motor": return (<svg viewBox="0 0 60 40" {...s}><rect x="8" y="10" width="44" height="22" rx="3" /><rect x="14" y="15" width="24" height="9" /><circle cx="45" cy="20" r="3" /></svg>);
    case "syringe": return (<svg viewBox="0 0 60 40" {...s}><path d="M4 20h12M16 16h20v8H16zM36 20h10M46 15h6v10h-6zM52 20h4" /><circle cx="50" cy="20" r="0" /></svg>);
    case "needle": return (<svg viewBox="0 0 60 40" {...s}><path d="M4 22l40-4M44 15h10v7H44z" /></svg>);
    case "scalpel": return (<svg viewBox="0 0 60 40" {...s}><path d="M4 24c6-6 12-8 18-8l4 6h30v4H24z" /></svg>);
    case "elevator": return (<svg viewBox="0 0 60 40" {...s}><path d="M4 20c4-4 8-5 12-3l4 3h32v-4H50" /><path d="M20 20h32v3H20z" /></svg>);
    case "retractor": return (<svg viewBox="0 0 60 40" {...s}><path d="M6 12c0 8 4 12 10 14h34v-4H18c-3-2-5-6-5-10z" /></svg>);
    case "suction": return (<svg viewBox="0 0 60 40" {...s}><path d="M6 30c6-2 10-8 14-14 4-6 12-6 24-6h10" /></svg>);
    case "irrigation": return (<svg viewBox="0 0 60 40" {...s}><path d="M30 6c-6 8-10 14-10 19a10 10 0 0 0 20 0c0-5-4-11-10-19z" /></svg>);
    case "ratchet": return (<svg viewBox="0 0 60 40" {...s}><circle cx="12" cy="20" r="7" /><path d="M19 18h36v4H19z" /></svg>);
    case "forceps": return (<svg viewBox="0 0 60 40" {...s}><path d="M4 20l24-6 28-2M4 20l24 6 28 2" /></svg>);
    case "needleholder": return (<svg viewBox="0 0 60 40" {...s}><path d="M4 18l22 2M4 22l22-2M26 20l14 6M26 20l14-6" /><circle cx="46" cy="12" r="4" /><circle cx="46" cy="28" r="4" /></svg>);
    case "scissors": return (<svg viewBox="0 0 60 40" {...s}><path d="M4 14l30 12M4 26l30-12" /><circle cx="42" cy="10" r="5" /><circle cx="42" cy="30" r="5" /></svg>);
    case "curvedneedle": return (<svg viewBox="0 0 60 40" {...s}><path d="M14 30a14 14 0 0 1 28-6" /><path d="M42 24c4 2 8 8 12 6" strokeWidth="1" /></svg>);
    case "suture": return (<svg viewBox="0 0 60 40" {...s}><rect x="8" y="10" width="44" height="22" rx="2" /><path d="M14 22c6-8 10 8 16 0s10 8 16 0" strokeWidth="1" /></svg>);
    case "implant": return (<svg viewBox="0 0 60 40" {...s}><path d="M10 14h8v12h-8zM18 17h30l4 3-4 3H18" /><path d="M24 17l2 6M30 17l2 6M36 17l2 6M42 17l2 6" strokeWidth="1" /></svg>);
    case "cap": return (<svg viewBox="0 0 60 40" {...s}><path d="M14 26V16a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v10z" /><path d="M24 14h12M30 10v8" strokeWidth="1" /></svg>);
    default: return (<svg viewBox="0 0 60 40" {...s}><circle cx="30" cy="20" r="8" /></svg>);
  }
}
