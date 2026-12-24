import { useEffect, useRef } from "react";
import { live, useStore } from "../state/store";
import { PROTOCOL } from "../data/protocol";
import { useFrameLoop } from "./hooks";
import { IconDrop } from "./glyphs";

const TARGET = 10;
/** steps whose instrument is meant to reach the full 10 mm */
const FULL_DEPTH = new Set(["pilot", "pin", "d32", "d37", "implant"]);

type Key = "rpm" | "torque" | "depth" | "canal";
interface Parts { cell: Record<Key, HTMLElement>; value: Record<Key, HTMLElement>; ruler: HTMLElement; drop: HTMLElement }

/** Live readout. Values are written straight to the DOM, so nothing re-renders per frame. */
export function Hud() {
  const root = useRef<HTMLDivElement>(null), parts = useRef<Parts>(null);
  const full = FULL_DEPTH.has(PROTOCOL[useStore((s) => s.step) - 1].surgicalState);

  useEffect(() => {
    const el = root.current!, find = (q: string) => el.querySelector<HTMLElement>(q)!;
    const map = (tag: string) => Object.fromEntries((["rpm", "torque", "depth", "canal"] as Key[]).map((k) => [k, find(`[data-k="${k}"]${tag}`)])) as Record<Key, HTMLElement>;
    parts.current = { cell: map(""), value: map(" b"), ruler: find(".hud-ruler span"), drop: find(".hud-drop") };
  }, []);

  useFrameLoop(() => {
    const el = root.current, p = parts.current; if (!el || !p) return;
    const { rpm, depth, canal, torque } = live;
    const any = rpm > 0 || depth !== null || canal !== null || torque !== null;
    if (any) {
      const text: Record<Key, string | null> = {
        rpm: rpm > 0 ? String(Math.round(rpm)) : null,
        torque: torque === null ? null : String(Math.round(torque)),
        depth: depth === null ? null : Math.max(0, depth).toFixed(1),
        canal: canal === null ? null : canal.toFixed(1),
      };
      for (const k of Object.keys(text) as Key[]) {
        const t = text[k];
        if (p.cell[k].hidden !== (t === null)) p.cell[k].hidden = t === null;
        if (t !== null && p.value[k].textContent !== t) p.value[k].textContent = t;
      }
      if (depth !== null) p.ruler.style.transform = `scaleX(${Math.min(1, Math.max(0, depth / TARGET))})`;
      const near = String(text.canal !== null && Number(text.canal) < 5);
      if (p.cell.canal.dataset.near !== near) p.cell.canal.dataset.near = near;
      if (p.drop.hidden === live.irrigation) p.drop.hidden = !live.irrigation;
    }
    if (el.dataset.on !== String(any)) el.dataset.on = String(any);
  });

  return (
    <div className="hud chip" ref={root} data-on="false" aria-hidden="true">
      <div className="hud-cell" data-k="rpm" hidden><span className="hud-v"><b /> rpm</span><span className="hud-l">Speed<span className="hud-drop" hidden><IconDrop /></span></span></div>
      <div className="hud-cell" data-k="torque" hidden><span className="hud-v"><b /> Ncm</span><span className="hud-l">Torque</span></div>
      <div className="hud-cell hud-depth" data-full={full} data-k="depth" hidden><span className="hud-v"><b />{full ? ` / ${TARGET} mm` : " mm"}</span><span className="hud-l">Depth<span className="hud-ruler" hidden={!full}><span /></span></span></div>
      <div className="hud-cell hud-canal" data-k="canal" hidden><span className="hud-v"><b /> mm</span><span className="hud-l">Canal, min. 2 mm</span></div>
    </div>
  );
}
