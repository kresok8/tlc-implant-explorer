import { create } from "zustand";
import { PROTOCOL } from "../data/protocol";
import type { ViewId } from "../data/views";
import { ANATOMY_KEYS, type AnatomyKey } from "../data/anatomy";

export type SheetId = "anatomy" | "instruments" | "info" | null;

export interface Selection {
  title: string;
  sub?: string;
}

interface State {
  step: number;                       // 1-based
  stepPlayId: number;                 // increments to replay the step animation
  view: ViewId;
  visible: Record<AnatomyKey, boolean>;
  opacity: Record<AnatomyKey, number>;
  isolateSafety: boolean;
  isolatedKey: AnatomyKey | null;     // long-press isolate
  sheet: SheetId;
  selectedInstrument: string | null;
  selection: Selection | null;
  sound: boolean;
  introDone: boolean;
  loaded: boolean;
  progress: number;
  focusRequest: number;               // increments to ask camera to refocus on selection point
  focusPoint: [number, number, number] | null;
  autoplay: boolean;
  setAutoplay: (v: boolean) => void;
  setStep: (s: number) => void;
  next: () => void;
  prev: () => void;
  replay: () => void;
  setView: (v: ViewId) => void;
  toggle: (k: AnatomyKey) => void;
  setVisible: (k: AnatomyKey, v: boolean) => void;
  showAll: () => void;
  resetAnatomy: () => void;
  setIsolateSafety: (v: boolean) => void;
  setIsolatedKey: (k: AnatomyKey | null) => void;
  openSheet: (s: SheetId) => void;
  selectInstrument: (id: string | null) => void;
  select: (s: Selection | null) => void;
  setSound: (v: boolean) => void;
  finishIntro: () => void;
  setLoaded: (v: boolean) => void;
  setProgress: (p: number) => void;
  focusOn: (p: [number, number, number]) => void;
}

const allVisible = () => Object.fromEntries(ANATOMY_KEYS.map((k) => [k, true])) as Record<AnatomyKey, boolean>;
const defaultVisible = () => ({ ...allVisible(), maxilla: false });
const fullOpacity = () => Object.fromEntries(ANATOMY_KEYS.map((k) => [k, 1])) as Record<AnatomyKey, number>;

let interacted = false;
if (typeof window !== "undefined") window.addEventListener("pointerdown", () => { interacted = true; }, { once: true, passive: true });
const haptic = () => {
  if (!interacted) return;
  try { if ("vibrate" in navigator) navigator.vibrate(8); } catch { /* unsupported */ }
};

export const useStore = create<State>((set, get) => ({
  step: 1,
  stepPlayId: 0,
  view: "clinician",
  visible: allVisible(),
  opacity: fullOpacity(),
  isolateSafety: false,
  isolatedKey: null,
  sheet: null,
  selectedInstrument: null,
  selection: null,
  sound: false,
  introDone: false,
  loaded: false,
  progress: 0,
  focusRequest: 0,
  focusPoint: null,
  autoplay: false,
  setAutoplay: (v) => set({ autoplay: v }),
  setStep: (s) => {
    const clamped = Math.max(1, Math.min(PROTOCOL.length, s));
    if (clamped === get().step) return;
    haptic();
    const view = PROTOCOL[clamped - 1].cameraView;
    set({ step: clamped, stepPlayId: get().stepPlayId + 1, view, selection: null, isolatedKey: null });
  },
  next: () => get().setStep(get().step + 1),
  prev: () => get().setStep(get().step - 1),
  replay: () => set({ stepPlayId: get().stepPlayId + 1 }),
  setView: (v) => set({ view: v, isolateSafety: v === "ian" ? true : get().isolateSafety && v !== "clinician" ? get().isolateSafety : false }),
  toggle: (k) => set({ visible: { ...get().visible, [k]: !get().visible[k] } }),
  setVisible: (k, v) => set({ visible: { ...get().visible, [k]: v } }),
  showAll: () => set({ visible: allVisible(), opacity: fullOpacity(), isolateSafety: false, isolatedKey: null }),
  resetAnatomy: () => set({ visible: defaultVisible(), opacity: fullOpacity(), isolateSafety: false, isolatedKey: null, view: "clinician" }),
  setIsolateSafety: (v) => set({ isolateSafety: v, isolatedKey: null }),
  setIsolatedKey: (k) => set({ isolatedKey: k, isolateSafety: false }),
  openSheet: (s) => set({ sheet: s }),
  selectInstrument: (id) => set({ selectedInstrument: id }),
  select: (s) => set({ selection: s }),
  setSound: (v) => set({ sound: v }),
  finishIntro: () => set({ introDone: true, visible: defaultVisible() }),
  setLoaded: (v) => set({ loaded: v }),
  setProgress: (p) => set({ progress: p }),
  focusOn: (p) => set({ focusPoint: p, focusRequest: get().focusRequest + 1 }),
}));
