import { useState } from "react";

const missing = new Set<string>();

/** Rendered instrument thumbnail. Without a file it stays a plain tile, never a broken image. */
export function Thumb({ id }: { id: string }) {
  const [state, setState] = useState<"wait" | "ok" | "none">(missing.has(id) ? "none" : "wait");
  return (
    <span className="thumb" data-state={state} aria-hidden="true">
      {state !== "none" && (
        <img src={`${import.meta.env.BASE_URL}thumbs/${id}.webp`} width={320} height={240} alt="" decoding="async" draggable={false}
          onLoad={() => setState("ok")} onError={() => { missing.add(id); setState("none"); }} />
      )}
    </span>
  );
}
