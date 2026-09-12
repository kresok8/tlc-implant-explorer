import { useStore } from "../state/store";
import { SELECTABLE_VIEWS } from "../data/views";
import { click } from "../audio/sound";

export function ViewSelector() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  return (
    <nav className="views" aria-label="Camera views">
      {SELECTABLE_VIEWS.map((v) => (
        <button key={v.id} className={"view-btn" + (view === v.id ? " on" : "")} onClick={() => { setView(v.id); click(); }}>{v.label}</button>
      ))}
    </nav>
  );
}
