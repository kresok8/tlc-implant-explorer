import { lazy, Suspense, useEffect, useState } from "react";
import { useStore } from "./state/store";
import { Header } from "./components/Header";
import { Tools } from "./components/Tools";
import { ViewSelector } from "./components/ViewSelector";
import { SelectionLabel } from "./components/SelectionLabel";
import { ProtocolBar } from "./components/ProtocolBar";
import { AnatomyDrawer } from "./components/AnatomyDrawer";
import { InstrumentDrawer } from "./components/InstrumentDrawer";
import { InfoSheet } from "./components/InfoSheet";
import { Intro } from "./components/Intro";
import { LoadingAnatomy } from "./components/LoadingAnatomy";

const Scene = lazy(() => import("./three/Scene"));

const CAPTURE = new URLSearchParams(location.search).has("capture");

export default function App() {
  const sheet = useStore((s) => s.sheet);
  const introDone = useStore((s) => s.introDone);
  const [hint, setHint] = useState(false);
  useEffect(() => { if (introDone) { setHint(true); const t = setTimeout(() => setHint(false), 5200); return () => clearTimeout(t); } }, [introDone]);

  return (
    <>
      <div className={"app" + (CAPTURE ? " capture" : "")}>
        <div className="viewport"><Suspense fallback={null}><Scene /></Suspense></div>
        <LoadingAnatomy />
        <div className={"ui" + (introDone && !CAPTURE ? "" : " hidden")}>
          <Header />
          <Tools />
          <ViewSelector />
          <SelectionLabel />
          {hint && <div className="hint">Drag to rotate · pinch to zoom · tap anatomy</div>}
          <ProtocolBar />
          {sheet === "anatomy" && <AnatomyDrawer />}
          {sheet === "instruments" && <InstrumentDrawer />}
          {sheet === "info" && <InfoSheet />}
        </div>
        {!CAPTURE && <Intro />}
      </div>
      <div className="desktop-note">Designed for iPhone in portrait. Open on your phone for the full experience.</div>
    </>
  );
}
