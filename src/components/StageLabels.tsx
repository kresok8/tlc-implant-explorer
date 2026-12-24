import { useEffect, useState } from "react";
import { useStore } from "../state/store";

/** Name of the structure the user tapped. Clears itself so nothing stays over the model. */
export function SelectionLabel() {
  const selection = useStore((s) => s.selection), select = useStore((s) => s.select);
  useEffect(() => {
    if (!selection) return;
    const t = setTimeout(() => select(null), 5000);
    return () => clearTimeout(t);
  }, [selection, select]);
  return (
    <div className="selection" role="status">
      {selection && <div className="selection-chip chip" key={selection.title}><strong>{selection.title}</strong>{selection.sub && <span>{selection.sub}</span>}</div>}
    </div>
  );
}

/** Gesture hint, shown once after the first intro and gone at the first touch. */
export function GestureHint({ show }: { show: boolean }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!show) return;
    const off = () => setOn(false);
    const t = setTimeout(off, 6000);
    window.addEventListener("pointerdown", off, { once: true });
    return () => { clearTimeout(t); window.removeEventListener("pointerdown", off); };
  }, [show]);
  return show && on ? <div className="hint chip" role="status">Drag to rotate, pinch to zoom, tap to identify</div> : null;
}
