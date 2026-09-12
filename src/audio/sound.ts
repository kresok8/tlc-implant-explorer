/** Tiny synthesized UI/surgical sounds. Default OFF. */
let ctx: AudioContext | null = null;
let enabled = false;
let motor: { osc: OscillatorNode; gain: GainNode; noise: AudioBufferSourceNode; nGain: GainNode } | null = null;

const ac = () => {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
};

export function setSoundEnabled(v: boolean) {
  enabled = v;
  if (v) { ac(); click(); } else stopMotor();
}

/** short tactile tick */
export function click(pitch = 1800) {
  if (!enabled) return;
  const c = ac(); const t = c.currentTime;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = "triangle"; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch * 0.5, t + 0.05);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.08);
}

/** instrument tray metallic clink */
export function clink() {
  if (!enabled) return;
  const c = ac(); const t = c.currentTime;
  for (const f of [2600, 4100]) {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.3);
  }
}

/** subtle surgical motor hum; rpm scales pitch */
export function startMotor(rpm: number) {
  if (!enabled) return;
  const c = ac();
  if (motor) { motor.osc.frequency.setTargetAtTime(60 + rpm / 12, c.currentTime, 0.1); return; }
  const osc = c.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = 60 + rpm / 12;
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 2;
  const gain = c.createGain(); gain.gain.setValueAtTime(0.0001, c.currentTime); gain.gain.exponentialRampToValueAtTime(0.03, c.currentTime + 0.25);
  osc.connect(lp).connect(gain).connect(c.destination); osc.start();
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  const noise = c.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 3000; bp.Q.value = 0.7;
  const nGain = c.createGain(); nGain.gain.setValueAtTime(0.0001, c.currentTime); nGain.gain.exponentialRampToValueAtTime(0.012, c.currentTime + 0.3);
  noise.connect(bp).connect(nGain).connect(c.destination); noise.start();
  motor = { osc, gain, noise, nGain };
}

export function stopMotor() {
  if (!motor || !ctx) return;
  const t = ctx.currentTime;
  motor.gain.gain.setTargetAtTime(0.0001, t, 0.12); motor.nGain.gain.setTargetAtTime(0.0001, t, 0.12);
  const m = motor; motor = null;
  setTimeout(() => { try { m.osc.stop(); m.noise.stop(); } catch { /* */ } }, 600);
}
