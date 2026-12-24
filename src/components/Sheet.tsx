import { useEffect, useEffectEvent, useRef, type PointerEvent, type ReactNode } from "react";
import { useStore } from "../state/store";
import { useCover } from "./hooks";
import { IconChevron, IconClose } from "./glyphs";

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex="0"]';

interface Props {
  title: string; children: ReactNode;
  /** playing its exit animation */ closing?: boolean;
  /** shown as a back button before the title */ onBack?: () => void; backLabel?: string;
  /** beside the title */ actions?: ReactNode; /** fixed under the content */ footer?: ReactNode;
  /** leaves the model bright behind the sheet */ clear?: boolean;
  /** each page of the sheet keeps its own scroll position */ page?: string;
}

/** Bottom sheet. Closes by backdrop, Escape, the button, or by pulling it down from the header or from the top of its content. */
export function Sheet({ title, children, closing, onBack, backLabel, actions, footer, clear, page = "" }: Props) {
  const box = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null);
  useCover(box, "sheet", !!clear && !closing);
  const close = () => useStore.getState().openSheet(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current!.focus({ preventScroll: true });
    return () => { const el = before && before !== document.body && before.isConnected ? before : document.getElementById("view-button"); el?.focus({ preventScroll: true }); };
  }, []);
  const scrolled = useRef<Record<string, number>>({});
  useEffect(() => { body.current!.scrollTop = scrolled.current[page] ?? 0; }, [page]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (closing) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const l = [...box.current!.querySelectorAll<HTMLElement>(FOCUSABLE)]; if (!l.length) return;
    const i = l.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey ? i <= 0 : i === l.length - 1 || i < 0) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
  });
  useEffect(() => { const f = (e: KeyboardEvent) => onKey(e); document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f); }, []);

  /* pull to close */
  const pull = useRef<{ y: number; t: number; dy: number } | null>(null);
  const move = (y: number) => { const p = pull.current; if (!p) return; p.dy = Math.max(0, y - p.y); box.current!.style.transform = p.dy ? `translateY(${p.dy}px)` : ""; };
  const begin = (y: number, t: number) => { pull.current = { y, t, dy: 0 }; box.current!.style.transition = "none"; };
  const end = (t: number) => {
    const p = pull.current; pull.current = null; if (!p) return;
    const el = box.current!; el.style.transition = "";
    if (p.dy > 110 || (p.dy > 24 && p.dy / Math.max(1, t - p.t) > 0.5)) close(); else el.style.transform = "";
  };
  const down = (e: PointerEvent<HTMLElement>) => { if ((e.target as Element).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); begin(e.clientY, e.timeStamp); };

  const pullBody = useEffectEvent((kind: "start" | "move" | "end", e: TouchEvent) => {
    const y = e.touches[0]?.clientY ?? 0, el = body.current!;
    if (kind === "start") { touch.current = el.scrollTop <= 0 && e.touches.length === 1 && !(e.target as Element).closest(".inst-stage") ? y : null; return; }
    if (kind === "end") { touch.current = null; end(e.timeStamp); return; }
    if (touch.current === null) return;
    if (!pull.current) { if (y - touch.current < 6) { if (y < touch.current) touch.current = null; return; } begin(y, e.timeStamp); }
    if (e.cancelable) e.preventDefault();
    move(y);
  });
  const touch = useRef<number | null>(null);
  useEffect(() => {
    const el = body.current!;
    const s = (e: TouchEvent) => pullBody("start", e), m = (e: TouchEvent) => pullBody("move", e), n = (e: TouchEvent) => pullBody("end", e);
    el.addEventListener("touchstart", s, { passive: true }); el.addEventListener("touchmove", m, { passive: false }); el.addEventListener("touchend", n); el.addEventListener("touchcancel", n);
    return () => { el.removeEventListener("touchstart", s); el.removeEventListener("touchmove", m); el.removeEventListener("touchend", n); el.removeEventListener("touchcancel", n); };
  }, []);

  return (
    <div className="sheet-layer" data-closing={closing || undefined}>
      <div className="sheet-backdrop" data-clear={clear || undefined} onClick={close} />
      <section className="sheet" ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} data-clear={clear || undefined}>
        <header className="sheet-head" onPointerDown={down} onPointerMove={(e) => move(e.clientY)} onPointerUp={(e) => end(e.timeStamp)} onPointerCancel={(e) => end(e.timeStamp)}>
          <span className="sheet-grab" />
          {onBack && <button className="icon-btn sheet-back" aria-label={backLabel} onClick={onBack}><IconChevron dir="left" /></button>}
          <h2>{title}</h2>
          {actions}
          <button className="icon-btn" aria-label="Close" onClick={close}><IconClose /></button>
        </header>
        <div className="sheet-body" ref={body} onScroll={(e) => { scrolled.current[page] = e.currentTarget.scrollTop; }}>{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </section>
    </div>
  );
}
