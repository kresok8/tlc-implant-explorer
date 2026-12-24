import { useEffect, useState } from "react";
import { useStore, type SheetId } from "../state/store";
import { AnatomySheet } from "./AnatomySheet";
import { InstrumentsSheet } from "./InstrumentsSheet";
import { StepsSheet } from "./StepsSheet";
import { InfoSheet } from "./InfoSheet";

const SHEETS = { anatomy: AnatomySheet, instruments: InstrumentsSheet, steps: StepsSheet, info: InfoSheet };

/** Keeps the last sheet mounted for the length of its exit animation. */
export function SheetHost() {
  const sheet = useStore((s) => s.sheet);
  const [last, setLast] = useState<SheetId>(null);
  if (sheet && sheet !== last) setLast(sheet);
  useEffect(() => { if (sheet) return; const t = setTimeout(() => setLast(null), 200); return () => clearTimeout(t); }, [sheet]);
  const id = sheet ?? last;
  if (!id) return null;
  const S = SHEETS[id];
  return <S key={id} closing={!sheet} />;
}
