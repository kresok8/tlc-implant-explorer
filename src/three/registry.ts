import type * as THREE from "three";
/** meshes that respond to taps and long presses */
export const pickable: THREE.Mesh[] = [];
/** Rendering sleeps when nothing moves. Anything that animates calls wake(). */
let until = 0;
export const wake = (ms = 1200) => { until = Math.max(until, performance.now() + ms); };
export const isAwake = () => performance.now() < until;
/** dev captures: jump instead of easing */
export const instant = () => import.meta.env.DEV && (globalThis as unknown as { __instant?: boolean }).__instant === true;
