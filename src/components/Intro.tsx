import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useStore } from "../state/store";
import { reducedMotion } from "./hooks";

const KEY = "tlc-v2-intro";
const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const remember = () => { try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ } };

/** Loading screen and opening in one layer: black with the title, then the model shows through. */
export function Intro({ onFirstVisit }: { onFirstVisit: () => void }) {
  const loaded = useStore((s) => s.loaded), progress = useStore((s) => s.progress), finishIntro = useStore((s) => s.finishIntro);
  const [first] = useState(() => !seen());
  const [stage, setStage] = useState<"load" | "reveal" | "leave" | "done">("load");
  const over = useRef(false);

  const finish = () => {
    if (over.current) return;
    over.current = true; remember(); setStage("done"); finishIntro(); if (first) onFirstVisit();
  };
  const onEnd = useEffectEvent(finish);
  useEffect(() => {
    if (!loaded) return;
    const plan: [number, () => void][] = first && !reducedMotion()
      ? [[900, () => setStage("reveal")], [3500, () => setStage("leave")], [4000, () => onEnd()]]
      : [[30, () => setStage("leave")], [630, () => onEnd()]];
    const timers = plan.map(([ms, fn]) => setTimeout(fn, ms));
    return () => timers.forEach(clearTimeout);
  }, [loaded, first]);

  if (stage === "done") return null;
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <div className="intro" data-stage={stage} data-first={first}>
      <div className="intro-black" />
      <div className="intro-text"><h1>TLC Implant Explorer</h1><p>Implant placement at 46, step by step</p></div>
      <div className="intro-load" data-off={loaded || undefined}>
        <div className="intro-load-line"><span>Mandible and teeth from CBCT</span><span>{pct}%</span></div>
        <div className="intro-bar" role="progressbar" aria-label="Loading the 3D model" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ transform: `scaleX(${pct / 100})` }} /></div>
      </div>
      {first && loaded && <button className="intro-skip" onClick={finish}>Skip</button>}
    </div>
  );
}
