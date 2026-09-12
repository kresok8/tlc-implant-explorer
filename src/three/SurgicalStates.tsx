import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useStore } from "../state/store";
import { PROTOCOL } from "../data/protocol";
import { BUCCAL, MESIAL, UP, ENTRY, IMPLANT, MANDIBULAR_FORAMEN, SITE, localQuat, local } from "./siteFrame";
import { getHoleUniforms, getFlapUniforms, anatomyRegistry } from "./AnatomyModel";
import { buildImplant, buildHealingCap } from "./Implant";
import { buildDrill, buildAlignmentPin, buildProfileDrill, buildDriver, buildSCS, buildHandpiece, buildSyringe, buildNeedle, buildScalpel, buildElevator, buildRetractor, buildSuction, buildNeedleHolder, buildCurvedNeedle, buildForceps, drillSpec } from "./instrumentModels";
import { startMotor, stopMotor, clink } from "../audio/sound";

const seg = (p: number, a: number, b: number) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);
const ease = (x: number) => x * x * (3 - 2 * x);
const V = (b: number, u: number, m: number) => local(b, u, m);

/** orient a tool so that its local +Y points along `dir`, with local +Z as close as possible to `zHint` */
function orient(obj: THREE.Object3D, dir: THREE.Vector3, zHint: THREE.Vector3) {
  const y = dir.clone().normalize();
  const x = new THREE.Vector3().crossVectors(y, zHint).normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

const STEP_DUR: Record<number, number> = { 1: 7.5, 2: 5, 3: 4.5, 4: 4.5, 5: 6, 6: 4, 7: 6, 8: 6, 9: 5, 10: 7, 11: 5, 12: 5, 13: 7, 14: 3 };

export function SurgicalStates({ clipPlane }: { clipPlane: THREE.Plane }) {
  const hole = getHoleUniforms();
  const flap = getFlapUniforms();
  const root = useRef<THREE.Group>(null!);

  const S = useMemo(() => {
    const g: Record<string, THREE.Object3D> = {};
    // implant & cap (persistent)
    const implant = buildImplant(); implant.quaternion.copy(localQuat); implant.visible = false; g.implant = implant;
    const cap = buildHealingCap(); cap.quaternion.copy(localQuat); cap.visible = false; g.cap = cap;
    // drill assemblies
    const mkDrillAsm = (drill: THREE.Group, withHandpiece = true) => {
      const asm = new THREE.Group(); asm.quaternion.copy(localQuat);
      asm.add(drill);
      if (withHandpiece) { const hp = buildHandpiece(); hp.position.y = (drill.userData.length as number) - 7; asm.add(hp); asm.userData.hp = hp; }
      asm.userData.drill = drill; asm.visible = false; return asm;
    };
    g.d22 = mkDrillAsm(buildDrill(2.2, drillSpec["pilot-2-2"].ring, 20, true));
    g.d32 = mkDrillAsm(buildDrill(3.2, drillSpec["velodrill-3-2"].ring));
    g.d37 = mkDrillAsm(buildDrill(3.7, drillSpec["velodrill-3-7"].ring));
    g.prof = mkDrillAsm(buildProfileDrill());
    g.pin = mkDrillAsm(buildAlignmentPin(), false);
    // implant insertion assembly: implant margin at origin, driver above the collar, handpiece above
    const ins = new THREE.Group(); ins.quaternion.copy(localQuat);
    const insImplant = buildImplant(); ins.add(insImplant);
    const driver = buildDriver(); driver.position.y = IMPLANT.smoothCollar; ins.add(driver);
    const hp2 = buildHandpiece(); hp2.position.y = IMPLANT.smoothCollar + (driver.userData.length as number) - 7; ins.add(hp2);
    ins.userData.spin = [insImplant, driver]; ins.visible = false; g.ins = ins;
    // healing cap assembly
    const capAsm = new THREE.Group(); capAsm.quaternion.copy(localQuat);
    const cap2 = buildHealingCap(); capAsm.add(cap2); const scs = buildSCS(); scs.position.y = 3.0; capAsm.add(scs);
    capAsm.userData.spin = [cap2, scs]; capAsm.visible = false; g.capAsm = capAsm;
    // syringe
    const syr = new THREE.Group(); const needle = buildNeedle(35); syr.add(needle); const body = buildSyringe(); body.position.y = 37; syr.add(body);
    syr.userData.plunger = body; syr.visible = false; g.syr = syr;
    // hand instruments
    g.scalpel = buildScalpel(); g.elevator = buildElevator(); g.retractor = buildRetractor(); g.suction = buildSuction(); g.forceps = buildForceps();
    const nh = buildNeedleHolder(); const cn = buildCurvedNeedle(true); cn.rotation.z = Math.PI / 2; cn.position.set(-2.5, 4, 0); nh.add(cn); g.nh = nh;
    for (const k of ["scalpel", "elevator", "retractor", "suction", "forceps", "nh"]) g[k].visible = false;
    // anaesthetic depot
    const depot = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: "#f6e7a3", transparent: true, opacity: 0.35, depthWrite: false })); depot.visible = false; g.depot = depot;
    // incision line along the crest
    const incPts: THREE.Vector3[] = []; for (let i = 0; i <= 24; i++) { const m = -5.6 + (11.2 * i) / 24; incPts.push(V(0.15 * Math.sin(i), 1.95 + 0.08 * Math.cos(i * 0.9), m)); }
    const inc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(incPts), 48, 0.14, 6), new THREE.MeshStandardMaterial({ color: "#5a1414", roughness: 0.8 })); inc.visible = false; g.incision = inc;
    // site marker ring (intro)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.16, 8, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0 })); ring.quaternion.copy(localQuat); ring.rotateX(Math.PI / 2); ring.position.copy(V(0, 2.4, 0)); g.ring = ring;
    // sutures: simple interrupted at m = ±3.7
    const sutureMat = new THREE.MeshStandardMaterial({ color: "#1d2b57", roughness: 0.45 });
    const sutures: THREE.Group[] = [];
    for (const m of [-3.7, 3.7]) {
      const sg = new THREE.Group();
      const loop = [V(2.4, 2.3, m), V(2.3, 1.2, m), V(2.1, -0.1, m), V(0, -0.5, m), V(-2.1, -0.1, m), V(-2.3, 1.2, m), V(-2.3, 2.3, m), V(-1.2, 2.55, m), V(0.5, 2.5, m), V(1.6, 2.35, m)];
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop), 60, 0.085, 6), sutureMat); sg.add(tube); sg.userData.tube = tube;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), sutureMat); knot.position.copy(V(0.9, 2.45, m)); sg.add(knot);
      const tails = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.9, 2.45, m), V(1.6, 2.7, m + 0.9), V(2.4, 2.75, m + 1.6)]), 12, 0.07, 5), sutureMat); sg.add(tails);
      const tails2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.9, 2.45, m), V(0.4, 2.8, m - 1.0), V(-0.3, 2.85, m - 1.8)]), 12, 0.07, 5), sutureMat); sg.add(tails2);
      sg.visible = false; sutures.push(sg);
    }
    g.sutures = new THREE.Group(); (g.sutures as THREE.Group).add(...sutures); g.sutures.userData.list = sutures;
    // osteotomy wall (inside surface of the shader-cut hole) and crestal profile
    const wallMat = new THREE.MeshStandardMaterial({ color: new THREE.Color("#6e5040"), roughness: 0.95, metalness: 0, side: THREE.BackSide });
    const wall = new THREE.Mesh(new THREE.BufferGeometry(), wallMat); wall.quaternion.copy(localQuat); wall.visible = false; wall.userData = { r: -1, d: -1, key: "osteotomy" }; g.wall = wall;
    const pwall = new THREE.Mesh(new THREE.BufferGeometry(), wallMat); pwall.quaternion.copy(localQuat); pwall.visible = false; pwall.userData = { r: -1, d: -1, key: "osteotomy" }; g.pwall = pwall;
    // irrigation droplets
    const N = 160; const pos = new Float32Array(N * 3); const vel = new Float32Array(N * 3); const life = new Float32Array(N);
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const dc = document.createElement("canvas"); dc.width = dc.height = 32; const dctx = dc.getContext("2d")!;
    const grad = dctx.createRadialGradient(16, 16, 0, 16, 16, 16); grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.5, "rgba(255,255,255,0.8)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    dctx.fillStyle = grad; dctx.fillRect(0, 0, 32, 32);
    const dropTex = new THREE.CanvasTexture(dc);
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: "#cfe9ff", size: 0.5, map: dropTex, alphaMap: dropTex, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }));
    pts.frustumCulled = false; pts.visible = false; pts.userData = { vel, life }; g.drops = pts;
    return g;
  }, []);

  useEffect(() => {
    const r = root.current;
    for (const k of Object.keys(S)) r.add(S[k]);
    // register selectable
    for (const m of [S.implant, S.cap]) m.traverse((o) => { if (o instanceof THREE.Mesh) { o.userData.key = m === S.implant ? "implant" : "healing_cap"; o.userData.anatomy = "implant"; anatomyRegistry.meshes.push(o); } });
    for (const m of [S.d22, S.d32, S.d37, S.prof, S.pin, S.ins, S.capAsm, S.syr, S.scalpel, S.elevator, S.nh]) m.traverse((o) => { if (o instanceof THREE.Mesh) o.userData.key = "osteotomy"; });
    return () => { for (const k of Object.keys(S)) r.remove(S[k]); };
  }, [S]);
  void clipPlane;

  const timing = useRef({ playId: -1, start: 0, step: 0, motorOn: false, clinked: false, advanced: false });

  useFrame((_, dt) => {
    const st = useStore.getState();
    const step = st.step;
    const T = timing.current;
    if (T.playId !== st.stepPlayId) { T.playId = st.stepPlayId; T.start = performance.now(); T.step = step; T.clinked = false; T.advanced = false; }
    const t = (performance.now() - T.start) / 1000;
    const p = Math.min(1, t / (STEP_DUR[step] ?? 5));
    const now = performance.now() * 0.001;
    const state = PROTOCOL[step - 1].surgicalState;
    // autoplay: hold ~1.2 s after the step animation completes, then advance
    if (st.autoplay && !T.advanced && t > (STEP_DUR[step] ?? 5) + 1.2) {
      T.advanced = true;
      if (step < PROTOCOL.length) st.next(); else st.setAutoplay(false);
    }

    // ---------- cumulative state ----------
    const holeR: Record<string, number> = { intact: 0, incision: 0, flap: 0, pilot: 1.1, pin: 1.1, d32: 1.6, d37: 1.85, profile: 1.85, implant: 2.25, healing: 2.25, closed: 2.25, sutured: 2.25, final: 2.25 };
    const prevHoleR: Record<string, number> = { pilot: 0, d32: 1.1, d37: 1.6 };
    let radius = holeR[state]; let depth = radius > 0 ? IMPLANT.drillDepth : 0;
    let profileR = ["profile", "implant", "healing", "closed", "sutured", "final"].includes(state) ? 2.28 : 0;
    let profileD = profileR > 0 ? 0.9 : 0;
    let flapOpen = ["flap", "pilot", "pin", "d32", "d37", "profile", "implant", "healing"].includes(state) ? 1 : 0;
    let capR = ["closed", "sutured", "final"].includes(state) ? 2.5 : 0;
    const implantIn = ["implant", "healing", "closed", "sutured", "final"].includes(state);
    const capIn = ["healing", "closed", "sutured", "final"].includes(state);
    const sutured = ["sutured", "final"].includes(state);

    // hide all tools by default
    const TOOLS = ["d22", "d32", "d37", "prof", "pin", "ins", "capAsm", "syr", "scalpel", "elevator", "retractor", "suction", "forceps", "nh", "depot", "drops"];
    for (const k of TOOLS) S[k].visible = false;
    let motor = 0;
    const showTools = st.introDone;

    const hover = (b: number, u: number, m: number, amp = 0.6) => V(b + Math.sin(now * 1.3) * amp * 0.5, u + Math.sin(now * 2.1) * amp, m + Math.cos(now * 1.7) * amp * 0.5);
    const runDrill = (asm: THREE.Object3D, rNew: number, rpmVisual: number, isProfile = false) => {
      asm.visible = true;
      const drill = asm.userData.drill as THREE.Group;
      const targetDepth = isProfile ? 0.9 : IMPLANT.drillDepth;
      let tipU: number; let spin = false;
      if (p < 0.22) { const pos = hover(11, 20, 4, 0.8); asm.position.copy(pos); tipU = 99; }
      else if (p < 0.36) { const k = ease(seg(p, 0.22, 0.36)); asm.position.lerpVectors(hover(11, 20, 4, 0.8), V(0, 3.5, 0), k); tipU = 99; }
      else if (p < 0.82) {
        const k = seg(p, 0.36, 0.82);
        // pecking: three advance/withdraw cycles reaching full depth
        const base = -targetDepth * Math.min(1, k * 1.12);
        const peck = Math.sin(k * Math.PI * 6) * 0.5 - 0.5;
        tipU = Math.max(base + peck * 1.6 * (1 - k), -targetDepth);
        asm.position.copy(V(0, tipU, 0)); spin = true;
        const reached = Math.min(1, (-tipU) / targetDepth);
        if (isProfile) { profileR = 2.28 * reached; profileD = 0.9 * reached; }
        else { radius = THREE.MathUtils.lerp(prevHoleR[state] ?? 0, rNew, ease(reached)); depth = Math.max(depth * (prevHoleR[state] ? 1 : 0), Math.max(-tipU + 0.3, 0.5)); if (prevHoleR[state]) depth = IMPLANT.drillDepth; }
      } else { const k = ease(seg(p, 0.82, 1)); asm.position.lerpVectors(V(0, -targetDepth, 0), V(0, 9, 0), k); tipU = 99; if (!prevHoleR[state] && !isProfile) depth = IMPLANT.drillDepth; }
      if (spin) { drill.rotation.y -= dt * rpmVisual * 0.1047 * 0.35; motor = rpmVisual; }
      return spin ? asm.position : null;
    };

    switch (state) {
      case "intact": {
        if (step === 1) {
          // right IAN block: barrel from the contralateral premolars toward the medial ramus above the mandibular foramen
          S.syr.visible = true;
          const target = MANDIBULAR_FORAMEN.clone().addScaledVector(BUCCAL, -2.4).addScaledVector(UP, 6).addScaledVector(MESIAL, 2.5);
          const c35 = new THREE.Vector3(...(SITE.teethCenters["35"] as [number, number, number])).add(new THREE.Vector3(0, 9, 4));
          const dir = c35.clone().sub(target).normalize(); // from target toward the barrel
          orient(S.syr, dir, new THREE.Vector3(0, 1, 0));
          const bone = target.clone().addScaledVector(dir, -1.2);
          let tip: THREE.Vector3;
          if (p < 0.15) tip = target.clone().addScaledVector(dir, 22 + Math.sin(now * 2) * 0.6);
          else if (p < 0.42) tip = target.clone().addScaledVector(dir, 22).lerp(bone, ease(seg(p, 0.15, 0.42)));
          else if (p < 0.5) tip = bone.clone().lerp(target, ease(seg(p, 0.42, 0.5)));            // slight withdrawal after bone contact
          else if (p < 0.9) tip = target;
          else tip = target.clone().addScaledVector(dir, 22 * ease(seg(p, 0.9, 1)));
          S.syr.position.copy(tip);
          const plunger = S.syr.userData.plunger as THREE.Group;
          const asp = p > 0.5 && p < 0.6 ? 1.6 * Math.sin(seg(p, 0.5, 0.6) * Math.PI) : 0;    // aspiration
          const inj = seg(p, 0.6, 0.88);
          plunger.position.y = 37 + asp - inj * 14;
          if (p > 0.6 && p < 0.95) { S.depot.visible = true; S.depot.position.copy(target); const s = 1 + 5 * inj; S.depot.scale.setScalar(s); (S.depot as THREE.Mesh).material = (S.depot as THREE.Mesh).material; ((S.depot as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.35 * (1 - seg(p, 0.85, 0.95)); }
        } else {
          // long buccal: buccal vestibule distal & buccal to the last molar, needle parallel to the occlusal plane
          S.syr.visible = true;
          const c47 = new THREE.Vector3(...(SITE.teethCenters["47"] as [number, number, number]));
          const target = c47.clone().addScaledVector(BUCCAL, 6.5).addScaledVector(UP, 1.5).addScaledVector(MESIAL, -6);
          const dir = MESIAL.clone().multiplyScalar(0.9).addScaledVector(BUCCAL, 0.35).addScaledVector(UP, 0.35).normalize();
          orient(S.syr, dir, UP);
          let tip: THREE.Vector3;
          if (p < 0.2) tip = target.clone().addScaledVector(dir, 12 + Math.sin(now * 2) * 0.5);
          else if (p < 0.45) tip = target.clone().addScaledVector(dir, 12).lerp(target, ease(seg(p, 0.2, 0.45)));
          else if (p < 0.85) tip = target;
          else tip = target.clone().addScaledVector(dir, 12 * ease(seg(p, 0.85, 1)));
          S.syr.position.copy(tip);
          const plunger = S.syr.userData.plunger as THREE.Group; plunger.position.y = 37 - seg(p, 0.5, 0.8) * 6;
          if (p > 0.5 && p < 0.95) { S.depot.visible = true; S.depot.position.copy(target); S.depot.scale.setScalar(1 + 2.5 * seg(p, 0.5, 0.8)); ((S.depot as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.35 * (1 - seg(p, 0.85, 0.95)); }
        }
        break;
      }
      case "incision": {
        S.scalpel.visible = true; S.retractor.visible = true; S.suction.visible = true;
        orient(S.scalpel, UP.clone().multiplyScalar(0.7).addScaledVector(BUCCAL, 0.95).addScaledVector(MESIAL, -0.3), UP);
        const k = seg(p, 0.15, 0.85);
        const m = -5.6 + 11.2 * k;
        if (p < 0.15) S.scalpel.position.copy(hover(4, 9, -6, 0.5));
        else if (p < 0.85) S.scalpel.position.copy(V(0.1, 1.85, m));
        else S.scalpel.position.copy(V(0.1, 1.85, 5.6).lerp(V(4, 9, 6), ease(seg(p, 0.85, 1))));
        const inc = S.incision as THREE.Mesh; inc.visible = p > 0.15;
        inc.geometry.setDrawRange(0, Math.floor((inc.geometry.index?.count ?? 0) * k));
        orient(S.retractor, UP.clone().multiplyScalar(0.5).addScaledVector(BUCCAL, 1.3), UP); S.retractor.position.copy(V(13, -3, 3));
        orient(S.suction, UP.clone().addScaledVector(BUCCAL, -0.8).addScaledVector(MESIAL, -0.6), UP); S.suction.position.copy(V(-4, 2.5, -7.5));
        break;
      }
      case "flap": {
        S.elevator.visible = true; S.retractor.visible = true; S.suction.visible = true;
        const k = ease(seg(p, 0.15, 0.8));
        flapOpen = k;
        orient(S.elevator, UP.clone().multiplyScalar(0.55).addScaledVector(BUCCAL, 1.0).addScaledVector(MESIAL, 0.25), UP);
        if (p < 0.15) S.elevator.position.copy(hover(6, 8, 2, 0.5));
        else S.elevator.position.copy(V(2.0 + 5.5 * k, 1.6 - 5.5 * k, 3.0 * Math.sin(k * Math.PI)));
        orient(S.retractor, UP.clone().multiplyScalar(0.5).addScaledVector(BUCCAL, 1.3), UP); S.retractor.position.copy(V(13, -3, 3));
        orient(S.suction, UP.clone().addScaledVector(BUCCAL, -0.8).addScaledVector(MESIAL, -0.6), UP); S.suction.position.copy(V(-4, 2.5, -7.5));
        (S.incision as THREE.Mesh).visible = k < 0.2; (S.incision as THREE.Mesh).geometry.setDrawRange(0, Infinity);
        break;
      }
      case "pilot": { const tip = runDrill(S.d22, 1.1, 800); if (tip) spray(S.drops, tip, dt, true); else spray(S.drops, null, dt, false); break; }
      case "d32": { const tip = runDrill(S.d32, 1.6, 800); spray(S.drops, tip, dt, !!tip); break; }
      case "d37": { const tip = runDrill(S.d37, 1.85, 800); spray(S.drops, tip, dt, !!tip); break; }
      case "profile": { const tip = runDrill(S.prof, 2.28, 300, true); spray(S.drops, tip, dt, !!tip); break; }
      case "pin": {
        S.pin.visible = true;
        if (p < 0.2) S.pin.position.copy(hover(6, 14, 3, 0.5));
        else if (p < 0.55) S.pin.position.lerpVectors(hover(6, 14, 3, 0.5), V(0, -IMPLANT.drillDepth + 0.5, 0), ease(seg(p, 0.2, 0.55)));
        else S.pin.position.copy(V(0, -IMPLANT.drillDepth + 0.5, 0));
        break;
      }
      case "implant": {
        S.ins.visible = true;
        const turns = IMPLANT.length / IMPLANT.pitch;
        let ins = 0;
        if (p < 0.2) S.ins.position.copy(hover(9, 24, 3, 0.7));
        else if (p < 0.34) S.ins.position.lerpVectors(hover(9, 24, 3, 0.7), V(0, IMPLANT.length + 1, 0), ease(seg(p, 0.2, 0.34)));
        else if (p < 0.84) { ins = seg(p, 0.34, 0.84); S.ins.position.copy(V(0, (IMPLANT.length + 1) * (1 - ins), 0)); motor = 15; }
        else { ins = 1; S.ins.position.copy(V(0, 0, 0).lerp(V(2, 16, 2), ease(seg(p, 0.84, 1)))); }
        for (const o of S.ins.userData.spin as THREE.Object3D[]) o.rotation.y = -ins * turns * Math.PI * 2;   // clockwise
        // the placed implant appears once the driver releases
        S.implant.visible = p >= 0.84; S.implant.position.copy(ENTRY);
        if (p < 0.84) { S.implant.visible = false; }
        break;
      }
      case "healing": {
        S.capAsm.visible = true;
        const top = V(0, IMPLANT.smoothCollar, 0);
        let spin = 0;
        if (p < 0.2) S.capAsm.position.copy(hover(7, 18, 4, 0.6));
        else if (p < 0.55) S.capAsm.position.lerpVectors(hover(7, 18, 4, 0.6), top, ease(seg(p, 0.2, 0.55)));
        else if (p < 0.82) { spin = seg(p, 0.55, 0.82); S.capAsm.position.copy(top); }
        else { spin = 1; S.capAsm.position.copy(top).lerp(V(3, 18, 3), ease(seg(p, 0.82, 1))); }
        for (const o of S.capAsm.userData.spin as THREE.Object3D[]) o.rotation.y = -spin * Math.PI * 4;
        S.cap.visible = p >= 0.82; S.cap.position.copy(top);
        if (p >= 0.82) { (S.capAsm.userData.spin as THREE.Object3D[])[0].visible = false; } else { (S.capAsm.userData.spin as THREE.Object3D[])[0].visible = true; }
        break;
      }
      case "closed": {
        const k = ease(seg(p, 0.1, 0.7));
        flapOpen = 1 - k; capR = 2.5;
        S.forceps.visible = true; S.suction.visible = true;
        orient(S.forceps, UP.clone().multiplyScalar(0.6).addScaledVector(BUCCAL, 1.0).addScaledVector(MESIAL, 0.3), UP);
        S.forceps.position.copy(V(6 - 3.5 * k, 2 + 1.5 * Math.sin(k * Math.PI), 3.2));
        orient(S.suction, UP.clone().addScaledVector(BUCCAL, -0.8).addScaledVector(MESIAL, -0.6), UP); S.suction.position.copy(V(-4, 3, -7.5));
        spray(S.drops, p < 0.75 ? V(2 + Math.sin(now * 3) * 2, 6, Math.cos(now * 2.2) * 3) : null, dt, p < 0.75, true);
        (S.incision as THREE.Mesh).visible = k > 0.6; (S.incision as THREE.Mesh).geometry.setDrawRange(0, Infinity);
        break;
      }
      case "sutured": {
        S.nh.visible = true; S.forceps.visible = true;
        const list = S.sutures.userData.list as THREE.Group[];
        orient(S.nh, UP.clone().multiplyScalar(0.6).addScaledVector(BUCCAL, 1.0).addScaledVector(MESIAL, 0.45), UP);
        orient(S.forceps, UP.clone().multiplyScalar(0.6).addScaledVector(BUCCAL, -1.0).addScaledVector(MESIAL, 0.3), UP);
        S.forceps.position.copy(V(-2.6, 2.2, 0));
        list.forEach((sg, i) => {
          const a = 0.1 + i * 0.42, b = a + 0.36;
          const k = seg(p, a, b);
          sg.visible = k > 0.05;
          const tube = sg.userData.tube as THREE.Mesh; tube.geometry.setDrawRange(0, Math.floor((tube.geometry.index?.count ?? 0) * Math.min(1, k * 1.15)));
          sg.children.slice(1).forEach((c) => { c.visible = k > 0.85; });
          if (p >= a && p < b) {
            const m = i === 0 ? -3.7 : 3.7;
            const path = [V(3.5, 4.5, m), V(2.4, 2.3, m), V(0.5, -0.2, m), V(-2.3, 2.3, m), V(-1.5, 4.5, m), V(1.0, 3.2, m)];
            const curve = new THREE.CatmullRomCurve3(path);
            S.nh.position.copy(curve.getPoint(Math.min(1, k * 1.1)));
          }
        });
        if (p < 0.1) S.nh.position.copy(hover(5, 10, -4, 0.5));
        if (p >= 0.94) S.nh.position.copy(V(4, 6 + 8 * seg(p, 0.94, 1), 2));
        (S.incision as THREE.Mesh).visible = true;
        break;
      }
      case "final": {
        (S.incision as THREE.Mesh).visible = true;
        break;
      }
    }
    if (!showTools) for (const k of TOOLS) S[k].visible = false;
    if (state === "final" || state === "sutured") { for (const sg of S.sutures.userData.list as THREE.Group[]) { if (sutured && state === "final") { sg.visible = true; (sg.userData.tube as THREE.Mesh).geometry.setDrawRange(0, Infinity); sg.children.forEach((c) => (c.visible = true)); } } }
    else for (const sg of S.sutures.userData.list as THREE.Group[]) sg.visible = false;
    if (state !== "sutured" && state !== "final" && state !== "closed" && state !== "incision" && state !== "flap") (S.incision as THREE.Mesh).visible = false;

    // persistent implant / cap
    if (state !== "implant") { S.implant.visible = implantIn; S.implant.position.copy(ENTRY); }
    if (state !== "healing") { S.cap.visible = capIn; S.cap.position.copy(V(0, IMPLANT.smoothCollar, 0)); }

    // ---------- apply uniforms (smoothed) ----------
    const k = 1 - Math.exp(-dt * 10);
    hole.uHoleRadius.value += (radius - hole.uHoleRadius.value) * k;
    hole.uHoleDepth.value += (depth - hole.uHoleDepth.value) * k;
    hole.uProfileRadius.value += (profileR - hole.uProfileRadius.value) * k;
    hole.uProfileDepth.value += (profileD - hole.uProfileDepth.value) * k;
    flap.uFlapOpen.value += (flapOpen - flap.uFlapOpen.value) * (state === "flap" || state === "closed" ? 1 : k);
    flap.uCapRadius.value += (capR - flap.uCapRadius.value) * k;

    // osteotomy wall follows the shader hole (rebuilt only when it changes)
    const updWall = (mesh: THREE.Mesh, r: number, d: number, tip: boolean) => {
      if (r < 0.05 || d < 0.05) { mesh.visible = false; return; }
      if (Math.abs(mesh.userData.r - r) > 0.01 || Math.abs(mesh.userData.d - d) > 0.02) {
        mesh.userData.r = r; mesh.userData.d = d;
        const tipLen = tip ? r * 0.6 : 0.0;
        const prof = [new THREE.Vector2(0, -d), new THREE.Vector2(r * 0.999, -d + tipLen), new THREE.Vector2(r * 0.999, 0.6)];
        mesh.geometry.dispose(); mesh.geometry = new THREE.LatheGeometry(prof, 40);
      }
      mesh.visible = true;
    };
    updWall(S.wall as THREE.Mesh, hole.uHoleRadius.value, hole.uHoleDepth.value, true);
    updWall(S.pwall as THREE.Mesh, hole.uProfileRadius.value, hole.uProfileDepth.value, false);
    if (implantIn && state !== "implant") { S.wall.visible = false; S.pwall.visible = false; }

    // intro site ring
    const ringMat = (S.ring as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const ringTarget = st.introDone ? 0 : (st.progress >= 1 ? 0.9 : 0);
    ringMat.opacity += (ringTarget * (0.6 + 0.4 * Math.sin(now * 4)) - ringMat.opacity) * Math.min(1, dt * 4);
    S.ring.visible = ringMat.opacity > 0.02;

    // motor sound
    if (motor && st.sound) { startMotor(motor); T.motorOn = true; } else if (T.motorOn) { stopMotor(); T.motorOn = false; }
    if (!T.clinked && t > 0.05 && st.sound) { T.clinked = true; if (PROTOCOL[step - 1].instrumentIds.length) clink(); }
  });

  return <group ref={root} />;
}

/** irrigation droplets: spawn near `src` and fall under gravity */
function spray(pts: THREE.Object3D, src: THREE.Vector3 | null, dt: number, active: boolean, wide = false) {
  const P = pts as THREE.Points; const pos = P.geometry.getAttribute("position") as THREE.BufferAttribute;
  const vel = P.userData.vel as Float32Array, life = P.userData.life as Float32Array;
  let any = false;
  for (let i = 0; i < life.length; i++) {
    if (life[i] > 0) {
      life[i] -= dt;
      vel[i * 3 + 1] -= 60 * dt;
      pos.setXYZ(i, pos.getX(i) + vel[i * 3] * dt, pos.getY(i) + vel[i * 3 + 1] * dt, pos.getZ(i) + vel[i * 3 + 2] * dt);
      any = true;
    } else if (active && src && Math.random() < 0.35) {
      life[i] = 0.35 + Math.random() * 0.3;
      const o = src.clone().addScaledVector(UP, 2 + Math.random() * 3).addScaledVector(BUCCAL, (Math.random() - 0.5) * (wide ? 6 : 1.2)).addScaledVector(MESIAL, (Math.random() - 0.5) * (wide ? 6 : 1.2));
      pos.setXYZ(i, o.x, o.y, o.z);
      vel[i * 3] = (Math.random() - 0.5) * 14; vel[i * 3 + 1] = 4 + Math.random() * 8; vel[i * 3 + 2] = (Math.random() - 0.5) * 14;
      any = true;
    } else { pos.setXYZ(i, 0, -9999, 0); }
  }
  pos.needsUpdate = true; P.visible = any;
}
