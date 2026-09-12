import { useStore } from "../state/store";
import { ANATOMY } from "../data/anatomy";
import { BottomSheet } from "./BottomSheet";
import { click } from "../audio/sound";

export function AnatomyDrawer() {
  const visible = useStore((s) => s.visible);
  const toggle = useStore((s) => s.toggle);
  const isolate = useStore((s) => s.isolateSafety);
  const setIsolate = useStore((s) => s.setIsolateSafety);
  const showAll = useStore((s) => s.showAll);
  const reset = useStore((s) => s.resetAnatomy);
  return (
    <BottomSheet title="Anatomy">
      <div className="sheet-actions">
        <button className={"pill primary" + (isolate ? " on" : "")} onClick={() => { setIsolate(!isolate); click(); }}>{isolate ? "Safety isolated" : "Isolate safety anatomy"}</button>
      </div>
      {ANATOMY.map((a) => (
        <div className="toggle-row" key={a.key}>
          <div className="toggle-name"><span className="swatch" style={{ background: a.color }} />{a.label}</div>
          <button className={"switch" + (visible[a.key] ? " on" : "")} role="switch" aria-checked={visible[a.key]} aria-label={a.label} onClick={() => { toggle(a.key); click(); }} />
        </div>
      ))}
      <div className="sheet-actions">
        <button className="pill" onClick={() => { showAll(); click(); }}>Show all</button>
        <button className="pill" onClick={() => { reset(); click(); }}>Reset</button>
      </div>
    </BottomSheet>
  );
}
