import { useStore } from "../state/store";
import { IconInfo, IconSound } from "./Icons";
import { setSoundEnabled } from "../audio/sound";

export function Header() {
  const sound = useStore((s) => s.sound);
  const setSound = useStore((s) => s.setSound);
  const openSheet = useStore((s) => s.openSheet);
  return (
    <header className="header">
      <div className="brand">
        <div className="brand-title">TLC Implant Explorer</div>
        <div className="brand-sub">FDI 46 · Straumann TLC Ø4.5 × 10 RT</div>
      </div>
      <div className="header-actions">
        <button className={"icon-btn" + (sound ? " on" : "")} aria-label="Toggle sound" onClick={() => { setSound(!sound); setSoundEnabled(!sound); }}><IconSound on={sound} /></button>
        <button className="icon-btn" aria-label="About" onClick={() => openSheet("info")}><IconInfo /></button>
      </div>
    </header>
  );
}
