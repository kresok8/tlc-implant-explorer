import { Fragment, Suspense, lazy, useMemo } from "react";
import { useStore } from "../state/store";
import { INSTRUMENTS, TYPE_LABEL, instrumentById } from "../data/instruments";
import { PROTOCOL } from "../data/protocol";
import { BottomSheet } from "./BottomSheet";
import { clink } from "../audio/sound";
import { InstrumentGlyph } from "./InstrumentGlyph";

const InstrumentPreview = lazy(() => import("../three/InstrumentPreview"));

export function InstrumentDrawer() {
  const selected = useStore((s) => s.selectedInstrument);
  const select = useStore((s) => s.selectInstrument);
  const step = useStore((s) => s.step);
  const setStep = useStore((s) => s.setStep);
  const openSheet = useStore((s) => s.openSheet);
  const inst = selected ? instrumentById(selected) : null;
  const activeIds = useMemo(() => new Set(PROTOCOL[step - 1].instrumentIds), [step]);

  return (
    <BottomSheet title="Instruments">
      {inst && (
        <div className="inst-detail">
          <div className="inst-preview"><Suspense fallback={null}><InstrumentPreview instrument={inst} /></Suspense></div>
          <div>
            <div className="inst-used">Used in step {inst.steps.map((s) => String(s).padStart(2, "0")).join(" · ")}</div>
            <div className="inst-title">{inst.name}</div>
            <dl className="inst-kv">
              <dt>Type</dt><dd>{TYPE_LABEL[inst.type]}</dd>
              {inst.tech?.map((t) => (<Fragment key={t.label}><dt>{t.label}</dt><dd>{t.value}</dd></Fragment>))}
            </dl>
            <div className="inst-desc">{inst.description}</div>
            {!inst.steps.includes(step) && (
              <button className="inst-jump" onClick={() => { setStep(inst.steps[0]); openSheet(null); }}>Go to step {String(inst.steps[0]).padStart(2, "0")} →</button>
            )}
          </div>
        </div>
      )}
      <div className="inst-grid">
        {INSTRUMENTS.map((i) => (
          <button key={i.id} className={"inst-card" + (selected === i.id ? " on" : "") + (activeIds.has(i.id) ? " active" : "")} onClick={() => { select(i.id); clink(); }}>
            <div className="inst-thumb"><InstrumentGlyph model={i.model} /></div>
            <div className="inst-name">{i.name}</div>
            <div className="inst-meta">{TYPE_LABEL[i.type]} · {i.steps.map((s) => String(s).padStart(2, "0")).join("/")}</div>
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
