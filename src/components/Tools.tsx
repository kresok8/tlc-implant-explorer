import { useStore } from "../state/store";
import { IconAnatomy, IconTray } from "./Icons";
import { click } from "../audio/sound";

export function Tools() {
  const sheet = useStore((s) => s.sheet);
  const openSheet = useStore((s) => s.openSheet);
  return (
    <div className="tools">
      <button className={"tool-btn" + (sheet === "anatomy" ? " on" : "")} onClick={() => { openSheet("anatomy"); click(); }}><IconAnatomy />Anatomy</button>
      <button className={"tool-btn" + (sheet === "instruments" ? " on" : "")} onClick={() => { openSheet("instruments"); click(); }}><IconTray />Tray</button>
    </div>
  );
}
