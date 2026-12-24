import { create } from "zustand";
import { PROTOCOL } from "../data/protocol";
import type { ViewId } from "../data/views";
import { ANATOMY_KEYS, type AnatomyKey } from "../data/anatomy";

export type SheetId = "anatomy" | "instruments" | "info" | "steps" | null;
export interface Selection { title: string; sub?: string }

interface State {
  /** 1-based protocol step */ step: number;
  /** increments to restart the step animation */ stepPlayId: number;
  /** run through all steps automatically */ autoplay: boolean;
  /** 0..1 freezes the step animation at that point (user scrubbing); null = running */ scrub: number | null;
  view: ViewId;
  visible: Record<AnatomyKey, boolean>;
  /** nerves the user switched on or off by hand; otherwise they follow the step */ nerveOverride: Partial<Record<AnatomyKey, boolean>>;
  isolateSafety: boolean; isolatedKey: AnatomyKey | null;
  sheet: SheetId; selectedInstrument: string | null; selection: Selection | null;
  sound: boolean; introDone: boolean; loaded: boolean; progress: number;
  /** bottom panel reduced to the timeline */ compact: boolean;
  focusRequest: number; focusPoint: [number, number, number] | null;
  setStep: (s: number) => void; next: () => void; prev: () => void; replay: () => void; setAutoplay: (v: boolean) => void; setScrub: (p: number | null) => void;
  setView: (v: ViewId) => void; toggle: (k: AnatomyKey) => void; showAll: () => void; resetAnatomy: () => void; setIsolateSafety: (v: boolean) => void; setIsolatedKey: (k: AnatomyKey | null) => void;
  openSheet: (s: SheetId) => void; selectInstrument: (id: string | null) => void; select: (s: Selection | null) => void; setSound: (v: boolean) => void; setCompact: (v: boolean) => void;
  finishIntro: () => void; setLoaded: (v: boolean) => void; setProgress: (p: number) => void; focusOn: (p: [number, number, number]) => void;
}

const NERVES: AnatomyKey[] = ["lingualNerve", "mentalNerve", "buccalNerve"];
export const isNerve = (k: AnatomyKey) => NERVES.includes(k);
const defaults = () => ({ ...Object.fromEntries(ANATOMY_KEYS.map((k) => [k, true])), maxilla: false }) as Record<AnatomyKey, boolean>;

let interacted = false;
if (typeof window !== "undefined") window.addEventListener("pointerdown", () => { interacted = true; }, { once: true, passive: true });
const haptic = () => { if (interacted) try { navigator.vibrate?.(8); } catch { /* unsupported */ } };

export const useStore = create<State>((set, get) => ({
  step: 1, stepPlayId: 0, autoplay: false, scrub: null, view: "overview", visible: defaults(), nerveOverride: {}, isolateSafety: false, isolatedKey: null,
  sheet: null, selectedInstrument: null, selection: null, sound: false, introDone: false, loaded: false, progress: 0, compact: false, focusRequest: 0, focusPoint: null,
  setStep: (s) => {
    const step = Math.max(1, Math.min(PROTOCOL.length, s)); if (step === get().step) return; haptic();
    set({ step, stepPlayId: get().stepPlayId + 1, scrub: null, view: PROTOCOL[step - 1].cameraView, selection: null, isolatedKey: null, isolateSafety: false });
  },
  next: () => get().setStep(get().step + 1), prev: () => get().setStep(get().step - 1),
  replay: () => set({ stepPlayId: get().stepPlayId + 1, scrub: null, view: PROTOCOL[get().step - 1].cameraView }),
  setAutoplay: (autoplay) => set({ autoplay, scrub: null }), setScrub: (scrub) => set({ scrub, ...(scrub === null ? {} : { autoplay: false }) }),
  setView: (view) => set({ view }),
  toggle: (k) => { const vis = isVisible(get(), k); if (isNerve(k)) set({ nerveOverride: { ...get().nerveOverride, [k]: !vis } }); else set({ visible: { ...get().visible, [k]: !vis } }); },
  showAll: () => set({ visible: Object.fromEntries(ANATOMY_KEYS.map((k) => [k, true])) as Record<AnatomyKey, boolean>, nerveOverride: Object.fromEntries(NERVES.map((k) => [k, true])), isolateSafety: false, isolatedKey: null }),
  resetAnatomy: () => set({ visible: defaults(), nerveOverride: {}, isolateSafety: false, isolatedKey: null, view: PROTOCOL[get().step - 1].cameraView }),
  setIsolateSafety: (v) => set({ isolateSafety: v, isolatedKey: null }), setIsolatedKey: (k) => set({ isolatedKey: k, isolateSafety: false }),
  openSheet: (sheet) => set({ sheet }), selectInstrument: (id) => set({ selectedInstrument: id }), select: (selection) => set({ selection }), setSound: (sound) => set({ sound }), setCompact: (compact) => set({ compact }),
  finishIntro: () => set({ introDone: true, view: PROTOCOL[get().step - 1].cameraView, stepPlayId: get().stepPlayId + 1 }),
  setLoaded: (loaded) => set({ loaded }), setProgress: (progress) => set({ progress }), focusOn: (p) => set({ focusPoint: p, focusRequest: get().focusRequest + 1 }),
}));

/** Effective visibility: nerves follow the current step unless the user decided otherwise. */
export function isVisible(s: Pick<State, "visible" | "nerveOverride" | "step">, k: AnatomyKey) {
  if (!isNerve(k)) return s.visible[k];
  return s.nerveOverride[k] ?? PROTOCOL[s.step - 1].focus.includes(k);
}

/** Per-frame values written by the scene and read by the HUD without React renders. */
export const live = { /** 0..1 */ p: 0, /** rpm, 0 = off */ rpm: 0, /** mm below the crest, null = no drill in bone */ depth: null as number | null, /** mm from drill tip or implant apex to the canal */ canal: null as number | null, /** Ncm shown on the ratchet, null = none */ torque: null as number | null, irrigation: false };
