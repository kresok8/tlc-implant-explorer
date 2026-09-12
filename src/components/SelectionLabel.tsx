import { useStore } from "../state/store";

export function SelectionLabel() {
  const sel = useStore((s) => s.selection);
  if (!sel) return null;
  return (
    <div className="label" key={sel.title + (sel.sub ?? "")}>
      <div className="label-title">{sel.title}</div>
      {sel.sub && <div className="label-sub">{sel.sub}</div>}
    </div>
  );
}
