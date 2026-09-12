import { useStore } from "../state/store";

export function LoadingAnatomy() {
  const loaded = useStore((s) => s.loaded);
  const progress = useStore((s) => s.progress);
  return (
    <div className={"loading" + (loaded ? " hide" : "")} aria-live="polite">
      <div className="loading-ring">
        <svg viewBox="0 0 64 64" fill="none" stroke="#cfd8e0" strokeWidth="1.4" strokeLinecap="round">
          <path d="M24 10h16v5H24z" opacity="0.9" />
          <path d="M26 15h12l-1.5 30L32 54l-4.5-9z" opacity="0.9" />
          <path d="M27 22h10M27.5 28h9M28 34h8M29 40h6" opacity="0.5" />
          <circle cx="32" cy="32" r="29" strokeDasharray="14 10" opacity="0.35">
            <animateTransform attributeName="transform" type="rotate" from="0 32 32" to="360 32 32" dur="6s" repeatCount="indefinite" />
          </circle>
        </svg>
      </div>
      <div className="loading-text">Loading anatomy</div>
      <div className="loading-bar"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
    </div>
  );
}
