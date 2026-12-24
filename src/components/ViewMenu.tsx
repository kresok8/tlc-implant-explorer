import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useStore } from "../state/store";
import { PROTOCOL } from "../data/protocol";
import { SELECTABLE_VIEWS, viewById, type ViewId } from "../data/views";
import { click } from "../audio/sound";
import { IconCheck, IconLayers, IconView } from "./glyphs";

const NOTES: Partial<Record<ViewId, string>> = {
  section: "Cut buccal to lingual at 46",
  ian: "See-through bone, canal and nerve lit",
};

export function ViewMenu({ onClose }: { onClose: (refocus: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const view = useStore((s) => s.view), setView = useStore((s) => s.setView), step = useStore((s) => s.step), openSheet = useStore((s) => s.openSheet);
  const auto = !!viewById(view).hidden;
  const items = () => [...(ref.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];

  useEffect(() => { (ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? items()[0])?.focus({ preventScroll: true }); }, []);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onClose(true); return; }
    const dir = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const l = items(); l[(l.indexOf(document.activeElement as HTMLButtonElement) + dir + l.length) % l.length].focus();
  };
  const pick = (v: ViewId) => { setView(v); click(); onClose(true); };
  const row = (key: string, icon: ReactNode, label: string, note: string | undefined, checked: boolean, on: () => void) => (
    <button key={key} role="menuitemradio" aria-checked={checked} className="menu-row" onClick={on}>
      {icon}<span className="menu-text"><span>{label}</span>{note && <small>{note}</small>}</span>{checked && <span className="menu-check"><IconCheck /></span>}
    </button>
  );

  return (
    <>
      <div className="menu-catch" onPointerDown={() => onClose(false)} />
      <div className="menu" role="menu" aria-label="View" ref={ref} onKeyDown={onKey}>
        {row("auto", <IconView view="auto" />, "Auto", "Follows the current step", auto, () => pick(PROTOCOL[step - 1].cameraView))}
        {SELECTABLE_VIEWS.map((v) => row(v.id, <IconView view={v.id} />, v.label, NOTES[v.id], !auto && v.id === view, () => pick(v.id)))}
        <button role="menuitem" className="menu-row menu-layers" onClick={() => { onClose(false); openSheet("anatomy"); }}>
          <IconLayers /><span className="menu-text"><span>Anatomy layers</span><small>Show or hide each structure</small></span>
        </button>
      </div>
    </>
  );
}
