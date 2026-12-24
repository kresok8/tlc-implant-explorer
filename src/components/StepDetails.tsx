import { useStore } from "../state/store";
import { SOURCE_LABEL, type FactSource, type ProtocolStep } from "../data/protocol";
import { INSTRUMENTS, instrumentById } from "../data/instruments";
import { clink } from "../audio/sound";
import { nb } from "./hooks";
import { IconChevron } from "./glyphs";
import { Thumb } from "./Thumb";

/** The one origin of all facts in a step. It is then named once beside the title instead of on every row. */
export const sharedSource = (s: ProtocolStep): FactSource | null => (s.facts.every((f) => f.src === s.facts[0].src) ? s.facts[0].src : null);

/** Splits a name into two lines of similar length, so the strip stays tight. */
function twoLines(name: string) {
  const w = name.split(" "); if (w.length < 2) return name;
  let cut = 1, best = Infinity;
  for (let i = 1; i < w.length; i++) { const m = Math.max(w.slice(0, i).join(" ").length, w.slice(i).join(" ").length); if (m < best) { best = m; cut = i; } }
  return <>{w.slice(0, cut).join(" ")}<br />{w.slice(cut).join(" ")}</>;
}

export function StepDetails({ step }: { step: ProtocolStep }) {
  const openSheet = useStore((s) => s.openSheet), selectInstrument = useStore((s) => s.selectInstrument);
  const shared = sharedSource(step);
  const open = (id: string | null) => { selectInstrument(id); openSheet("instruments"); clink(); };
  return (
    <div className="details">
      <dl className="facts">
        {step.facts.slice(0, 3).map((f) => (
          <div key={f.k} className="fact" data-safety={f.safety || undefined}><dt>{f.k}</dt><dd>{nb(f.v)}{!shared && <> <span className="src">{SOURCE_LABEL[f.src]}</span></>}</dd></div>
        ))}
      </dl>
      <div className="strip" data-noswipe role="group" aria-label="Instruments in this step">
        {step.instrumentIds.map((id) => {
          const i = instrumentById(id);
          return i && <button key={id} className="strip-item" onClick={() => open(id)}><Thumb id={id} /><span>{twoLines(i.name)}</span></button>;
        })}
        <button className="strip-item strip-all" aria-label="All instruments" onClick={() => open(null)}><span>{step.instrumentIds.length ? "See all" : `Browse all ${INSTRUMENTS.length} instruments`}</span><IconChevron dir="right" size={16} /></button>
      </div>
    </div>
  );
}
