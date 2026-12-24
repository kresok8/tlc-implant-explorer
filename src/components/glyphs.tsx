import type { ReactNode } from "react";
import type { ViewId } from "../data/views";

const Svg = ({ children, size = 22, sw = 1.6 }: { children: ReactNode; size?: number; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
);

export const IconInfo = () => <Svg><circle cx="12" cy="12" r="8.6" /><path d="M12 11.2v5" /><circle cx="12" cy="8" r=".6" fill="currentColor" /></Svg>;
export const IconSound = ({ on }: { on: boolean }) => (
  <Svg><path d="M4 9.8v4.4h2.8L11 17.8V6.2L6.8 9.8H4z" />{on ? <path d="M14.4 9.4a3.8 3.8 0 0 1 0 5.2M17 6.9a7.3 7.3 0 0 1 0 10.2" /> : <path d="M15 9.8l4.4 4.4M19.4 9.8L15 14.2" />}</Svg>
);
export const IconClose = () => <Svg><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></Svg>;
export const IconCheck = () => <Svg size={18} sw={2}><path d="M5 12.6l4.6 4.4L19 7.4" /></Svg>;
export const IconReplay = () => <Svg><path d="M4.4 12a7.6 7.6 0 1 0 2.5-5.6" /><path d="M4.2 4.6v3.9h3.9" /></Svg>;
export const IconPlay = ({ size = 22 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7.5 4.9c0-.8.9-1.3 1.6-.9l11 7.1c.6.4.6 1.3 0 1.7l-11 7.1c-.7.4-1.6 0-1.6-.9V4.9z" /></svg>;
export const IconPause = ({ size = 22 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6" y="4.5" width="4.2" height="15" rx="1" /><rect x="13.8" y="4.5" width="4.2" height="15" rx="1" /></svg>;
export const IconLayers = () => <Svg><path d="M12 4l8.4 4.3L12 12.6 3.6 8.3 12 4z" /><path d="M3.6 12.2L12 16.5l8.4-4.3M3.6 16L12 20.3 20.4 16" /></Svg>;
export const IconDrop = () => <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M6 .8C7.8 3.1 9.8 5.2 9.8 7.4a3.8 3.8 0 0 1-7.6 0C2.2 5.2 4.2 3.1 6 .8z" /></svg>;
const ROT = { left: 90, right: -90, down: 0, up: 180 };
export const IconChevron = ({ dir, size = 22, sw = 1.8 }: { dir: keyof typeof ROT; size?: number; sw?: number }) => (
  <Svg size={size} sw={sw}><path d="M6 9.5l6 6 6-6" transform={`rotate(${ROT[dir]} 12 12)`} /></Svg>
);

/** Orientation cube: the filled face is the side the camera looks at. */
export function IconView({ view }: { view: ViewId | "auto" }) {
  const face = (d: string) => <path d={d} fill="currentColor" stroke="none" />;
  return (
    <Svg sw={1.4}>
      {view === "occlusal" && face("M12 3l7.8 4.5L12 12 4.2 7.5z")}
      {view === "buccal" && face("M4.2 7.5L12 12v9l-7.8-4.5z")}
      {view === "lingual" && face("M19.8 7.5L12 12v9l7.8-4.5z")}
      {view === "section" && face("M8.1 5.25l7.8 4.5v9l-7.8-4.5z")}
      <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" />
      {view !== "section" && view !== "ian" && <path d="M4.2 7.5L12 12l7.8-4.5M12 12v9" />}
      {view === "ian" && <path d="M4.6 14.6c3 2.6 6 1.9 8.2-.2s4.2-3.3 6.6-2.3" stroke="var(--amber)" strokeWidth="2.2" />}
      {view === "clinician" && <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />}
      {view === "auto" && <path d="M10.2 8.9v6.2l5-3.1z" fill="currentColor" stroke="var(--s1)" strokeWidth="2.6" paintOrder="stroke" />}
    </Svg>
  );
}
