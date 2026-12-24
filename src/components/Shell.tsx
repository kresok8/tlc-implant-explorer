import { useState, type ReactNode } from "react";
import { useStore } from "../state/store";
import { TopBar } from "./TopBar";
import { PlayerPanel } from "./PlayerPanel";
import { SelectionLabel } from "./StageLabels";
import { SheetHost } from "./SheetHost";
import { Intro } from "./Intro";

/** Everything above the 3D scene. `scene` fills the phone column behind it. */
export function Shell({ scene, bare }: { scene: ReactNode; /** scene only, for baking the social preview */ bare?: boolean }) {
  const introDone = useStore((s) => s.introDone), covered = useStore((s) => s.sheet !== null);
  const [hint, setHint] = useState(false);
  return (
    <div className="stage">
      <div className="app">
        <main className="viewport" aria-label="3D model of the lower jaw">{scene}</main>
        {!bare && (
          <>
            <div className="ui" data-ready={introDone} inert={!introDone || covered}>
              <TopBar />
              <SelectionLabel />
              <PlayerPanel hint={hint} />
            </div>
            <SheetHost />
            <Intro onFirstVisit={() => setHint(true)} />
          </>
        )}
        <div className="turn">Turn the phone upright to continue.</div>
      </div>
      <p className="desktop-note">Made for a phone held upright. Open it there for touch controls.</p>
    </div>
  );
}
