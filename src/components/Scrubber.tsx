import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useStore } from "../state/store";
import { PROTOCOL } from "../data/protocol";
import { shownProgress, useFrameLoop } from "./hooks";

/** keeps the knob away from the screen edge, where iOS listens for the back gesture */
const INSET = 18;

/** Progress of the current step animation, on the top edge of the panel. Dragging freezes the animation where the finger leaves it. */
export function Scrubber({ phase }: { phase: number }) {
  const zone = useRef<HTMLDivElement>(null), fill = useRef<HTMLSpanElement>(null), knob = useRef<HTMLSpanElement>(null), width = useRef(0);
  const step = useStore((s) => s.step), setScrub = useStore((s) => s.setScrub);
  const phases = PROTOCOL[step - 1].phases;

  useEffect(() => {
    const el = zone.current!; const ro = new ResizeObserver(() => { width.current = el.clientWidth; }); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useFrameLoop(() => {
    const w = width.current; if (!w) return;
    const x = INSET + shownProgress() * (w - 2 * INSET);
    fill.current!.style.transform = `scaleX(${x / w})`;
    knob.current!.style.transform = `translateX(${x}px)`;
  });

  const at = (e: PointerEvent) => { const r = zone.current!.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left - INSET) / (r.width - 2 * INSET))); };
  const drag = (e: PointerEvent, on: boolean) => { zone.current!.dataset.drag = String(on); if (on) zone.current!.setPointerCapture(e.pointerId); };
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, PageUp: 0.1, PageDown: -0.1 }[e.key];
    const p = e.key === "Home" ? 0 : e.key === "End" ? 1 : d ? Math.min(1, Math.max(0, shownProgress() + d)) : null;
    if (p !== null) { e.preventDefault(); setScrub(p); }
  };

  return (
    <div className="scrub" ref={zone} data-noswipe data-drag="false" role="slider" tabIndex={0} aria-label="Step animation" aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={Math.round(phases[phase].at * 100)} aria-valuetext={phases[phase].label} onKeyDown={onKey}
      onPointerDown={(e) => { drag(e, true); setScrub(at(e)); }} onPointerMove={(e) => { if (zone.current!.dataset.drag === "true") setScrub(at(e)); }}
      onPointerUp={(e) => drag(e, false)} onPointerCancel={(e) => drag(e, false)}>
      <span className="scrub-track"><span className="scrub-fill" ref={fill} />{phases.slice(1).map((p) => <i key={p.at} style={{ left: `calc(${INSET}px + (100% - ${2 * INSET}px) * ${p.at})` }} />)}</span>
      <span className="scrub-knob" ref={knob}><b /></span>
    </div>
  );
}
