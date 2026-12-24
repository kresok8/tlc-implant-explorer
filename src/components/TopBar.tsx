import { useRef, useState } from "react";
import { useStore } from "../state/store";
import { viewById } from "../data/views";
import { setSoundEnabled } from "../audio/sound";
import { useCover } from "./hooks";
import { IconChevron, IconInfo, IconSound, IconView } from "./glyphs";
import { ViewMenu } from "./ViewMenu";

export function TopBar() {
  const ref = useRef<HTMLElement>(null), viewBtn = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const view = viewById(useStore((s) => s.view));
  const sound = useStore((s) => s.sound), setSound = useStore((s) => s.setSound), openSheet = useStore((s) => s.openSheet);
  useCover(ref, "top");
  const name = view.hidden ? "Auto" : view.label;
  return (
    <>
      <header className="top" ref={ref}>
        <h1 className="case"><span className="case-site">FDI 46</span><span className="case-implant">TLC Ø4.5 × 10 RT</span></h1>
        <div className="top-actions">
          <button ref={viewBtn} id="view-button" className="view-btn" aria-haspopup="menu" aria-expanded={menu} aria-label={`View: ${name}. Change view or anatomy layers`} onClick={() => setMenu(!menu)}>
            <IconView view={view.hidden ? "auto" : view.id} /><span>{name}</span><IconChevron dir={menu ? "up" : "down"} size={16} />
          </button>
          <button className="icon-btn" aria-pressed={sound} aria-label="Sound" onClick={() => { setSound(!sound); setSoundEnabled(!sound); }}><IconSound on={sound} /></button>
          <button className="icon-btn" aria-label="About this model" onClick={() => openSheet("info")}><IconInfo /></button>
        </div>
      </header>
      {menu && <ViewMenu onClose={(refocus) => { setMenu(false); if (refocus) viewBtn.current?.focus(); }} />}
    </>
  );
}
