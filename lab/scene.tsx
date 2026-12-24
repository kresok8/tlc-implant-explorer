// dev-only: the 3D scene without the interface. window.__pose(step, p, view?) freezes any moment.
import { createRoot } from "react-dom/client";
import Scene from "../src/three/Scene";
import { useStore } from "../src/state/store";
import { rig } from "../src/three/CameraRig";
import { local } from "../src/three/siteFrame";
import { wake } from "../src/three/registry";
document.documentElement.style.setProperty("--panel-h", new URLSearchParams(location.search).get("panel") ?? "230"); document.documentElement.style.setProperty("--top-h", "50");
(window as any).__instant = !new URLSearchParams(location.search).has("live");
createRoot(document.getElementById("r")!).render(<Scene />);
useStore.getState().finishIntro();
Object.assign(window, { __cam: (b: number, u: number, m: number, tb: number, tu: number, tm: number) => { rig.controls!.target.copy(local(tb, tu, tm)); rig.controls!.object.position.copy(local(b, u, m)); rig.controls!.update(); wake(800); return null; }, __pose: (step: number, p: number, view?: string) => { const s = useStore.getState(); if (s.step !== step) s.setStep(step); else s.setView("clinician"); useStore.getState().setScrub(p); useStore.getState().setView((view as never) ?? (useStore.getState().view as never)); if (!view) { s.replay(); useStore.getState().setScrub(p); } return null; } });
