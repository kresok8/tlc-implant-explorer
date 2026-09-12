import type { ReactNode } from "react";
import { useStore } from "../state/store";

export function BottomSheet({ title, children }: { title: string; children: ReactNode }) {
  const openSheet = useStore((s) => s.openSheet);
  return (
    <>
      <div className="sheet-backdrop" onClick={() => openSheet(null)} />
      <section className="sheet" role="dialog" aria-label={title}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <div className="sheet-title">{title}</div>
          <button className="sheet-close" onClick={() => openSheet(null)}>Close</button>
        </div>
        <div className="sheet-body">{children}</div>
      </section>
    </>
  );
}
