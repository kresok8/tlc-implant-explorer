import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { useStore } from "../state/store";
import { PROTOCOL, SOURCE_LABEL } from "../data/protocol";
import { click } from "../audio/sound";
import { nb, reducedMotion, useCover, usePhaseIndex } from "./hooks";
import { IconChevron } from "./glyphs";
import { Hud } from "./Hud";
import { GestureHint } from "./StageLabels";
import { Scrubber } from "./Scrubber";
import { StepDetails, sharedSource } from "./StepDetails";
import { Timeline } from "./Timeline";
import { Controls } from "./Controls";

const SLIDE: KeyframeAnimationOptions = { duration: 220, easing: "cubic-bezier(.2,.7,.2,1)" };

export function PlayerPanel({ hint }: { hint: boolean }) {
  const root = useRef<HTMLElement>(null), plate = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null);
  const step = useStore((s) => s.step), compact = useStore((s) => s.compact), setCompact = useStore((s) => s.setCompact);
  const phase = usePhaseIndex();
  const s = PROTOCOL[step - 1], shared = sharedSource(s);
  useCover(root, "panel");

  // The panel changes height with its content. Slide the background and the title to the new edge; the controls never move.
  const height = useRef(0);
  useLayoutEffect(() => {
    const h = root.current!.offsetHeight, d = h - height.current;
    if (height.current && d && !reducedMotion()) for (const el of [plate.current, head.current]) el?.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], SLIDE);
    height.current = h;
  }, [step, compact]);

  // horizontal swipe changes the step, vertical swipe folds the panel
  const start = useRef<{ x: number; y: number; t: number } | null>(null), swiped = useRef(false);
  const onDown = (e: PointerEvent) => { swiped.current = false; start.current = (e.target as Element).closest("[data-noswipe]") ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp }; };
  const onUp = (e: PointerEvent) => {
    const a = start.current; start.current = null; if (!a) return;
    const dx = e.clientX - a.x, dy = e.clientY - a.y, st = useStore.getState();
    if (e.timeStamp - a.t > 700) return;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped.current = true; if (dx < 0) st.next(); else st.prev(); click(); }
    else if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx) * 1.5) { swiped.current = true; setCompact(dy > 0); }
  };
  const onClickCapture = (e: MouseEvent) => { if (swiped.current) { e.stopPropagation(); e.preventDefault(); swiped.current = false; } };

  return (
    <section className="panel" ref={root} data-compact={compact} aria-label="Procedure" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { start.current = null; }} onClickCapture={onClickCapture}>
      <div className="panel-plate" ref={plate} />
      <div className="panel-head" ref={head}>
        <div className="panel-above"><GestureHint show={hint} /><Hud /></div>
        <Scrubber phase={phase} />
        <div className="now">
          <div className="now-text">
            <div className="now-title"><h2>{s.title}</h2>{compact ? <span>Step {step} of {PROTOCOL.length}</span> : shared && <span className="src"><i>Source: </i>{SOURCE_LABEL[shared]}</span>}</div>
            <p className="caption">{s.phases.map((ph, i) => <span key={`${step}-${i}`} data-on={i === phase} aria-hidden={i !== phase}>{nb(ph.label)}</span>)}</p>
          </div>
          <button className="icon-btn fold" aria-expanded={!compact} aria-label={compact ? "Show step details" : "Hide step details"} onClick={() => { setCompact(!compact); click(); }}><IconChevron dir={compact ? "up" : "down"} /></button>
        </div>
      </div>
      {!compact && <><StepDetails key={step} step={s} /><Timeline /></>}
      <Controls />
      <p className="sr" aria-live="polite">{`Step ${step} of ${PROTOCOL.length}, ${s.title}`}</p>
    </section>
  );
}
