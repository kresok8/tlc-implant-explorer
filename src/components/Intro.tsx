import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useStore } from "../state/store";
import { cameraBus } from "../three/CameraController";
import { local } from "../three/siteFrame";
import { VIEWS } from "../data/views";

const KEY = "tlc-intro-seen";

export function Intro() {
  const loaded = useStore((s) => s.loaded);
  const finishIntro = useStore((s) => s.finishIntro);
  const setView = useStore((s) => s.setView);
  const setIsolate = useStore((s) => s.setIsolateSafety);
  const [phase, setPhase] = useState<"title" | "reveal" | "done">("title");
  const [clear, setClear] = useState(false);
  const [tag, setTag] = useState(false);
  const timers = useRef<number[]>([]);
  const returning = useRef(false);

  useEffect(() => { try { returning.current = localStorage.getItem(KEY) === "1"; } catch { /* */ } }, []);

  const finish = () => {
    timers.current.forEach(clearTimeout);
    try { localStorage.setItem(KEY, "1"); } catch { /* */ }
    setIsolate(false);
    setView("clinician");
    const v = VIEWS[0]; cameraBus.goTo(local(...v.offset), local(...v.target), 1.2);
    setPhase("done");
    finishIntro();
    // after the hero shot, glide to the IAN-block region and start step 1's animation
    window.setTimeout(() => { const st = useStore.getState(); if (st.step === 1) { st.setView("block"); st.replay(); } }, 2200);
  };

  useEffect(() => {
    if (!loaded) return;
    const T = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    if (returning.current) {
      // returning visitor: short reveal, no long animation
      setClear(true);
      T(1100, finish);
      return;
    }
    // cinematic: dark title -> anatomy fades in from a frontal orbit -> site highlight -> canal illuminates -> UI
    const v = VIEWS[0];
    const c = cameraBus.controls;
    if (c) { c.object.position.copy(local(30, 60, 150)); c.target.copy(local(-10, -10, 20)); c.update(); }
    T(900, () => { setClear(true); setPhase("reveal"); cameraBus.goTo(local(...v.offset), local(...v.target), 3.2); });
    T(2600, () => setTag(true));
    T(3000, () => setIsolate(true));            // canal illuminates through translucent bone
    T(4700, finish);
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  if (phase === "done") return null;
  return (
    <div className={"intro"}>
      <div className={"intro-bg" + (clear ? " clear" : "")} />
      <div className="intro-title">TLC Implant Explorer</div>
      <div className="intro-sub">FDI 46 · Straumann TLC workflow</div>
      <div className={"intro-tag" + (tag ? " show" : "")}>Inferior alveolar canal · safety anatomy</div>
      <button className="intro-skip" onClick={finish}>Skip</button>
    </div>
  );
}
void THREE;
