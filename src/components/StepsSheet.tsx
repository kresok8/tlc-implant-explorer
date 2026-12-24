import { useEffect, useRef } from "react";
import { useStore } from "../state/store";
import { GROUPS, PROTOCOL } from "../data/protocol";
import { instrumentById } from "../data/instruments";
import { click } from "../audio/sound";
import { playFull } from "./Controls";
import { IconPlay } from "./glyphs";
import { Sheet } from "./Sheet";
import { Thumb } from "./Thumb";

export function StepsSheet({ closing }: { closing?: boolean }) {
  const step = useStore((s) => s.step), setStep = useStore((s) => s.setStep), replay = useStore((s) => s.replay), openSheet = useStore((s) => s.openSheet);
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const row = current.current, body = row?.closest(".sheet-body"); if (!row || !body) return;
    body.scrollTop += row.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight * 0.35;
  }, []);
  const go = (id: number) => { if (id === step) replay(); else setStep(id); openSheet(null); click(); };
  const play = <button className="play play-wide" onClick={() => { playFull(1); openSheet(null); click(); }}><IconPlay /><span><b>Play full procedure</b><small>From step 1, all {PROTOCOL.length} steps</small></span></button>;
  return (
    <Sheet title="All steps" closing={closing} footer={play}>
      {GROUPS.map((g) => (
        <section key={g} className="step-group" aria-label={g}>
          <h3>{g}</h3>
          {PROTOCOL.filter((p) => p.group === g).map((p) => (
            <button key={p.id} ref={p.id === step ? current : undefined} className="step-row" aria-current={p.id === step ? "step" : undefined} onClick={() => go(p.id)}>
              <span className="row-num">{p.id}</span>
              <span className="step-main">
                <span className="step-title">{p.title}</span>
                {p.instrumentIds.length > 0 && <span className="step-thumbs" role="img" aria-label={p.instrumentIds.map((i) => instrumentById(i)?.name).join(", ")}>{p.instrumentIds.map((i) => <Thumb key={i} id={i} />)}</span>}
              </span>
            </button>
          ))}
        </section>
      ))}
    </Sheet>
  );
}
