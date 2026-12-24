import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { live, useStore } from "../state/store";
import { PROTOCOL, type SurgicalState } from "../data/protocol";
import { BUCCAL, MESIAL, OCCLUSAL, SITE, SITE_QUAT, UP, canalAtDepth, canalAtImplantDepth, incisionAt, gingivaTop, local, point } from "./siteFrame";
import { bedProfile, bedWallMaterial, U } from "./tissue";
import { latheGeometry, mat, tube } from "./kit";
import { CAP, PROFILE, TLC, buildAlignmentPin, buildDriverHandpiece, buildDriverRatchet, buildHealingCap, buildImplant, buildProfileDrill, buildRatchet, buildScrewdriver, buildVeloDrill } from "./instruments/rotary";
import { buildElevator, buildRetractor, buildScalpel, buildSuction } from "./instruments/hand";
import { buildForceps, buildNeedleHolder, buildScissors, buildSutureNeedle } from "./instruments/suturing";
import { buildHandpiece } from "./instruments/power";
import { buildSyringe } from "./instruments/injection";
import { pickable, wake } from "./registry";
import { clink, startMotor, stopMotor } from "../audio/sound";

const V3 = THREE.Vector3; const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a)); const ez = (x: number) => x * x * (3 - 2 * x); const es = (p: number, a: number, b: number) => ez(seg(p, a, b)); const mix = THREE.MathUtils.lerp;
/** piecewise track of site-frame keyframes [p, buccal, up, mesial] with eased segments */
function track(p: number, keys: [number, number, number, number][], out = new V3()) {
  let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], k = es(p, a[0], b[0]); return local(mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k), out);
}
const M4 = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3();
/** tool axis (+Y, tip to handle) along `axis`; local +Z as close as possible to `face` */
function aim(o: THREE.Object3D, axis: THREE.Vector3, face: THREE.Vector3) { Y.copy(axis).normalize(); X.crossVectors(Y, face).normalize(); Z.crossVectors(X, Y).normalize(); o.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, Z)); }
const dir = (b: number, u: number, m: number) => local(b, u, m).normalize();

const FULL = 10, TIP = 0.5;                                   // depth mark reached, and point overrun
const ORDER: SurgicalState[] = ["ianb", "buccal", "incision", "flap", "pilot", "pin", "d32", "d37", "profile", "implant", "healing", "closed", "sutured", "final"];
const after = (s: SurgicalState, x: SurgicalState) => ORDER.indexOf(s) > ORDER.indexOf(x);

/** suture positions along the incision: mesial and distal to the cap */
const STITCH = [4.45, -4.25];

export function Surgery() {
  const root = useRef<THREE.Group>(null!);
  const S = useMemo(() => {
    const mk = (o: THREE.Group, shadow = true) => { o.visible = false; if (shadow) o.traverse((m) => { if (m instanceof THREE.Mesh && !(m.material as THREE.Material).transparent) m.castShadow = true; }); return o; };
    /** rotary assembly: spinning part plus the contra-angle; origin = tip */
    const asm = (tool: THREE.Group, chuck: number, spinWith: THREE.Object3D[] = []) => { const g = new THREE.Group(), hp = buildHandpiece(); hp.position.y = chuck; hp.rotation.y = -0.32; g.add(tool, hp); g.quaternion.copy(SITE_QUAT); g.userData = { spin: [tool, ...spinWith], hp, chuck }; return mk(g); };
    const T = {
      d22: asm(buildVeloDrill(2.2), 22), d32: asm(buildVeloDrill(3.2), 22), d37: asm(buildVeloDrill(3.7), 22), prof: asm(buildProfileDrill(), 13.6), pin: mk(buildAlignmentPin()),
      syringe: mk(buildSyringe()), scalpel: mk(buildScalpel()), elevator: mk(buildElevator()), retractor: mk(buildRetractor()), suction: mk(buildSuction()), forceps: mk(buildForceps()), holder: mk(buildNeedleHolder()), scissors: mk(buildScissors(0)), needle: mk(buildSutureNeedle()),
    };
    T.pin.quaternion.copy(SITE_QUAT);
    // implant (origin = SLActive margin); driver sits on the flat top
    const implant = buildImplant(); implant.quaternion.copy(SITE_QUAT); mk(implant); implant.userData.key = "implant";
    const cap = buildHealingCap(); cap.quaternion.copy(SITE_QUAT); mk(cap);
    for (const [o, key] of [[implant, "implant"], [cap, "healing_cap"]] as const) o.traverse((m) => { if (m instanceof THREE.Mesh) { m.userData = { key, anatomy: "implant" }; m.receiveShadow = true; } });
    const dh = asm(buildDriverHandpiece(), 9.4); const dr = new THREE.Group(); { const d = buildDriverRatchet(), r = buildRatchet(); r.position.y = d.userData.headY as number; dr.add(d, r); dr.userData = { driver: d, ratchet: r }; dr.quaternion.copy(SITE_QUAT); mk(dr); }
    const sd = buildScrewdriver(); sd.quaternion.copy(SITE_QUAT); mk(sd);
    // bed wall, deposit of anaesthetic, sutures, spray, measurement
    const wall = new THREE.Mesh(new THREE.BufferGeometry(), bedWallMaterial()); wall.quaternion.copy(SITE_QUAT); wall.visible = false; wall.receiveShadow = true;
    const depot = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.MeshPhysicalMaterial({ color: "#dfeef2", transparent: true, opacity: 0.4, roughness: 0.15, depthWrite: false, clearcoat: 1 })); depot.visible = false; depot.renderOrder = 12;
    const blue = new THREE.MeshPhysicalMaterial({ color: "#27408f", roughness: 0.35, clearcoat: 0.6 });
    const stitches = STITCH.map((m, i) => {
      const s = i ? -1 : 1, top = (b: number, d = 0.1) => gingivaTop(b, m) + d; const g = new THREE.Group(); const R = 0.085;
      const through = [local(2.55, top(2.55, 0.02), m), local(2.2, top(2.2) - 0.9, m + 0.08 * s), local(1.1, top(1) - 1.35, m + 0.1 * s), local(-0.2, top(0) - 1.45, m + 0.1 * s), local(-1.4, top(-1.4) - 1.2, m + 0.08 * s), local(-2.35, top(-2.35) - 0.5, m), local(-2.55, top(-2.55, 0.03), m)];
      const over = [local(-2.55, top(-2.55, 0.03), m), local(-1.7, top(-1.7, 0.11), m - 0.06 * s), local(-0.4, top(-0.4, 0.13), m - 0.12 * s), local(1.0, top(1, 0.14), m - 0.1 * s), local(1.75, top(1.75, 0.2), m)], back = [local(1.75, top(1.75, 0.2), m), local(2.2, top(2.2, 0.1), m), local(2.55, top(2.55, 0.02), m)];
      const loop = tube(through, R, blue, 40, 8), bridge = tube(over, R, blue, 40, 8), close = tube(back, R, blue, 16, 8); g.add(loop, bridge, close);
      const kc = local(1.75, top(1.75, 0.24), m); const knot = new THREE.Group(); for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.19 - k * 0.02, 0.082, 8, 18), blue); t.position.copy(kc).addScaledVector(UP, k * 0.1); t.quaternion.copy(SITE_QUAT); t.rotateX(Math.PI / 2 + (k % 2 ? 0.45 : -0.35)); knot.add(t); } g.add(knot);
      const tail = (db: number, dm: number, h: number) => tube([kc.clone().addScaledVector(UP, 0.12), kc.clone().addScaledVector(BUCCAL, db * 0.4).addScaledVector(MESIAL, dm * 0.4).addScaledVector(UP, h), local(1.75 + db, top(Math.min(7, 1.75 + db), 0.5 + h * 0.4), m + dm)], (t) => R * (1 - t * 0.1), blue, 18, 8);
      const tails = [tail(1.9, 0.9 * s, 0.7), tail(0.5, 2.0 * s, 0.9)]; g.add(...tails); g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; }); g.visible = false; g.userData = { loop, bridge, close, knot, tails, kc }; return g;
    });
    const strand = new THREE.Mesh(new THREE.BufferGeometry(), blue); strand.visible = false; strand.frustumCulled = false;
    const N = 200, pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3).fill(-9999), 3)); const cv = document.createElement("canvas"); cv.width = cv.height = 32; const c = cv.getContext("2d")!; const gr = c.createRadialGradient(13, 12, 0, 16, 16, 15); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(225,240,250,.55)"); gr.addColorStop(1, "rgba(200,225,240,0)"); c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
    const spray = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), color: "#e4f2fa", size: 0.62, transparent: true, opacity: 0.75, depthWrite: false })); spray.frustumCulled = false; spray.visible = false; spray.renderOrder = 13; spray.userData = { v: new Float32Array(N * 3), life: new Float32Array(N) };
    const jet = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: "#d8ebf5", transparent: true, opacity: 0.42, roughness: 0.05, clearcoat: 1, depthWrite: false })); jet.visible = false; jet.renderOrder = 12; jet.frustumCulled = false;
    const measure = new THREE.Group(); { const a = point(SITE.clearance.apex), b = point(SITE.clearance.canal), m = new THREE.MeshBasicMaterial({ color: "#ffd76a", depthTest: false, transparent: true }); const d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize()); const bar = (y: number, r: number, h: number) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), m); x.position.copy(a).addScaledVector(d, y); x.quaternion.copy(q); x.renderOrder = 30; return x; }; measure.add(bar(0.5, 0.09, L), bar(0, 0.55, 0.07), bar(1, 0.55, 0.07));
      const cv2 = document.createElement("canvas"); cv2.width = 384; cv2.height = 144; const t = cv2.getContext("2d")!; t.fillStyle = "rgba(10,13,17,.86)"; t.beginPath(); t.roundRect(4, 4, 376, 136, 34); t.fill(); t.fillStyle = "#ffd76a"; t.font = "600 78px -apple-system,'SF Pro Display','Helvetica Neue',Arial"; t.textAlign = "center"; t.textBaseline = "middle"; t.fillText(`${SITE.metrics.apexToCanal.toFixed(1)} mm`, 192, 76); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv2), depthTest: false, transparent: true })); sp.scale.set(8, 3, 1); sp.position.copy(a).addScaledVector(d, 0.5).addScaledVector(MESIAL, 6.6).addScaledVector(BUCCAL, 2); sp.renderOrder = 31; measure.add(sp); measure.visible = false; }
    return { ...T, implant, cap, dh, dr, sd, wall, depot, stitches, strand, spray, jet, measure };
  }, []);

  useEffect(() => {
    const r = root.current, all: THREE.Object3D[] = []; for (const v of Object.values(S)) for (const o of Array.isArray(v) ? v : [v]) { r.add(o); all.push(o); }
    const picks: THREE.Mesh[] = []; for (const o of [S.implant, S.cap]) o.traverse((m) => { if (m instanceof THREE.Mesh) picks.push(m); }); pickable.push(...picks); return () => { all.forEach((o) => r.remove(o)); for (const m of picks) { const i = pickable.indexOf(m); if (i >= 0) pickable.splice(i, 1); } };
  }, [S]);

  const T = useRef({ play: -1, t0: 0, adv: false, clink: false, bedKey: "", motor: 0, last: 0 });
  useFrame((_, dt0) => {
    const st = useStore.getState(), step = PROTOCOL[st.step - 1], s = step.surgicalState, c = T.current, now = performance.now(), dt = Math.min(dt0, 0.05);
    if (c.play !== st.stepPlayId) { c.play = st.stepPlayId; c.t0 = now; c.adv = false; c.clink = false; }
    if (!st.introDone) c.t0 = now;
    if (st.scrub !== null) c.t0 = now - st.scrub * step.duration * 1000;                       // resume from where the user let go
    const sec = (now - c.t0) / 1000, p = st.scrub ?? clamp01(sec / step.duration), wob = now * 0.001; const running = st.introDone && st.scrub === null && p < 1; live.p = p; if (running || st.autoplay) wake(400);
    if (st.autoplay && !c.adv && sec > step.duration + 1.0) { c.adv = true; if (st.step < PROTOCOL.length) st.next(); else st.setAutoplay(false); }

    const tools = [S.d22, S.d32, S.d37, S.prof, S.pin, S.syringe, S.scalpel, S.elevator, S.retractor, S.suction, S.forceps, S.holder, S.scissors, S.needle, S.dh, S.dr, S.sd]; for (const o of tools) o.visible = false;
    S.depot.visible = false; S.strand.visible = false; S.jet.visible = false; S.measure.visible = false; live.rpm = 0; live.depth = null; live.canal = null; live.torque = null; live.irrigation = false;
    let spraySrc: { from: THREE.Vector3; to: THREE.Vector3 } | null = null, rpm = 0;
    const show = (o: THREE.Object3D) => { o.visible = st.introDone; return o; };

    /* ---- state left behind by the previous steps ---- */
    const done = (x: SurgicalState) => after(s, x);
    const hole = U.uHole.value, old = U.uOld.value, prof = U.uProf.value; hole.set(0, 0, 0, 0); old.set(0, 0, 0, 0); prof.x = 0; const D = FULL + TIP;
    if (done("d37")) old.set(1.85, 1.8, D, 0); else if (done("d32")) old.set(1.6, 1.5, D, 0); else if (done("pilot")) old.set(1.1, 1.1, D, 0); if (done("profile")) prof.x = PROFILE.head;
    let openB = done("flap") && !done("healing") ? 1 : 0, openL = openB, spread = done("healing") ? 1 : 0, cut = done("incision") ? 1 : 0, cutTo = 99, bleed = openB * 0.75;
    let implant = done("implant"), cap = done("healing"); S.implant.position.set(0, 0, 0); S.implant.rotation.set(0, 0, 0); S.implant.quaternion.copy(SITE_QUAT); S.cap.position.set(0, 0, 0);
    const stitchK = [done("sutured") ? 1 : 0, done("sutured") ? 1 : 0];

    /* ---- a drill pass: enter from the mouth opening, align, drill in short strokes, hold, withdraw ---- */
    const drill = (o: THREE.Group, speed: number, target: number, tipOver: number, apply: (depth: number) => void) => {
      show(o); const pecks = 3, a = 0.3, b = 0.76; let y: number, reached = 0;
      if (p < a) { track(p, [[0, 26, 40, 34], [0.17, 5, 14, 4], [0.26, 0, 2.2, 0], [a, 0, tipOver > 0 ? 0.15 : 0.4, 0]], o.position); }
      else if (p < b) { const k = seg(p, a, b) * pecks, i = Math.min(pecks - 1, Math.floor(k)), f = k - i; const from = (i / pecks) * target, to = ((i + 1) / pecks) * target; const down = es(f, 0, 0.7), up = i < pecks - 1 ? es(f, 0.72, 0.86) * (1 - es(f, 0.86, 1)) : 0; y = mix(from, to, down) - up * Math.min(to * 0.75, 4); reached = Math.max(from, mix(from, to, down)); local(0, -y - tipOver * clamp01(y / 0.6), 0, o.position); live.depth = y; }
      else { reached = target; const k = seg(p, 0.86, 1); if (k <= 0) { local(0, -target - tipOver, 0, o.position); live.depth = target; } else track(k, [[0, 0, -target - tipOver, 0], [0.5, 0, 5, 0], [1, 15, 26, 22]], o.position); }
      if (reached > 0) apply(reached + tipOver); rpm = p > 0.2 && p < 0.92 ? speed : 0; const w = dt * (speed > 500 ? 30 : 15); if (rpm && st.scrub === null) for (const x of o.userData.spin as THREE.Object3D[]) x.rotation.y -= w;
      live.rpm = rpm; if (live.depth !== null) live.canal = canalAtDepth(live.depth + tipOver); if (p > 0.27 && p < 0.88) { const hp = o.userData.hp as THREE.Object3D; o.updateMatrixWorld(true); const n = hp.localToWorld((hp.userData.nozzle as THREE.Vector3).clone()); const bore = local(0, 0.6, 0); spraySrc = { from: n, to: o.position.clone().addScaledVector(UP, Math.max(1.5, 3 - (o.position.dot(UP)))).lerp(bore, 0.55) }; live.irrigation = true; }
    };

    switch (s) {
      case "ianb": {
        show(S.syringe); const tgt = point(SITE.ianBlock.contact), ax = point(SITE.ianBlock.dir).negate().normalize(); aim(S.syringe, ax, new V3(...(SITE.needleBone.ianb as [number, number, number])));   // bevel towards bone
        const back = p < 0.14 ? 27 : p < 0.46 ? mix(27, 0, es(p, 0.14, 0.46)) : p < 0.54 ? 0 : p < 0.92 ? es(p, 0.54, 0.6) * 1.1 : mix(1.1, 34, es(p, 0.92, 1)); S.syringe.position.copy(tgt).addScaledVector(ax, back + (p < 0.14 ? mix(26, 0, es(p, 0, 0.13)) : 0));
        S.syringe.userData.setAspirating(es(p, 0.62, 0.65) * (1 - es(p, 0.67, 0.7))); const inj = seg(p, 0.7, 0.9); S.syringe.userData.setInjected(1.5 * inj);
        if (inj > 0) { S.depot.visible = st.introDone; S.depot.position.copy(tgt).addScaledVector(ax, 1.2); const r = 5.2 * Math.cbrt(inj); S.depot.scale.set(r * 0.62, r, r); (S.depot.material as THREE.MeshPhysicalMaterial).opacity = 0.34 * (1 - es(p, 0.93, 1) * 0.6); } break;
      }
      case "buccal": {
        show(S.syringe); const e = point(SITE.longBuccalEntry), ax = new V3(-0.34, 0.1, 1).normalize(); aim(S.syringe, ax, new V3(...(SITE.needleBone.buccal as [number, number, number]))); const back = p < 0.22 ? mix(40, 7, es(p, 0, 0.18)) : p < 0.45 ? mix(7, -3.2, es(p, 0.22, 0.44)) : p < 0.86 ? -3.2 : mix(-3.2, 40, es(p, 0.86, 1)); S.syringe.position.copy(e).addScaledVector(ax, back);
        S.syringe.userData.setAspirating(es(p, 0.46, 0.49) * (1 - es(p, 0.52, 0.55))); const inj = seg(p, 0.56, 0.84); S.syringe.userData.setInjected(1.5 + 0.3 * inj); if (inj > 0) { S.depot.visible = st.introDone; S.depot.position.copy(e).addScaledVector(ax, -2.6); S.depot.scale.setScalar(2.6 * Math.cbrt(inj)); (S.depot.material as THREE.MeshPhysicalMaterial).opacity = 0.34 * (1 - es(p, 0.88, 1) * 0.6); } break;
      }
      case "incision": {
        // sulcus of 47, along the crest, sulcus of 45: the tip follows the measured path, the handle leans buccally past the crowns
        show(S.scalpel); const m = mix(-8.4, 8.6, es(p, 0.16, 0.86)), [sb, iu] = incisionAt(m), lean = 0.34 + 0.6 * es(m, 2, 7) + 0.3 * es(-m, 5, 8); aim(S.scalpel, dir(lean, 0.86, 0.72 - 0.75 * es(m, 0, 7)), BUCCAL.clone().negate());
        const ib = sb - (lean / 0.86) * 1.75 * (1 - es(Math.abs(m), 3.4, 5.2));   // a leaning blade still enters the mucosa on the crestal line
        if (p < 0.16) { const [b0, u0] = incisionAt(-8.4); track(p, [[0, 22, 30, 20], [0.11, b0 + 2.5, u0 + 6, -8.4], [0.16, b0, u0, -8.4]], S.scalpel.position); } else if (p < 0.88) local(ib, iu, m, S.scalpel.position); else track(p, [[0.88, ib, iu, 8.6], [0.92, ib + 2.5, iu + 6, 8.8], [1, 22, 30, 28]], S.scalpel.position);
        cut = p > 0.15 ? 1 : 0; cutTo = p > 0.16 ? Math.min(m, 7.2) + 0.25 : -99; show(S.suction); aim(S.suction, dir(-0.35, 0.9, 0.3), dir(-1, 0.1, 0.35)); track(p, [[0, -22, 26, 22], [0.14, -6.3, 1.4, -5.2], [0.8, -6.3, 1.0, 3.4], [1, -26, 28, 22]], S.suction.position); break;
      }
      case "flap": {
        const kb = es(p, 0.15, 0.55), kl = es(p, 0.58, 0.84); openB = kb; openL = kl; bleed = 0.75 * Math.max(kb, kl); show(S.elevator);
        if (p < 0.57) { aim(S.elevator, dir(-0.3, 0.86, 0.62), BUCCAL.clone().negate()); const sweep = Math.sin(kb * Math.PI * 3) * 3.4; track(p, [[0, -14, 34, 26], [0.13, 0.3, 2.0, 5.4], [0.2, 2.4, 0.4, 4.6], [0.55, 8.2, -4.8, 0]], S.elevator.position); S.elevator.position.addScaledVector(MESIAL, sweep * (p > 0.15 ? 1 : 0)); }
        else { aim(S.elevator, dir(0.42, 0.86, 0.62), BUCCAL); const sweep = Math.sin(kl * Math.PI * 2) * 2.6; track(p, [[0.57, 8.2, -4.8, 0], [0.64, 0, 2.2, 3.4], [0.84, -5.3, -2.6, 0], [1, -4, 36, 30]], S.elevator.position); S.elevator.position.addScaledVector(MESIAL, p < 0.85 ? sweep : 0); }
        show(S.retractor); aim(S.retractor, dir(0.86, 0.5, 0.42), dir(-0.6, 0.75, 0)); const rk = es(p, 0.3, 0.55); local(mix(34, 17.5, rk), mix(20, -1.5, rk), mix(16, 1, rk), S.retractor.position); break;
      }
      case "pilot": drill(S.d22, 800, FULL, TIP, (d) => hole.set(1.1, 1.1, d, 0)); break;
      case "d32": drill(S.d32, 800, FULL, TIP, (d) => hole.set(1.6, 1.5, d, 0)); break;
      case "d37": drill(S.d37, 800, FULL, TIP, (d) => hole.set(1.85, 1.8, d, 0)); break;
      case "profile": drill(S.prof, 300, PROFILE.head, 0, (d) => { prof.x = d; }); live.canal = null; break;
      case "pin": { show(S.pin); if (p < 0.5) track(p, [[0, 18, 34, 24], [0.2, 0, 13, 0], [0.5, 0, -FULL, 0]], S.pin.position); else local(0, -FULL, 0, S.pin.position); if (p > 0.45) live.depth = FULL; break; }
      case "implant": {
        const I = S.implant, stop = 1.5; let h: number;                                     // h = margin height above the crest
        if (p < 0.18) { track(p, [[0, 24, 38, 32], [0.12, 0, 15, 0], [0.18, 0, 9.4, 0]], I.position); h = 9.4; } else if (p < 0.64) { h = mix(9.4, stop, seg(p, 0.18, 0.64)); local(0, h, 0, I.position); } else { const q = seg(p, 0.7, 0.86) * 5, n = Math.floor(q), f = Math.min(1, (q - n) / 0.6); h = stop * (1 - (n + ez(f)) / 5); h = Math.max(0, h); local(0, h, 0, I.position); }
        implant = st.introDone; const ang = -((9.4 - h) / TLC.lead) * Math.PI * 2; I.rotateY(ang); prof.x = PROFILE.head;
        if (p < 0.7) { show(S.dh); const lift = es(p, 0.65, 0.7); S.dh.position.copy(I.position).addScaledVector(UP, TLC.top + lift * 26).addScaledVector(MESIAL, lift * 26).addScaledVector(BUCCAL, lift * 18); (S.dh.userData.spin as THREE.Object3D[])[0].rotation.y = ang; rpm = p > 0.18 && p < 0.64 ? 15 : 0; live.rpm = rpm; live.depth = FULL - h > 0 && h < FULL ? FULL - h : null; }
        else { show(S.dr); const inK = es(p, 0.66, 0.7), out = es(p, 0.9, 1); S.dr.position.copy(I.position).addScaledVector(UP, TLC.top + (1 - inK) * 20 + out * 30).addScaledVector(MESIAL, out * 26).addScaledVector(BUCCAL, out * 20); S.dr.userData.driver.rotation.y = ang; const q = seg(p, 0.7, 0.86) * 5, f = q - Math.floor(q); const arc = p < 0.86 ? (f < 0.6 ? ez(f / 0.6) : 1 - ez((f - 0.6) / 0.4)) : 0; S.dr.userData.ratchet.rotation.y = 0.42 - arc * 1.05; live.depth = FULL - h; }
        live.canal = live.depth !== null ? canalAtImplantDepth(live.depth) : null; break;
      }
      case "healing": {
        const rise = p < 0.18 ? 40 : p < 0.46 ? mix(14, 1.6, es(p, 0.18, 0.44)) : p < 0.8 ? mix(1.6, 0, seg(p, 0.46, 0.78)) : 0; cap = st.introDone; const turn = -((1.6 - Math.min(1.6, rise)) / 0.4) * Math.PI * 2;
        if (p < 0.18) track(p, [[0, 20, 40, 26], [0.18, 0, 14, 0]], S.cap.position); else local(0, rise, 0, S.cap.position); S.cap.quaternion.copy(SITE_QUAT); S.cap.rotateY(turn); show(S.sd); const lift = es(p, 0.84, 1); S.sd.position.copy(S.cap.position).addScaledVector(UP, CAP.top - 1.25 + lift * 34).addScaledVector(BUCCAL, lift * 16).addScaledVector(MESIAL, lift * 14); S.sd.quaternion.copy(SITE_QUAT); S.sd.rotateY(turn); break;
      }
      case "closed": {
        const kb = es(p, 0.36, 0.74), kl = es(p, 0.34, 0.62); openB = 1 - kb; openL = 1 - kl; spread = es(p, 0.34, 0.66); bleed = 0.75 * (1 - kb); cut = 1;
        if (p < 0.34) { show(S.suction); aim(S.suction, dir(-0.35, 0.9, 0.3), dir(-1, 0.1, 0.35)); track(p, [[0, -24, 26, 20], [0.08, -7.4, 2.4, -3.6], [0.28, -7.4, 2.4, -3.6], [0.34, -26, 28, 24]], S.suction.position); if (p > 0.06 && p < 0.3) { spraySrc = { from: local(15, 19, 13), to: local(2.2 + Math.sin(wob * 2) * 2, 1.5, Math.cos(wob * 1.7) * 3) }; live.irrigation = true; } }
        else { show(S.forceps); S.forceps.userData.setClosed(0.9 * (1 - es(p, 0.78, 0.84))); aim(S.forceps, dir(0.5, 0.86, 0.34), MESIAL); const a = -1.66 * openB; const rb = 0.5 - 8.2, ru = 2.1 + 6.6, cs = Math.cos(a), sn = Math.sin(a); const b = 8.2 + rb * cs - ru * sn, u = -6.6 + rb * sn + ru * cs; local(b, u + 0.1, 0.4, S.forceps.position); if (p > 0.8) S.forceps.position.addScaledVector(UP, es(p, 0.8, 1) * 34).addScaledVector(BUCCAL, es(p, 0.8, 1) * 22); } break;
      }
      case "sutured": {
        cut = 1; const windows = [[0.02, 0.46], [0.47, 0.84]]; const ud = S.needle.userData, arc = ud.arc as (t: number) => THREE.Vector3; const a0 = arc(0), a1 = arc(0.5), a2 = arc(1); const cL = circleCentre(a0, a1, a2), nL = new V3().crossVectors(a0.clone().sub(cL), a1.clone().sub(cL)).normalize(), R = a0.distanceTo(cL);
        windows.forEach(([w0, w1], i) => {
          const k = seg(p, w0, w1); stitchK[i] = es(k, 0.42, 1) > 0 ? k : 0; if (k <= 0 || k >= 1) return; const m = STITCH[i], top = (gingivaTop(2.5, m) + gingivaTop(-2.5, m)) / 2, half = 2.55, cu = top + Math.sqrt(R * R - half * half) * 0.86; const cW = local(0, cu, m);
          // the needle turns about its own centre: tip enters buccally, passes under the incision, exits lingually
          const phi0 = Math.atan2(-Math.sqrt(R * R - half * half), half); const through = es(k, 0.08, 0.4), pull = es(k, 0.4, 0.54); const phi = phi0 + 0.45 - through * 2.75;   // angle of the tip in the buccal-up plane
          if (k < 0.62) {
            show(S.needle); const e1 = local(Math.cos(phi), Math.sin(phi), 0), nW = MESIAL.clone(); /* rotation sense: decreasing phi */ const e2 = new V3().crossVectors(nW, e1);
            const u1 = a0.clone().sub(cL).normalize(), u2 = new V3().crossVectors(nL, u1); const A = new THREE.Matrix4().makeBasis(u1, u2, nL), B = new THREE.Matrix4().makeBasis(e1, e2, nW); S.needle.quaternion.setFromRotationMatrix(B.multiply(A.invert())); S.needle.position.copy(cL).applyQuaternion(S.needle.quaternion).negate().add(cW).addScaledVector(UP, pull * 15).addScaledVector(BUCCAL, -pull * 5).addScaledVector(MESIAL, pull * 5);
            if (k < 0.08) S.needle.position.addScaledVector(UP, (1 - es(k, 0, 0.08)) * 14).addScaledVector(BUCCAL, (1 - es(k, 0, 0.08)) * 8);
            show(S.holder); S.holder.userData.setClosed(1); const g = arc(0.66).applyQuaternion(S.needle.quaternion).add(S.needle.position), rad = g.clone().sub(S.needle.position.clone().add(cL.clone().applyQuaternion(S.needle.quaternion))).normalize(); const ax = UP.clone().multiplyScalar(0.86).addScaledVector(BUCCAL, 0.42).addScaledVector(MESIAL, 0.55).addScaledVector(rad, 0.35).normalize(); aim(S.holder, ax, nW); S.holder.position.copy(g).addScaledVector(ax, -0.9);
            const sw = (ud.swage as THREE.Vector3).clone().applyQuaternion(S.needle.quaternion).add(S.needle.position); const far = local(17, 9, m + 9), entry = local(2.55, gingivaTop(2.55, m) + 0.05, m), pts = through >= 1 ? [sw, sw.clone().lerp(local(-2.6, gingivaTop(-2.6, m) + 0.6, m), 0.6), local(-2.55, gingivaTop(-2.55, m) + 0.05, m)] : [sw, sw.clone().lerp(entry, 0.4).addScaledVector(UP, 2.2).addScaledVector(BUCCAL, 2.4), local(10, 8, m + 4), far];
            S.strand.geometry.dispose(); S.strand.geometry = tube(pts, 0.085, S.strand.material as THREE.Material, 36, 7).geometry; S.strand.visible = st.introDone;
          } else if (k < 0.86) { show(S.holder); S.holder.userData.setClosed(1); aim(S.holder, dir(0.5, 0.86, 0.5), MESIAL); const kc = S.stitches[i].userData.kc as THREE.Vector3; const w = seg(k, 0.62, 0.86); S.holder.position.copy(kc).addScaledVector(UP, 1.2 + 3.2 * Math.abs(Math.sin(w * Math.PI * 2))).addScaledVector(BUCCAL, 1.2 * Math.sin(w * Math.PI * 4)); }
          else { show(S.scissors); S.scissors.userData.setClosed(es(k, 0.93, 0.96)); aim(S.scissors, dir(0.72, 0.62, 0.45), MESIAL); const kc = S.stitches[i].userData.kc as THREE.Vector3; S.scissors.position.copy(kc).addScaledVector(BUCCAL, 1.6 + 10 * (1 - es(k, 0.86, 0.92))).addScaledVector(UP, 0.5 + 8 * (1 - es(k, 0.86, 0.92))); }
          if (k > 0.05 && k < 0.6) { show(S.forceps); S.forceps.userData.setClosed(0.85); aim(S.forceps, dir(-0.52, 0.86, 0.25), MESIAL); local(-1.5, gingivaTop(-1.5, m) - 0.2, m + (i ? 1.7 : -1.7), S.forceps.position); if (k < 0.12) S.forceps.position.addScaledVector(UP, (1 - es(k, 0.05, 0.12)) * 16); }
        });
        for (let i = 0; i < 2; i++) if (p >= windows[i][1]) stitchK[i] = 1; break;
      }
      case "final": { S.measure.visible = st.introDone && es(p, 0.1, 0.35) > 0; for (const o of S.measure.children) if (o instanceof THREE.Mesh) (o.material as THREE.MeshBasicMaterial).opacity = es(p, 0.1, 0.4); live.canal = null; break; }
    }

    // seen end-on, the contra-angle and ratchet would fill the section view: show the working parts only
    const sectionView = st.view === "section"; for (const o of [S.d22, S.d32, S.d37, S.prof, S.dh]) (o.userData.hp as THREE.Object3D).visible = !sectionView; (S.dr.userData.ratchet as THREE.Object3D).visible = !sectionView; if (sectionView) spraySrc = null;

    /* ---- persistent parts ---- */
    S.implant.visible = implant && st.visible.implant; S.cap.visible = cap && st.visible.implant;
    S.stitches.forEach((g, i) => { const k = stitchK[i]; g.visible = k > 0.4 && !(st.view === "section" && i === 0); const u = g.userData; const range = (m: THREE.Mesh, f: number) => m.geometry.setDrawRange(0, Math.floor(((m.geometry.index!.count / 3) * clamp01(f))) * 3); range(u.loop, k >= 1 ? 1 : seg(k, 0.4, 0.5)); u.bridge.visible = k > 0.62; range(u.bridge, seg(k, 0.62, 0.72)); u.close.visible = k > 0.7; u.knot.visible = k > 0.74; u.knot.children.forEach((c2: THREE.Object3D, j: number) => { c2.visible = k > 0.74 + j * 0.05; }); u.tails.forEach((t: THREE.Mesh) => { t.visible = k > 0.8; }); });

    /* ---- uniforms ---- */
    U.uOpen.value.set(openB, openL); U.uCap.value = spread; U.uCut.value.set(cutTo, cut); U.uBleed.value = bleed; U.uTime.value = wob;
    const key = [hole.x, hole.z, old.x, prof.x].map((x) => x.toFixed(2)).join(); if (key !== c.bedKey) { c.bedKey = key; const pr = bedProfile(); if (pr.length) { S.wall.geometry.dispose(); S.wall.geometry = latheGeometry(pr, 48, 40); S.wall.visible = true; } else S.wall.visible = false; } S.wall.visible = c.bedKey !== "" && (hole.x + old.x + prof.x) > 0.01 && st.visible.mandible;

    /* ---- irrigation ---- */
    const src = spraySrc as { from: THREE.Vector3; to: THREE.Vector3 } | null; const alive = stepSpray(S.spray, src, st.scrub === null ? dt : 0); S.spray.visible = alive && st.introDone;
    if (src && st.introDone) { const d = src.to.clone().sub(src.from), mid = src.from.clone().addScaledVector(d, 0.55).addScaledVector(OCCLUSAL, d.length() * 0.05); S.jet.geometry.dispose(); S.jet.geometry = tube([src.from, mid, src.to], (t) => 0.2 + 0.1 * Math.sin(t * 22 - wob * 40) * t, S.jet.material as THREE.Material, 26, 8).geometry; S.jet.visible = true; } if (alive) wake(200);

    if (rpm && st.sound && running) { startMotor(rpm); c.motor = 1; } else if (c.motor) { stopMotor(); c.motor = 0; }
    if (!c.clink && st.introDone && sec > 0.05) { c.clink = true; if (st.sound && step.instrumentIds.length) clink(); }
  });
  return <group ref={root} />;
}

function circleCentre(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const ab = b.clone().sub(a), ac = c.clone().sub(a), n = new V3().crossVectors(ab, ac), l = 2 * n.lengthSq(); return a.clone().add(new V3().crossVectors(n, ab).multiplyScalar(ac.lengthSq()).add(new V3().crossVectors(ac, n).multiplyScalar(ab.lengthSq())).divideScalar(l));
}
function stepSpray(pts: THREE.Points, src: { from: THREE.Vector3; to: THREE.Vector3 } | null, dt: number) {
  const P = pts.geometry.getAttribute("position") as THREE.BufferAttribute, v = pts.userData.v as Float32Array, life = pts.userData.life as Float32Array; let any = false; const r = () => Math.random() - 0.5;
  for (let i = 0; i < life.length; i++) {
    if (life[i] > 0) { life[i] -= dt; v[i * 3 + 1] -= 150 * dt; P.setXYZ(i, P.getX(i) + v[i * 3] * dt, P.getY(i) + v[i * 3 + 1] * dt, P.getZ(i) + v[i * 3 + 2] * dt); any = true; if (life[i] <= 0) P.setXYZ(i, 0, -9999, 0); }
    else if (src && dt > 0 && Math.random() < 0.12) { life[i] = 0.12 + Math.random() * 0.22; P.setXYZ(i, src.to.x + r() * 1.6, src.to.y + r() * 0.8, src.to.z + r() * 1.6); v[i * 3] = r() * 34; v[i * 3 + 1] = 10 + Math.random() * 20; v[i * 3 + 2] = r() * 34; any = true; }
  }
  P.needsUpdate = true; return any;
}
void mat;
