import { lazy, Suspense } from "react";
import { useStore } from "../state/store";
import { INSTRUMENTS, INSTRUMENT_GROUPS, instrumentById, type Instrument } from "../data/instruments";
import { PROTOCOL, stepById } from "../data/protocol";
import { click, clink } from "../audio/sound";
import { ErrorBoundary } from "./ErrorBoundary";
import { nb } from "./hooks";
import { IconChevron } from "./glyphs";
import { Sheet } from "./Sheet";
import { Thumb } from "./Thumb";

const InstrumentPreview = lazy(() => import("../three/InstrumentPreview"));

export function InstrumentsSheet({ closing }: { closing?: boolean }) {
  const selected = useStore((s) => s.selectedInstrument), select = useStore((s) => s.selectInstrument);
  const inst = selected ? instrumentById(selected) : undefined;
  return inst ? (
    <Sheet title={inst.name} closing={closing} page={inst.id} onBack={() => { select(null); click(); }} backLabel="All instruments"><Detail inst={inst} /></Sheet>
  ) : (
    <Sheet title="Instruments" closing={closing} page="all"><Grid /></Sheet>
  );
}

function Grid() {
  const step = useStore((s) => s.step), select = useStore((s) => s.selectInstrument);
  const inUse = PROTOCOL[step - 1].instrumentIds;
  return INSTRUMENT_GROUPS.map((g) => (
    <section key={g} className="inst-group" aria-label={g}>
      <h3>{g}</h3>
      <div className="inst-grid">
        {INSTRUMENTS.filter((i) => i.group === g).map((i) => (
          <button key={i.id} className="inst-tile" data-inuse={inUse.includes(i.id) || undefined} onClick={() => { select(i.id); clink(); }}>
            <Thumb id={i.id} /><span className="inst-name">{i.name}</span>{inUse.includes(i.id) && <small>In this step</small>}
          </button>
        ))}
      </div>
    </section>
  ));
}

function Detail({ inst }: { inst: Instrument }) {
  const step = useStore((s) => s.step), setStep = useStore((s) => s.setStep), openSheet = useStore((s) => s.openSheet);
  const still = <Thumb id={inst.id} key={inst.id} />;
  return (
    <div className="inst-detail">
      <div className="inst-stage"><ErrorBoundary key={inst.id} fallback={still}><Suspense fallback={still}><InstrumentPreview id={inst.id} /></Suspense></ErrorBoundary></div>
      <p className="inst-purpose">{nb(inst.purpose)}</p>
      <dl className="spec">{inst.tech.map((t) => <div key={t.label}><dt>{t.label}</dt><dd>{nb(t.value)}</dd></div>)}</dl>
      {inst.manufacturer && <p className="note">Values from Straumann documentation.</p>}
      <h3>Used in</h3>
      {inst.steps.map((n) => (
        <button key={n} className="row" onClick={() => { setStep(n); openSheet(null); click(); }}>
          <span className="row-num">{n}</span><span className="row-text"><span>{stepById(n).title}</span></span>{n === step ? <small className="row-auto">Current step</small> : <IconChevron dir="right" size={18} />}
        </button>
      ))}
    </div>
  );
}
