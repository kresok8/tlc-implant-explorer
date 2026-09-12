import { useEffect, useRef } from "react";
import { useStore } from "../state/store";
import { PROTOCOL } from "../data/protocol";
import { instrumentById } from "../data/instruments";
import { IconChevron, IconReplay, IconPlay, IconPause } from "./Icons";
import { click } from "../audio/sound";
import { APEX_TO_CANAL_MM } from "../three/siteFrame";

export function ProtocolBar() {
  const step = useStore((s) => s.step);
  const setStep = useStore((s) => s.setStep);
  const next = useStore((s) => s.next);
  const prev = useStore((s) => s.prev);
  const replay = useStore((s) => s.replay);
  const autoplay = useStore((s) => s.autoplay);
  const setAutoplay = useStore((s) => s.setAutoplay);
  const openSheet = useStore((s) => s.openSheet);
  const selectInstrument = useStore((s) => s.selectInstrument);
  const s = PROTOCOL[step - 1];
  const tl = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = tl.current?.children[step - 1] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [step]);

  // horizontal swipe on the card changes steps
  const swipe = useRef<{ x: number; y: number; t: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e: React.PointerEvent) => {
    const sw = swipe.current; swipe.current = null; if (!sw) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5 && performance.now() - sw.t < 600) { if (dx < 0) next(); else prev(); click(); }
  };

  const facts = s.facts.slice(0, 3);
  const primary = s.instrumentIds[0] ? instrumentById(s.instrumentIds[0]) : null;

  return (
    <div className="protocol">
      <div className="step-card" onPointerDown={onDown} onPointerUp={onUp}>
        <div className="step-head">
          <div>
            <div className="step-num">STEP {String(step).padStart(2, "0")} / {PROTOCOL.length}</div>
            <div className="step-title">{s.title}</div>
            {primary && (
              <button className="step-inst" onClick={() => { selectInstrument(primary.id); openSheet("instruments"); }}>
                {s.instrumentIds.map((id) => instrumentById(id)?.name).filter(Boolean).slice(0, 3).join(" · ")}
              </button>
            )}
          </div>
          <div className="step-actions">
            <button className={"replay play" + (autoplay ? " on" : "")} onClick={() => { if (!autoplay && step === PROTOCOL.length) setStep(1); setAutoplay(!autoplay); click(); }} aria-label={autoplay ? "Pause sequence" : "Play full sequence"}>
              {autoplay ? <IconPause /> : <IconPlay />}{autoplay ? "Pause" : "Play all"}
            </button>
            <button className="replay" onClick={() => { replay(); click(); }} aria-label="Replay step animation"><IconReplay />Replay</button>
          </div>
        </div>
        <div className="facts">
          {facts.map((f) => (
            <div key={f.k} className={"fact" + (f.wide ? " wide" : "")}>
              <div className="fact-k">{f.k}</div>
              <div className={"fact-v" + (f.safety ? " safety" : "")}>
                {step === 14 && f.k === "Canal" ? `Apex → canal surface ≈ ${APEX_TO_CANAL_MM.toFixed(1)} mm in this CBCT model · CBCT planning required` : f.v}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="timeline-wrap">
        <button className="nav-btn left" onClick={() => { prev(); click(); }} aria-label="Previous step"><IconChevron dir="l" /></button>
        <div className="timeline" ref={tl}>
          {PROTOCOL.map((p) => (
            <button key={p.id} className={"step-chip" + (p.id === step ? " on" : p.id < step ? " done" : "")} onClick={() => { setStep(p.id); click(); }}>
              <span className="n">{String(p.id).padStart(2, "0")}</span>
              <span className="l">{p.shortLabel}</span>
            </button>
          ))}
        </div>
        <button className="nav-btn right" onClick={() => { next(); click(); }} aria-label="Next step"><IconChevron dir="r" /></button>
      </div>
    </div>
  );
}
