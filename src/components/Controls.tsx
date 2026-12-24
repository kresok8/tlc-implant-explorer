import { live, useStore } from "../state/store";
import { PROTOCOL } from "../data/protocol";
import { click } from "../audio/sound";
import { IconChevron, IconPause, IconPlay, IconReplay } from "./glyphs";

const LAST = PROTOCOL.length;
const minutes = (from: number) => {
  const m = Math.round(PROTOCOL.slice(from - 1).reduce((t, s) => t + s.duration, 0) / 60);
  return m < 1 ? "under 1 min" : `about ${m} min`;
};

/** Starts the whole sequence from the current step, or from step 1 when the procedure has ended. */
export function playFull(from?: number) {
  const s = useStore.getState();
  if (from) { if (s.step === from) s.replay(); else s.setStep(from); } else if (s.step === LAST) s.setStep(1);
  useStore.getState().setAutoplay(true);
}

export function Controls() {
  const step = useStore((s) => s.step), autoplay = useStore((s) => s.autoplay), frozen = useStore((s) => s.scrub !== null);
  const { next, prev, replay, setScrub } = useStore.getState();
  const first = step === 1 || step === LAST;
  const tap = (fn: () => void) => () => { fn(); click(); };
  return (
    <div className="controls">
      <button className="ctl" aria-label="Previous step" disabled={step === 1} onClick={tap(prev)}><IconChevron dir="left" size={26} /></button>
      {autoplay ? (
        // Pausing freezes the animation at this moment; playing again continues from it.
        <button className="play" data-on="true" onClick={tap(() => setScrub(live.p))}><IconPause /><span><b>Pause</b><small>Playing step {step} of {LAST}</small></span></button>
      ) : (
        <button className="play" onClick={tap(() => playFull())}><IconPlay /><span><b>Play full procedure</b><small>{first ? `${LAST} steps, ${minutes(1)}` : `From step ${step}, ${minutes(step)}`}</small></span></button>
      )}
      <button className="ctl" aria-label="Next step" disabled={step === LAST} onClick={tap(next)}><IconChevron dir="right" size={26} /></button>
      {frozen ? (
        <button className="ctl ctl-step" onClick={tap(() => setScrub(null))} aria-label="Resume this step"><IconPlay size={20} /><small>Resume</small></button>
      ) : (
        <button className="ctl ctl-step" onClick={tap(replay)} aria-label="Replay this step"><IconReplay /><small>Replay</small></button>
      )}
    </div>
  );
}
