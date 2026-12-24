import { isNerve, isVisible, useStore } from "../state/store";
import { ANATOMY, type AnatomyKey } from "../data/anatomy";
import { click } from "../audio/sound";
import { Sheet } from "./Sheet";

const GROUPS: { title: string; keys: AnatomyKey[] }[] = [
  { title: "Tissue and bone", keys: ["gingiva", "teeth", "mandible", "maxilla"] },
  { title: "Nerves", keys: ["ian", "lingualNerve", "mentalNerve", "buccalNerve"] },
  { title: "Implant", keys: ["implant"] },
];

export function AnatomySheet({ closing }: { closing?: boolean }) {
  const s = useStore();
  const tap = (fn: () => void) => () => { fn(); click(); };
  const actions = <><button className="head-btn" onClick={tap(s.showAll)}>Show all</button><button className="head-btn" onClick={tap(s.resetAnatomy)}>Reset</button></>;
  return (
    <Sheet title="Anatomy" closing={closing} actions={actions} clear>
      <button className="row row-safety" role="switch" aria-checked={s.isolateSafety} onClick={tap(() => s.setIsolateSafety(!s.isolateSafety))}>
        <span className="row-text"><span>Isolate safety anatomy</span><small>Canal and nerves lit through transparent bone</small></span><span className="switch" />
      </button>
      {GROUPS.map((g) => (
        <div key={g.title} className="layer-group" role="group" aria-label={g.title}>
          {g.keys.map((k) => {
            const a = ANATOMY.find((x) => x.key === k); if (!a) return null;
            const auto = isNerve(k) && s.nerveOverride[k] === undefined;
            return (
              <button key={k} className="row" role="switch" aria-checked={isVisible(s, k)} onClick={tap(() => s.toggle(k))}>
                <span className="swatch" style={{ background: a.color }} /><span className="row-text"><span>{a.label}</span></span>{auto && <small className="row-auto">Follows step</small>}<span className="switch" />
              </button>
            );
          })}
        </div>
      ))}
    </Sheet>
  );
}
