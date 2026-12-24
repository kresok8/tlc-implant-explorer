import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useStore } from "../state/store";
import { GROUPS, PROTOCOL } from "../data/protocol";
import { click } from "../audio/sound";

const N = PROTOCOL.length;

/** The 14 steps as one track. Tap a segment, or press and slide: the label shows where you are before you let go. */
export function Timeline() {
  const track = useRef<HTMLDivElement>(null);
  const step = useStore((s) => s.step), setStep = useStore((s) => s.setStep), openSheet = useStore((s) => s.openSheet);
  const [aim, setAim] = useState<number | null>(null), pressed = useRef(false);

  const under = (x: number) => {
    let best = step, dist = Infinity;
    track.current!.querySelectorAll<HTMLElement>("[data-step]").forEach((el) => {
      const r = el.getBoundingClientRect(), d = Math.abs(x - (r.left + r.right) / 2);
      if (d < dist) { dist = d; best = Number(el.dataset.step); }
    });
    return best;
  };
  const down = (e: PointerEvent) => { pressed.current = true; track.current!.setPointerCapture(e.pointerId); setAim(under(e.clientX)); };
  const up = (e: PointerEvent) => { if (!pressed.current) return; pressed.current = false; setStep(under(e.clientX)); setAim(null); click(); };
  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowRight: step + 1, ArrowUp: step + 1, ArrowLeft: step - 1, ArrowDown: step - 1, Home: 1, End: N }[e.key];
    if (to) { e.preventDefault(); setStep(to); }
  };
  const a = aim ?? step;

  return (
    <div className="timeline" data-noswipe>
      <div className="track" ref={track} role="slider" tabIndex={0} aria-label="Steps" aria-valuemin={1} aria-valuemax={N} aria-valuenow={step} aria-valuetext={`Step ${step} of ${N}, ${PROTOCOL[step - 1].title}`}
        onKeyDown={onKey} onPointerDown={down} onPointerMove={(e) => { if (pressed.current) setAim(under(e.clientX)); }} onPointerUp={up} onPointerCancel={() => { pressed.current = false; setAim(null); }}>
        {GROUPS.map((g) => {
          const steps = PROTOCOL.filter((p) => p.group === g);
          return <span key={g} className="track-group" style={{ flexGrow: steps.length }}>{steps.map((p) => <i key={p.id} data-step={p.id} data-state={p.id === a ? "now" : p.id < step ? "done" : "next"} />)}</span>;
        })}
        {aim !== null && <span className="track-aim" style={{ left: `clamp(116px, ${((aim - 0.5) / N) * 100}%, calc(100% - 60px))` }}><b>{aim}</b>{PROTOCOL[aim - 1].title}</span>}
      </div>
      <button className="steps-btn" onClick={() => { openSheet("steps"); click(); }}><small>Step {step} of {N}</small>All steps</button>
    </div>
  );
}
