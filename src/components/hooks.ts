import { useEffect, useEffectEvent, useLayoutEffect, useState, type RefObject } from "react";
import { live, useStore } from "../state/store";
import { PROTOCOL } from "../data/protocol";

/* One requestAnimationFrame loop shared by everything that reads `live`. */
type Fn = () => void;
const subs = new Set<Fn>();
let raf = 0;
const tick = () => { raf = requestAnimationFrame(tick); subs.forEach((f) => f()); };

export function useFrameLoop(fn: Fn) {
  const run = useEffectEvent(fn);
  useEffect(() => {
    const f = () => run();
    subs.add(f);
    if (!raf) raf = requestAnimationFrame(tick);
    return () => { subs.delete(f); if (!subs.size) { cancelAnimationFrame(raf); raf = 0; } };
  }, []);
}

/** Position of the step animation as shown to the user: the finger wins over the scene. */
export const shownProgress = () => Math.min(1, Math.max(0, useStore.getState().scrub ?? live.p));

/** Index of the active caption. Re-renders only when the phase changes. */
export function usePhaseIndex() {
  const step = useStore((s) => s.step);
  const [i, setI] = useState(0);
  useFrameLoop(() => {
    const phases = PROTOCOL[step - 1].phases, p = shownProgress() + 1e-4;
    let k = 0;
    for (let n = 0; n < phases.length; n++) if (phases[n].at <= p) k = n;
    if (k !== i) setI(k);
  });
  return Math.min(i, PROTOCOL[step - 1].phases.length - 1);
}

const covered = { panel: 0, sheet: 0 };
const publish = () => document.documentElement.style.setProperty("--panel-h", `${Math.max(covered.panel, covered.sheet)}px`);

/**
 * Publishes how much of the screen is covered, in px, as CSS variables on <html>: --top-h from above, --panel-h from below.
 * The scene frames the model in what is left. A sheet that keeps the model visible counts as the lower cover while it is open.
 */
export function useCover(ref: RefObject<HTMLElement | null>, edge: "top" | "panel" | "sheet", on = true) {
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !on) return;
    const write = () => {
      const h = Math.round(el.offsetHeight);
      if (edge === "top") document.documentElement.style.setProperty("--top-h", `${h}px`); else { covered[edge] = h; publish(); }
    };
    write();
    const ro = new ResizeObserver(write); ro.observe(el);
    return () => { ro.disconnect(); if (edge !== "top") { covered[edge] = 0; publish(); } };
  }, [ref, edge, on]);
}

/** Keeps a number and its unit on one line. */
export const nb = (text: string) => text.replace(/(\d) (?=(?:mm|ml|rpm|Ncm|°C|days|weeks)\b)/g, "$1\u00a0");

export const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
