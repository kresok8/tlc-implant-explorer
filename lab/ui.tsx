// Dev-only harness: the whole interface over a placeholder, with a simulated scene.
//   ?intro=1   first visit        ?load=0.43   stay in the loading state        ?safe=1   notch and home indicator
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { Shell } from "../src/components/Shell";
import { PROTOCOL } from "../src/data/protocol";
import site from "../src/data/site.json";
import { live, useStore } from "../src/state/store";
import "../src/styles/globals.css";

const q = new URLSearchParams(location.search);
if (q.has("intro") || q.has("load")) try { localStorage.removeItem("tlc-v2-intro"); } catch { /* */ }
if (q.has("safe")) { document.documentElement.style.setProperty("--sat", "47px"); document.documentElement.style.setProperty("--sab", "34px"); }

const ramp = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
function simulate(p: number) {
  const s = PROTOCOL[useStore.getState().step - 1].surgicalState;
  Object.assign(live, { rpm: 0, depth: null, canal: null, torque: null, irrigation: false });
  const canalAt = (d: number) => { const t = site.canalByDepth as number[], i = Math.min(t.length - 1, d * 2); return t[Math.floor(i)] + Math.max(0, 10 - d) * 0.9; };
  if (["pilot", "d32", "d37", "profile"].includes(s) && p > 0.18 && p < 0.92) {
    live.rpm = s === "profile" ? 300 : 800; live.irrigation = true;
    const k = ramp(p, 0.3, 0.76), peck = k > 0 && k < 1 ? Math.max(0, Math.sin(k * 25)) * 1.6 * k : 0;
    if (p > 0.28) { live.depth = Math.max(0, (s === "profile" ? 1.8 : 10) * k * (1 - ramp(p, 0.86, 0.92)) - peck); live.canal = canalAt(live.depth); }
  }
  if (s === "pin" && p > 0.1) { live.depth = 10 * ramp(p, 0.1, 0.5); live.canal = canalAt(live.depth); }
  if (s === "implant") {
    if (p > 0.18 && p < 0.66) live.rpm = 15;
    if (p > 0.18) { live.depth = 8.6 * ramp(p, 0.18, 0.66) + 1.4 * ramp(p, 0.66, 0.86); live.canal = canalAt(live.depth); }
    if (p > 0.66 && p < 0.9) live.torque = 12 + 20 * ramp(p, 0.66, 0.86);
  }
  if (s === "final") live.canal = site.metrics.apexToCanal;
}

function FakeScene() {
  useEffect(() => {
    const st = () => useStore.getState(), hold = q.get("load");
    let raf = 0, last = performance.now(), playId = -1, loadP = 0, wait = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000), s = st(); last = now;
      if (!s.loaded) { loadP = Math.min(hold ? Number(hold) : 1, loadP + dt * 2.5); s.setProgress(loadP); if (loadP >= 1) s.setLoaded(true); return; }
      if (s.stepPlayId !== playId) { playId = s.stepPlayId; live.p = 0; wait = 0; }
      if (s.scrub !== null) live.p = s.scrub; else if (s.introDone) live.p = Math.min(1, live.p + dt / PROTOCOL[s.step - 1].duration);
      if (s.autoplay && live.p >= 1 && (wait += dt) > 0.6) { if (s.step < PROTOCOL.length) s.next(); else s.setAutoplay(false); }
      simulate(live.p);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <div className="lab-scene" style={{ position: "absolute", inset: 0, background: "radial-gradient(90px 80px at 52% 40%, #efe9dc 60%, transparent 62%), radial-gradient(80px 74px at 22% 62%, #e9e2d3 60%, transparent 62%), radial-gradient(75% 46% at 50% 44%, #d98a84 40%, #a04f4c 70%, transparent 100%), #0a0d11" }} />;
}

createRoot(document.getElementById("root")!).render(<Shell scene={<FakeScene />} />);
Object.assign(window, { __store: useStore, __live: live });
const ready = setInterval(() => { if (q.has("load") || q.has("intro") || useStore.getState().introDone) { clearInterval(ready); Object.assign(window, { __ready: true }); } }, 50);
