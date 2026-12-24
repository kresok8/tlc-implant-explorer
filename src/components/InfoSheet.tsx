import type { ReactNode } from "react";
import { SOURCES } from "../data/sources";
import { Sheet } from "./Sheet";

const Link = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

export function InfoSheet({ closing }: { closing?: boolean }) {
  return (
    <Sheet title="About this model" closing={closing}>
      <div className="info">
        <p className="info-lead">A 3D walkthrough of one implant procedure: a healed site at FDI 46, Straumann TLC Ø4.5 RT, 10{"\u00a0"}mm, medium bone, from the nerve block to the final check.</p>
        <p><strong>For educational and personal use only. Not for commercial use.</strong></p>
        <p>Independent project, not affiliated with or endorsed by Straumann. It does not replace the instructions for use, clinical training, CBCT planning or professional judgement.</p>

        <h3>What is real, what is schematic</h3>
        <dl className="info-pairs">
          <div><dt>From a CBCT</dt><dd>Mandible, teeth and mandibular canal, segmented from one anonymised adult.</dd></div>
          <div><dt>Changed</dt><dd>Tooth 46 removed and the ridge remodelled as healed.</dd></div>
          <div><dt>Reconstructed</dt><dd>Gingiva, nerves outside the canal, implant and instruments.</dd></div>
          <div><dt>Not shown</dt><dd>Cheek, tongue, muscles, vessels and the soft tissue around the nerve block.</dd></div>
        </dl>
        <p>Distances marked "This model" are measured in this one scan. They are not recommendations.</p>

        <h3>Sources</h3>
        <ul className="info-sources">
          {SOURCES.map((s) => <li key={s.text}><span>{s.topic}</span>{s.url ? <Link href={s.url}>{s.text}</Link> : s.text}</li>)}
        </ul>

        <h3>Anatomy credit</h3>
        <p>ToothFairy3, case F_026. Bolelli F, Lumetti L, Vinayahalingam S et al., University of Modena and Reggio Emilia, <Link href="https://ditto.ing.unimore.it/toothfairy3/">ditto.ing.unimore.it/toothfairy3</Link>. Licensed <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA</Link>. Processed via OMF Atlas (MIT).</p>

        <h3>Trademarks</h3>
        <p>Straumann, TLC, iEXCEL, VeloDrill, TorcFit, SLActive and Roxolid are trademarks of Institut Straumann AG.</p>

        <h3>Privacy</h3>
        <p>No login and no analytics. One flag stored on this device remembers that you have seen the intro.</p>
      </div>
    </Sheet>
  );
}
